"""Serialize room changes with signing and publication at READ COMMITTED."""

from django.db import migrations


FORWARD = """
CREATE FUNCTION ng_require_rooms(expected bigint, actual bigint)
RETURNS void LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
    IF expected <> actual THEN
        RAISE EXCEPTION 'Room count mismatch: expected % rooms, found %.', expected, actual
            USING ERRCODE = '23514', CONSTRAINT = 'room_count_mismatch';
    END IF;
END $$;

CREATE FUNCTION ng_room_terms(gid bigint, actual bigint)
RETURNS void LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE
    expected bigint;
BEGIN
    SELECT r.room_count INTO expected
    FROM gallery_rental r JOIN gallery_exhibition e ON e.id = r.exhibition_id
    WHERE e.gallery_id = gid AND r.ends_at > statement_timestamp() AND r.room_count <> actual
    ORDER BY r.starts_at LIMIT 1;
    IF FOUND THEN PERFORM ng_require_rooms(expected, actual); END IF;
END $$;

CREATE FUNCTION ng_guard_room_count() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE
    runtime bigint;
    layout bigint;
    actual bigint;
    target record;
BEGIN
    IF TG_TABLE_NAME = 'gallery_rental' THEN
        -- ng_contract (0005) already holds the exhibition, plan and template.
        SELECT e.gallery_id, t.layout_id INTO STRICT runtime, layout
        FROM gallery_exhibition e JOIN gallery_gallerytemplate t ON t.id = e.template_id
        WHERE e.id = NEW.exhibition_id;
        PERFORM FROM gallery_gallery WHERE id IN (runtime, layout) ORDER BY id FOR UPDATE;
        -- A template edit may have committed while we waited for those rows.
        PERFORM ng_require_rooms((SELECT count(*) FROM gallery_room WHERE gallery_id = layout), NEW.room_count);
        SELECT count(*) INTO actual FROM gallery_room WHERE gallery_id = runtime;
        PERFORM ng_require_rooms(NEW.room_count, actual);
        IF NEW.ends_at > statement_timestamp() THEN
            PERFORM ng_room_terms(runtime, actual);
        END IF;
    ELSIF TG_TABLE_NAME = 'gallery_gallery' THEN
        -- The UPDATE already owns this gallery. ng_publish checks capacity and existence.
        PERFORM ng_room_terms(NEW.id, (SELECT count(*) FROM gallery_room WHERE gallery_id = NEW.id));
    ELSE
        -- One lock per affected gallery per statement. Templates also serialize
        -- with signing. ng_room (0005) forbids all scoped transfers.
        FOR target IN
            SELECT g.id, g.is_published FROM gallery_gallery g
            WHERE g.role <> 'legacy' AND g.id IN (SELECT gallery_id FROM changed_rooms)
            ORDER BY g.id FOR UPDATE
        LOOP
            IF target.is_published THEN
                SELECT count(*) INTO actual FROM gallery_room WHERE gallery_id = target.id;
                PERFORM ng_room_terms(target.id, actual);
            END IF;
        END LOOP;
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER ng_contract_rooms BEFORE INSERT ON gallery_rental
    FOR EACH ROW EXECUTE FUNCTION ng_guard_room_count();
CREATE TRIGGER ng_publish_rooms AFTER INSERT OR UPDATE OF is_published ON gallery_gallery
    FOR EACH ROW WHEN (NEW.is_published AND NEW.role = 'commercial') EXECUTE FUNCTION ng_guard_room_count();
CREATE TRIGGER ng_rooms_added AFTER INSERT ON gallery_room
    REFERENCING NEW TABLE AS changed_rooms FOR EACH STATEMENT EXECUTE FUNCTION ng_guard_room_count();
CREATE TRIGGER ng_rooms_removed AFTER DELETE ON gallery_room
    REFERENCING OLD TABLE AS changed_rooms FOR EACH STATEMENT EXECUTE FUNCTION ng_guard_room_count();
"""

BACKWARD = """
DROP TRIGGER ng_rooms_removed ON gallery_room;
DROP TRIGGER ng_rooms_added ON gallery_room;
DROP TRIGGER ng_publish_rooms ON gallery_gallery;
DROP TRIGGER ng_contract_rooms ON gallery_rental;
DROP FUNCTION ng_guard_room_count();
DROP FUNCTION ng_room_terms(bigint, bigint);
DROP FUNCTION ng_require_rooms(bigint, bigint);
"""


class Migration(migrations.Migration):
    dependencies = [("gallery", "0005_rental_guards")]
    operations = [migrations.RunSQL(FORWARD, BACKWARD)]
