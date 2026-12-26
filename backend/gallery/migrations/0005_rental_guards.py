"""PostgreSQL invariants shared by Studio, ORM bulk writes and the rental service."""

from django.db import migrations


# A singleton int8range has a built-in GiST operator class, unlike bigint.
# No btree_gist extension or privileged CREATE EXTENSION is needed.
PERIODS = """
ALTER TABLE gallery_rental ADD CONSTRAINT rental_no_overlap EXCLUDE USING gist (
    int8range(exhibition_id, exhibition_id, '[]') WITH &&,
    tstzrange(starts_at, ends_at, '[)') WITH &&
);

CREATE FUNCTION ng_check_offer() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE
    tpl gallery_gallerytemplate;
    offer gallery_rentalplan;
    target gallery_exhibition;
BEGIN
    IF TG_TABLE_NAME = 'gallery_rentalplan' THEN
        IF TG_OP = 'UPDATE' AND NEW.template_id <> OLD.template_id THEN
            RAISE EXCEPTION 'A plan cannot change templates' USING ERRCODE = '23514';
        END IF;
        SELECT * INTO STRICT tpl FROM gallery_gallerytemplate WHERE id = NEW.template_id FOR SHARE;
        IF NEW.capacity > tpl.capacity AND (TG_OP = 'INSERT' OR NEW.is_active OR NEW.capacity <> OLD.capacity) THEN
            RAISE EXCEPTION 'Plan exceeds template capacity' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;

    IF TG_OP <> 'INSERT' THEN
        RAISE EXCEPTION 'Signed rentals cannot be edited or deleted' USING ERRCODE = '23514';
    END IF;
    SELECT * INTO STRICT target FROM gallery_exhibition WHERE id = NEW.exhibition_id FOR SHARE;
    SELECT * INTO STRICT offer FROM gallery_rentalplan WHERE id = NEW.plan_id FOR SHARE;
    SELECT * INTO STRICT tpl FROM gallery_gallerytemplate WHERE id = target.template_id FOR SHARE;
    IF NOT tpl.is_orderable OR NOT offer.is_active OR offer.template_id <> tpl.id
       OR (NEW.capacity, NEW.duration, NEW.price_toman) <>
          (offer.capacity, offer.duration, offer.price_toman)
       OR (NEW.template_capacity, NEW.template_slug, NEW.template_title) <>
          (tpl.capacity, tpl.slug, tpl.title)
       OR NEW.room_count <> (SELECT count(*) FROM gallery_room WHERE gallery_id = tpl.layout_id)
    THEN
        RAISE EXCEPTION 'Rental must match the available plan and template' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER ng_offer BEFORE INSERT OR UPDATE ON gallery_rentalplan
    FOR EACH ROW EXECUTE FUNCTION ng_check_offer();
CREATE TRIGGER ng_contract BEFORE INSERT OR UPDATE OR DELETE ON gallery_rental
    FOR EACH ROW EXECUTE FUNCTION ng_check_offer();
"""


IDENTITY = """
CREATE FUNCTION ng_check_identity() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
    CASE TG_TABLE_NAME
    WHEN 'gallery_gallery' THEN
        IF TG_OP = 'UPDATE' AND NEW.role <> OLD.role THEN
            RAISE EXCEPTION 'Gallery role is permanent' USING ERRCODE = '23514';
        END IF;
        IF NEW.spawn_room_id IS NOT NULL AND EXISTS (
            SELECT FROM gallery_room r JOIN gallery_gallery g ON g.id = r.gallery_id
            WHERE r.id = NEW.spawn_room_id AND g.id <> NEW.id
              AND (NEW.role <> 'legacy' OR g.role <> 'legacy')
        ) THEN
            RAISE EXCEPTION 'Spawn must be in the same gallery'
                USING ERRCODE = '23514', CONSTRAINT = 'ng_scope';
        END IF;
    WHEN 'gallery_gallerytemplate' THEN
        IF (TG_OP = 'UPDATE' AND (OLD.slug, OLD.layout_id) <> (NEW.slug, NEW.layout_id))
           OR NOT EXISTS (SELECT FROM gallery_gallery WHERE id = NEW.layout_id AND role = 'template')
        THEN
            RAISE EXCEPTION 'A template needs a permanent private layout and slug' USING ERRCODE = '23514';
        END IF;
    WHEN 'gallery_exhibition' THEN
        -- Even a draft can contain a customer's hidden or unplaced work.
        -- Deleting the binding would allow another customer to inherit it.
        IF TG_OP = 'DELETE' THEN
            IF EXISTS (SELECT FROM gallery_artwork WHERE gallery_scope_id = OLD.gallery_id) THEN
                RAISE EXCEPTION 'Cannot detach an exhibition with scoped artworks'
                    USING ERRCODE = '23514', CONSTRAINT = 'ng_scope';
            END IF;
            RETURN OLD;
        END IF;
        IF (TG_OP = 'UPDATE' AND (OLD.gallery_id, OLD.customer_id, OLD.template_id) <>
                                 (NEW.gallery_id, NEW.customer_id, NEW.template_id))
           OR NOT EXISTS (SELECT FROM gallery_gallery WHERE id = NEW.gallery_id AND role = 'commercial')
        THEN
            RAISE EXCEPTION 'An exhibition needs its own permanent commercial gallery, customer and template'
                USING ERRCODE = '23514';
        END IF;
    WHEN 'gallery_room' THEN
        IF OLD.gallery_id <> NEW.gallery_id AND EXISTS (
            SELECT FROM gallery_gallery WHERE id IN (OLD.gallery_id, NEW.gallery_id) AND role <> 'legacy'
        ) THEN
            RAISE EXCEPTION 'Cannot transfer scoped rooms' USING ERRCODE = '23514', CONSTRAINT = 'ng_scope';
        END IF;
    WHEN 'gallery_passage' THEN
        IF (SELECT gallery_id FROM gallery_room WHERE id = NEW.from_room_id) <>
           (SELECT gallery_id FROM gallery_room WHERE id = NEW.to_room_id)
           OR (TG_OP = 'UPDATE' AND EXISTS (
               SELECT FROM gallery_room a JOIN gallery_gallery ga ON ga.id = a.gallery_id,
                           gallery_room b JOIN gallery_gallery gb ON gb.id = b.gallery_id
               WHERE a.id = OLD.from_room_id AND b.id = NEW.from_room_id
                 AND ga.id <> gb.id AND (ga.role <> 'legacy' OR gb.role <> 'legacy')
           ))
        THEN
            RAISE EXCEPTION 'Passages must stay in their gallery'
                USING ERRCODE = '23514', CONSTRAINT = 'ng_scope';
        END IF;
    END CASE;
    RETURN NEW;
END $$;
CREATE TRIGGER ng_role BEFORE INSERT OR UPDATE OF role, spawn_room_id ON gallery_gallery
    FOR EACH ROW EXECUTE FUNCTION ng_check_identity();
CREATE TRIGGER ng_template BEFORE INSERT OR UPDATE ON gallery_gallerytemplate
    FOR EACH ROW EXECUTE FUNCTION ng_check_identity();
CREATE TRIGGER ng_exhibition BEFORE INSERT OR UPDATE OR DELETE ON gallery_exhibition
    FOR EACH ROW EXECUTE FUNCTION ng_check_identity();
CREATE TRIGGER ng_room BEFORE UPDATE OF gallery_id ON gallery_room
    FOR EACH ROW EXECUTE FUNCTION ng_check_identity();
CREATE TRIGGER ng_passage BEFORE INSERT OR UPDATE ON gallery_passage
    FOR EACH ROW EXECUTE FUNCTION ng_check_identity();
"""

# A placement and a simultaneous visibility toggle synchronize on the artwork.
# Every increase and new agreement then serialize on the same gallery row.
CAPACITY = """
CREATE FUNCTION ng_check_capacity(gid bigint) RETURNS void LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE
    ceiling integer;
    displayed bigint;
BEGIN
    PERFORM FROM gallery_gallery WHERE id = gid AND role = 'commercial' FOR UPDATE;
    IF NOT FOUND THEN RETURN; END IF;

    SELECT min(r.capacity) INTO ceiling
    FROM gallery_rental r JOIN gallery_exhibition e ON e.id = r.exhibition_id
    WHERE e.gallery_id = gid AND r.ends_at > statement_timestamp();

    SELECT count(*) INTO displayed
    FROM gallery_artworkplacement p
    JOIN gallery_room room ON room.id = p.room_id
    JOIN gallery_artwork a ON a.id = p.artwork_id
    WHERE room.gallery_id = gid AND a.is_on_display;
    IF ceiling IS NULL OR displayed > ceiling THEN
        RAISE EXCEPTION 'No current or future rental, or displayed artwork count exceeds rental capacity'
            USING ERRCODE = '23514', CONSTRAINT = 'ng_capacity';
    END IF;
END $$;

CREATE FUNCTION ng_display_guard() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE
    gid bigint;
    work gallery_artwork;
BEGIN
    CASE TG_TABLE_NAME
    WHEN 'gallery_artworkplacement' THEN
        SELECT gallery_id INTO STRICT gid FROM gallery_room WHERE id = NEW.room_id;
        SELECT * INTO STRICT work FROM gallery_artwork WHERE id = NEW.artwork_id FOR UPDATE;
        IF (work.gallery_scope_id IS NOT NULL AND work.gallery_scope_id <> gid)
            OR (TG_OP = 'UPDATE' AND EXISTS (
                SELECT FROM gallery_room room JOIN gallery_gallery g ON g.id IN (gid, room.gallery_id)
                WHERE room.id = OLD.room_id AND room.gallery_id <> gid AND g.role <> 'legacy'
            ))
        THEN
            RAISE EXCEPTION 'Artwork cannot move between exhibitions'
                USING ERRCODE = '23514', CONSTRAINT = 'ng_scope';
        END IF;
        IF work.gallery_scope_id IS NULL AND EXISTS (
            SELECT FROM gallery_gallery WHERE id = gid AND role <> 'legacy'
        ) THEN
            UPDATE gallery_artwork SET gallery_scope_id = gid WHERE id = work.id;
        END IF;
        IF work.is_on_display THEN PERFORM ng_check_capacity(gid); END IF;
    WHEN 'gallery_artwork' THEN
        IF TG_WHEN = 'BEFORE' THEN
            -- A previously loaded Django instance may still carry NULL.
            IF OLD.gallery_scope_id IS NOT NULL THEN
                IF NEW.gallery_scope_id IS NOT NULL AND NEW.gallery_scope_id <> OLD.gallery_scope_id THEN
                    RAISE EXCEPTION 'Artwork scope is permanent' USING ERRCODE = '23514', CONSTRAINT = 'ng_scope';
                END IF;
                NEW.gallery_scope_id := OLD.gallery_scope_id;
            ELSIF NEW.gallery_scope_id IS NOT NULL AND NOT EXISTS (
                SELECT FROM gallery_artworkplacement p JOIN gallery_room room ON room.id = p.room_id
                WHERE p.artwork_id = NEW.id AND room.gallery_id = NEW.gallery_scope_id
            ) THEN
                RAISE EXCEPTION 'Invalid artwork scope' USING ERRCODE = '23514', CONSTRAINT = 'ng_scope';
            END IF;
        ELSIF NEW.is_on_display AND NOT OLD.is_on_display THEN
            SELECT room.gallery_id INTO gid FROM gallery_artworkplacement p
                JOIN gallery_room room ON room.id = p.room_id WHERE p.artwork_id = NEW.id;
            IF FOUND THEN PERFORM ng_check_capacity(gid); END IF;
        END IF;
    WHEN 'gallery_gallery' THEN
        IF NEW.is_published AND NEW.role = 'commercial' THEN PERFORM ng_check_capacity(NEW.id); END IF;
    WHEN 'gallery_rental' THEN
        IF NEW.ends_at > statement_timestamp() THEN
            SELECT gallery_id INTO STRICT gid FROM gallery_exhibition WHERE id = NEW.exhibition_id;
            PERFORM ng_check_capacity(gid);
        END IF;
    END CASE;
    RETURN NEW;
END $$;

CREATE TRIGGER ng_placement AFTER INSERT OR UPDATE OF artwork_id, room_id ON gallery_artworkplacement
    FOR EACH ROW EXECUTE FUNCTION ng_display_guard();
CREATE TRIGGER ng_scope BEFORE UPDATE OF gallery_scope_id ON gallery_artwork
    FOR EACH ROW EXECUTE FUNCTION ng_display_guard();
CREATE TRIGGER ng_display AFTER UPDATE OF is_on_display ON gallery_artwork
    FOR EACH ROW EXECUTE FUNCTION ng_display_guard();
CREATE TRIGGER ng_publish AFTER INSERT OR UPDATE OF is_published ON gallery_gallery
    FOR EACH ROW EXECUTE FUNCTION ng_display_guard();
CREATE TRIGGER ng_rental_limit AFTER INSERT ON gallery_rental
    FOR EACH ROW EXECUTE FUNCTION ng_display_guard();
"""


class Migration(migrations.Migration):
    dependencies = [("gallery", "0004_commercial_architecture")]
    operations = [
        migrations.RunSQL(PERIODS, """
            DROP TRIGGER ng_contract ON gallery_rental;
            DROP TRIGGER ng_offer ON gallery_rentalplan;
            DROP FUNCTION ng_check_offer();
            ALTER TABLE gallery_rental DROP CONSTRAINT rental_no_overlap;
        """),
        migrations.RunSQL(IDENTITY, """
            DROP TRIGGER ng_passage ON gallery_passage;
            DROP TRIGGER ng_room ON gallery_room;
            DROP TRIGGER ng_exhibition ON gallery_exhibition;
            DROP TRIGGER ng_template ON gallery_gallerytemplate;
            DROP TRIGGER ng_role ON gallery_gallery;
            DROP FUNCTION ng_check_identity();
        """),
        migrations.RunSQL(CAPACITY, """
            DROP TRIGGER ng_rental_limit ON gallery_rental;
            DROP TRIGGER ng_publish ON gallery_gallery;
            DROP TRIGGER ng_display ON gallery_artwork;
            DROP TRIGGER ng_scope ON gallery_artwork;
            DROP TRIGGER ng_placement ON gallery_artworkplacement;
            DROP FUNCTION ng_display_guard();
            DROP FUNCTION ng_check_capacity(bigint);
            UPDATE gallery_gallery SET is_published = false WHERE role <> 'legacy';
        """),
    ]
