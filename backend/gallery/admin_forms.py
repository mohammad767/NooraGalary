"""Forms for safe content editing through Django Admin."""
from io import BytesIO
from uuid import uuid4
import warnings

from django import forms
from django.core.exceptions import ObjectDoesNotExist, ValidationError
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import UploadedFile
from django.db.models import Min
from django.utils import timezone
from PIL import Image, ImageOps, UnidentifiedImageError

from .models import Artwork, ArtworkPlacement, Gallery, Passage, Rental, Room
from .services import build_gallery_snapshot


MAX_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_IMAGE_PIXELS = 30_000_000
MAX_IMAGE_EDGE = 2048


def editing_capacity(gallery_id):
    return Rental.objects.filter(
        exhibition__gallery_id=gallery_id, ends_at__gt=timezone.now(),
    ).aggregate(limit=Min("capacity"))["limit"]


def normalize_artwork_image(upload):
    """Allow still raster art only; produce a bounded WebP without metadata."""
    if upload.size > MAX_UPLOAD_BYTES:
        raise ValidationError("Upload an image no larger than 20 MiB.")
    try:
        upload.seek(0)
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(upload) as source:
                if source.format not in {"JPEG", "PNG", "WEBP"}:
                    raise ValidationError("Use a JPEG, PNG or WebP image.")
                if source.width * source.height > MAX_IMAGE_PIXELS:
                    raise ValidationError("Image exceeds the 30 megapixel limit.")
                if getattr(source, "n_frames", 1) != 1:
                    raise ValidationError("Animated images are not supported.")
                oriented = ImageOps.exif_transpose(source)
                oriented.thumbnail((MAX_IMAGE_EDGE, MAX_IMAGE_EDGE), Image.Resampling.LANCZOS)
                mode = "RGBA" if ("A" in oriented.getbands() or "transparency" in oriented.info) else "RGB"
                image = oriented.convert(mode)
                buffer = BytesIO()
                image.save(buffer, format="WEBP", quality=86, method=4)
        return ContentFile(buffer.getvalue(), name=f"artwork-{uuid4().hex}.webp")
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError,
            Image.DecompressionBombWarning) as error:
        raise ValidationError("The uploaded file is not a valid supported still image.") from error


class ArtworkAdminForm(forms.ModelForm):
    # The identifier is generated for titles in any language. Existing slugs
    # are read-only in the admin so public links remain stable.
    slug = forms.SlugField(max_length=120, required=False, help_text="Optional lowercase ASCII slug; generated if blank.")
    image = forms.FileField(
        help_text="JPEG, PNG or WebP; up to 20 MiB / 30 MP. Converted to WebP (max 2048 px). Keep your original separately.",
        widget=forms.ClearableFileInput(attrs={"accept": "image/jpeg,image/png,image/webp"}),
    )

    class Meta:
        model = Artwork
        fields = "__all__"

    def clean_slug(self):
        return self.cleaned_data["slug"] or f"artwork-{uuid4().hex}"

    def clean(self):
        cleaned = super().clean()
        if self.instance.pk and cleaned.get("is_on_display"):
            try:
                placement = self.instance.placement
            except ObjectDoesNotExist:
                return cleaned
            try:
                placement.clean()
            except ValidationError:
                self.add_error("is_on_display", "Save corrected placement while hidden, then enable display.")
        return cleaned

    def clean_image(self):
        image = self.cleaned_data["image"]
        if isinstance(image, UploadedFile):
            if self.instance.pk and hasattr(self.instance, "private_image"):
                raise ValidationError("Private images cannot be replaced with a public upload.")
            return normalize_artwork_image(image)
        return image


class GalleryAdminForm(forms.ModelForm):
    class Meta:
        model = Gallery
        fields = "__all__"

    def _post_clean(self):
        super()._post_clean()
        if self.errors or not self.instance.is_published:
            return
        if not self.instance.pk:
            self.add_error("is_published", "Create the draft gallery and its rooms before publishing.")
            return
        if self.instance.role == Gallery.Role.TEMPLATE:
            self.add_error("is_published", "A template layout cannot be published.")
            return
        capacity = None
        if self.instance.role == Gallery.Role.COMMERCIAL:
            capacity = editing_capacity(self.instance.pk)
            if capacity is None:
                self.add_error("is_published", "A current or future rental is required.")
                return
        try:
            build_gallery_snapshot(self.instance, capacity=capacity, for_publication=True)
        except ValidationError as error:
            # Preserve the detailed cross-record validation on the gallery
            # form, including errors whose source is a related model field.
            self.add_error(None, "Layout cannot be published: " + "; ".join(error.messages))


class RoomAdminForm(forms.ModelForm):
    STRUCTURE = {"gallery", "slug", "number", "x", "y", "z", "width", "length", "height"}

    class Meta:
        model = Room
        fields = "__all__"

    def clean(self):
        cleaned = super().clean()
        target = cleaned.get("gallery")
        old_published = self.instance.pk and self.instance.gallery.is_published
        if (old_published or (target and target.is_published)) and (
            not self.instance.pk or self.STRUCTURE.intersection(self.changed_data)
        ):
            self.add_error(None, "Unpublish the gallery before adding rooms or changing their structure.")
        return cleaned


class PassageAdminForm(forms.ModelForm):
    class Meta:
        model = Passage
        fields = "__all__"

    def clean(self):
        cleaned = super().clean()
        rooms = [cleaned.get("from_room"), cleaned.get("to_room")]
        if self.instance.pk:
            rooms += [self.instance.from_room, self.instance.to_room]
        if (not self.instance.pk or self.changed_data) and any(
            room and room.gallery.is_published for room in rooms
        ):
            self.add_error(None, "Unpublish the gallery before adding or editing a passage.")
        return cleaned


class PlacementInlineFormSet(forms.BaseInlineFormSet):
    def clean(self):
        """Check the proposed parent and inline together before writing image bytes."""
        super().clean()
        if any(self.errors):
            return
        artwork = self.instance
        for form in self.forms:
            data = form.cleaned_data
            room = data.get("room")
            if not room or data.get("DELETE"):
                continue
            if artwork.gallery_scope_id not in (None, room.gallery_id):
                raise ValidationError("This artwork belongs to a different gallery.")
            if not artwork.is_on_display or room.gallery.role != Gallery.Role.COMMERCIAL:
                continue
            limit = editing_capacity(room.gallery_id)
            occupied = ArtworkPlacement.objects.filter(
                room__gallery_id=room.gallery_id, artwork__is_on_display=True,
            ).exclude(artwork_id=artwork.pk).count()
            if limit is None or occupied >= limit:
                raise ValidationError("Check rental capacity. No display slot is available.")


class PlacementAdminForm(forms.ModelForm):
    class Meta:
        model = ArtworkPlacement
        fields = "__all__"
        help_texts = {
            "position_x": "Local horizontal X in metres (relative to room centre).",
            "position_y": "Local height above the room floor in metres.",
            "position_z": "Local horizontal Z in metres.",
            "rotation_x": "Euler angle in radians.",
            "rotation_y": "Euler angle in radians; π is a half-turn.",
            "rotation_z": "Euler angle in radians.",
            "scale": "Size multiplier; keep 1 for the standard frame.",
        }
