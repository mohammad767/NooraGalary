"""Noora Studio: Django's permission-checked content administration."""
from django.contrib import admin, messages
from django.core.exceptions import ObjectDoesNotExist, ValidationError
from django.db import IntegrityError, transaction
from django.shortcuts import redirect
from django.utils import timezone
from django.utils.html import format_html

from .admin_forms import (
    ArtworkAdminForm, GalleryAdminForm, PassageAdminForm, PlacementAdminForm,
    PlacementInlineFormSet, RoomAdminForm,
)
from .models import Artwork, ArtworkPlacement, Gallery, Passage, RentalRequest, Room


admin.site.site_header = "Noora Gallery Studio"
admin.site.site_title = "Noora Studio"
admin.site.index_title = "Gallery management"
admin.site.site_url = "/"
admin.site.index_template = "gallery/admin_index.html"


@admin.register(RentalRequest)
class RequestAdmin(admin.ModelAdmin):
    list_display = ("reference", "style", "artwork_count", "duration_days", "status", "linked_order", "created_at")
    list_filter = ("status", "style")
    ordering = ("-created_at",)
    readonly_fields = ("reference", "name", "contact", "style", "artwork_count", "duration_days",
                       "proposed_start", "notes", "created_at", "linked_order")
    list_select_related = ("exhibition__gallery",)

    @admin.display(description="Order")
    def linked_order(self, obj):
        return f"#{obj.exhibition_id} / {obj.exhibition.gallery.slug}" if obj.exhibition_id else "—"

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        return qs.select_for_update() if request.method == "POST" else qs

    def get_readonly_fields(self, request, obj=None):
        if obj and obj.exhibition_id:
            return (*self.readonly_fields, "status")
        return self.readonly_fields

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class SafeAdmin(admin.ModelAdmin):
    """Avoid accidental multi-object/cascade deletion in the studio."""
    list_per_page = 25

    def report_commercial_error(self, request, error):
        constraint = getattr(getattr(error.__cause__, "diag", None), "constraint_name", None)
        if constraint == "ng_capacity":
            message = "Check rental capacity. A current or future rental with enough slots is required."
        elif constraint == "room_count_mismatch":
            message = error.__cause__.diag.message_primary
        elif constraint == "ng_scope":
            message = "Rooms, passages and artworks cannot be transferred between exhibitions."
        else:
            raise error
        self.message_user(request, message + " No changes were saved.", messages.ERROR)

    def changeform_view(self, request, object_id=None, form_url="", extra_context=None):
        # Catch after the admin transaction rolls back, including inline changes.
        try:
            return super().changeform_view(request, object_id, form_url, extra_context)
        except IntegrityError as error:
            self.report_commercial_error(request, error)
            return redirect(request.path)

    def get_actions(self, request):
        actions = super().get_actions(request)
        actions.pop("delete_selected", None)
        return actions

    def delete_view(self, request, object_id, extra_context=None):
        try:
            return super().delete_view(request, object_id, extra_context)
        except IntegrityError as error:
            self.report_commercial_error(request, error)
            return redirect(request.path)


@admin.register(Gallery)
class GalleryAdmin(SafeAdmin):
    form = GalleryAdminForm
    list_display = ("title", "slug", "is_published", "updated_at")
    list_filter = ("is_published",)
    search_fields = ("title", "slug")
    autocomplete_fields = ("spawn_room",)
    list_select_related = ("spawn_room",)
    readonly_fields = ("created_at", "updated_at")
    fieldsets = (
        ("Identity", {"fields": ("title", "slug", "description", "is_published")}),
        ("Starting position", {"fields": ("spawn_room", "spawn_x", "spawn_z", "spawn_yaw")}),
        ("Record history", {"fields": ("created_at", "updated_at"), "classes": ("collapse",)}),
    )

    def get_readonly_fields(self, request, obj=None):
        return (*self.readonly_fields, "slug") if obj else self.readonly_fields

    def has_delete_permission(self, request, obj=None):
        return super().has_delete_permission(request, obj) and not (obj and obj.is_published)


@admin.register(Room)
class RoomAdmin(SafeAdmin):
    form = RoomAdminForm
    list_display = ("number", "title", "gallery", "y", "width", "length")
    list_filter = ("gallery",)
    search_fields = ("title", "slug", "number", "gallery__title")
    list_select_related = ("gallery",)
    autocomplete_fields = ("gallery",)
    fieldsets = (
        ("Room", {"fields": ("gallery", "number", "title", "slug")}),
        ("Geometry (unpublish before changing)", {"fields": ("x", "y", "z", "width", "length", "height")}),
        ("Theme", {"fields": ("floor_color", "wall_color", "ceiling_color", "light_color")}),
    )

    def has_delete_permission(self, request, obj=None):
        return super().has_delete_permission(request, obj) and not (obj and obj.gallery.is_published)


@admin.register(Passage)
class PassageAdmin(SafeAdmin):
    form = PassageAdminForm
    list_display = ("slug", "from_room", "to_room", "steps")
    list_filter = ("from_room__gallery",)
    search_fields = ("slug", "from_room__title", "to_room__title")
    autocomplete_fields = ("from_room", "to_room")
    list_select_related = ("from_room", "to_room", "from_room__gallery", "to_room__gallery")

    def has_delete_permission(self, request, obj=None):
        return super().has_delete_permission(request, obj) and not (
            obj and (obj.from_room.gallery.is_published or obj.to_room.gallery.is_published)
        )


class ArtworkPlacementInline(admin.StackedInline):
    model = ArtworkPlacement
    form = PlacementAdminForm
    formset = PlacementInlineFormSet
    autocomplete_fields = ("room",)
    extra = 0
    max_num = 1
    fieldsets = (
        ("Placement", {"fields": ("room", "position_x", "position_y", "position_z", "scale")}),
        ("Rotation (radians)", {"fields": ("rotation_x", "rotation_y", "rotation_z"), "classes": ("collapse",)}),
    )


def placement_for(artwork):
    try:
        return artwork.placement
    except ObjectDoesNotExist:
        return None


@admin.register(Artwork)
class ArtworkAdmin(SafeAdmin):
    form = ArtworkAdminForm
    inlines = (ArtworkPlacementInline,)
    list_display = ("image_thumbnail", "title", "artist_name", "room_label", "display_status", "updated_at")
    list_filter = ("is_on_display", "placement__room__gallery", "placement__room", "artist_name")
    search_fields = ("title", "slug", "artist_name", "description")
    ordering = ("title",)
    list_select_related = ("placement", "placement__room", "placement__room__gallery")
    readonly_fields = ("image_preview", "created_at", "updated_at")
    actions = ("hide_artworks", "show_artworks")
    fieldsets = (
        ("Artwork details", {"fields": ("title", "slug", "artist_name", "description", "is_on_display")}),
        ("Image", {"fields": ("image", "image_preview")}),
        ("Catalog metadata", {"fields": ("date_display", "year", "medium", "dimensions", "source_url", "source_credit")}),
        ("Record history", {"fields": ("created_at", "updated_at"), "classes": ("collapse",)}),
    )

    def get_readonly_fields(self, request, obj=None):
        return (*self.readonly_fields, "slug") if obj else self.readonly_fields

    def get_changeform_initial_data(self, request):
        return {**super().get_changeform_initial_data(request), "is_on_display": False}

    @admin.display(description="Image")
    def image_thumbnail(self, obj):
        if not obj.image:
            return "—"
        return format_html(
            '<img src="{}" alt="" width="68" height="52" style="object-fit:contain; border-radius:4px" loading="lazy">',
            obj.display_url,
        )

    @admin.display(description="Current image")
    def image_preview(self, obj):
        if not obj or not obj.image:
            return "Upload an image first."
        return format_html(
            '<a href="{}" target="_blank" rel="noopener"><img src="{}" alt="{}" style="max-width: min(100%, 360px); max-height: 300px; object-fit:contain"></a>',
            obj.display_url, obj.display_url, obj.title,
        )

    @admin.display(description="Room", ordering="placement__room__number")
    def room_label(self, obj):
        placement = placement_for(obj)
        return placement.room if placement else "Unplaced"

    @admin.display(description="Display status")
    def display_status(self, obj):
        placement = placement_for(obj)
        if not placement:
            return "Unplaced"
        if not obj.is_on_display:
            return "Hidden"
        gallery = placement.room.gallery
        if gallery.role == Gallery.Role.COMMERCIAL:
            return "Enabled (subject to rental access)" if gallery.is_published else "Gallery draft"
        return "Visible" if gallery.is_published else "Gallery draft"

    @admin.action(description="Hide selected artworks (keep placements)", permissions=["change"])
    def hide_artworks(self, request, queryset):
        count = queryset.update(is_on_display=False, updated_at=timezone.now())
        self.message_user(request, f"{count} artwork(s) hidden; placements preserved.", messages.SUCCESS)

    @admin.action(description="Show selected placed artworks", permissions=["change"])
    def show_artworks(self, request, queryset):
        eligible = []
        for artwork in queryset.select_related("placement", "placement__room"):
            placement = placement_for(artwork)
            if not placement or not artwork.image or not artwork.artist_name.strip():
                continue
            try:
                placement.clean()
            except ValidationError:
                continue
            eligible.append(artwork.pk)
        try:
            with transaction.atomic():
                count = queryset.filter(pk__in=eligible).update(is_on_display=True, updated_at=timezone.now())
        except IntegrityError as error:
            self.report_commercial_error(request, error)
            return
        self.message_user(request, f"{count} artwork(s) enabled for display; unplaced/invalid artworks skipped.", messages.SUCCESS)


@admin.register(ArtworkPlacement)
class ArtworkPlacementAdmin(SafeAdmin):
    form = PlacementAdminForm
    list_display = ("artwork", "room", "scale")
    list_filter = ("room__gallery", "room")
    search_fields = ("artwork__title", "artwork__slug", "room__title")
    autocomplete_fields = ("artwork", "room")
    list_select_related = ("artwork", "room")
