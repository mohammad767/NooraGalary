from rest_framework import serializers

from .models import ArtworkPlacement, Gallery, Passage, Room
from .services import artist_id_for_name


class GallerySerializer(serializers.ModelSerializer):
    id = serializers.CharField(source="slug", read_only=True)
    spawn_room_id = serializers.CharField(source="spawn_room.slug", read_only=True)
    spawn_local_xz = serializers.SerializerMethodField()

    class Meta:
        model = Gallery
        fields = (
            "id", "title", "spawn_room_id", "spawn_local_xz", "spawn_yaw",
        )
        read_only_fields = fields

    @staticmethod
    def get_spawn_local_xz(obj):
        return [obj.spawn_x, obj.spawn_z]


class RoomSerializer(serializers.ModelSerializer):
    id = serializers.CharField(source="slug", read_only=True)
    center = serializers.SerializerMethodField()
    theme = serializers.SerializerMethodField()

    class Meta:
        model = Room
        fields = (
            "id", "number", "title", "center", "width", "length", "height", "theme",
        )
        read_only_fields = fields

    @staticmethod
    def get_center(obj):
        return [obj.x, obj.y, obj.z]

    @staticmethod
    def get_theme(obj):
        return {
            "floor": obj.floor_color,
            "wall": obj.wall_color,
            "ceiling": obj.ceiling_color,
            "light": obj.light_color,
        }


class PassageSerializer(serializers.ModelSerializer):
    id = serializers.CharField(source="slug", read_only=True)
    from_room_id = serializers.CharField(source="from_room.slug", read_only=True)
    to_room_id = serializers.CharField(source="to_room.slug", read_only=True)

    class Meta:
        model = Passage
        fields = (
            "id", "from_room_id", "to_room_id", "width", "height", "steps",
        )
        read_only_fields = fields


class ArtistRecordSerializer(serializers.Serializer):
    # These are generated from Artwork.artist_name, not a database table.
    id = serializers.CharField(read_only=True)
    name = serializers.CharField(read_only=True)


class PlacedArtworkSerializer(serializers.ModelSerializer):
    id = serializers.CharField(source="artwork.slug", read_only=True)
    title = serializers.CharField(source="artwork.title", read_only=True)
    description = serializers.CharField(source="artwork.description", read_only=True)
    artist_id = serializers.SerializerMethodField()
    image_url = serializers.SerializerMethodField()
    source_url = serializers.CharField(source="artwork.source_url", read_only=True)
    source_credit = serializers.CharField(source="artwork.source_credit", read_only=True)
    date_display = serializers.CharField(source="artwork.date_display", read_only=True)
    year = serializers.IntegerField(source="artwork.year", read_only=True, allow_null=True)
    medium = serializers.CharField(source="artwork.medium", read_only=True)
    dimensions = serializers.CharField(source="artwork.dimensions", read_only=True)
    placement = serializers.SerializerMethodField()

    class Meta:
        model = ArtworkPlacement
        fields = (
            "id", "title", "description", "artist_id", "image_url",
            "source_url", "source_credit", "date_display", "year",
            "medium", "dimensions", "placement",
        )
        read_only_fields = fields

    @staticmethod
    def get_artist_id(obj):
        return artist_id_for_name(obj.artwork.artist_name)

    def get_image_url(self, obj):
        url = obj.artwork.display_url
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request is not None else url

    @staticmethod
    def get_placement(obj):
        slot = getattr(obj, "mini_spec", None)
        return {
            **({"slot_id": slot["id"], "mount": [slot["width"], slot["height"]]} if slot else {}),
            "room_id": obj.room.slug,
            "position": [obj.position_x, obj.position_y, obj.position_z],
            "rotation": [obj.rotation_x, obj.rotation_y, obj.rotation_z],
            "scale": obj.scale,
        }


class GallerySnapshotSerializer(serializers.Serializer):
    mini = serializers.DictField(read_only=True)
    schema_version = serializers.IntegerField(read_only=True)
    gallery = GallerySerializer(read_only=True)
    rooms = RoomSerializer(many=True, read_only=True)
    passages = PassageSerializer(many=True, read_only=True)
    artists = ArtistRecordSerializer(many=True, read_only=True)
    artworks = PlacedArtworkSerializer(many=True, read_only=True)
