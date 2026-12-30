"""Editing and identity data. Rental, Gallery and Exhibition remain authoritative."""

from uuid import uuid4

from django.conf import settings
from django.db import models
from django.db.models.functions import Lower


class Artist(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    email = models.EmailField(unique=True)
    name = models.CharField(max_length=100, blank=True)
    display = models.CharField(max_length=100, blank=True)
    avatar = models.BinaryField(blank=True, default=bytes)
    phone = models.CharField(max_length=32, blank=True)
    city = models.CharField(max_length=100, blank=True)
    country = models.CharField(max_length=100, blank=True)
    bio = models.TextField(blank=True)
    website = models.URLField(blank=True)
    socials = models.CharField(max_length=500, blank=True)
    version = models.PositiveIntegerField(default=1)

    class Meta:
        constraints = (
            models.UniqueConstraint(Lower("email"), name="unique_artist_email"),
        )


class Challenge(models.Model):
    key = models.CharField(max_length=64, primary_key=True)
    proof = models.CharField(max_length=64)
    expires = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)


class SendWindow(models.Model):
    key = models.CharField(max_length=64, primary_key=True)
    start = models.DateTimeField()
    last = models.DateTimeField(null=True)
    count = models.PositiveSmallIntegerField(default=0)


class RequestAccess(models.Model):
    inquiry = models.OneToOneField(
        "gallery.RentalRequest", on_delete=models.CASCADE, related_name="access"
    )
    artist = models.ForeignKey(Artist, on_delete=models.PROTECT, null=True)
    feedback = models.TextField(blank=True)


class Studio(models.Model):
    gallery = models.OneToOneField(
        "gallery.Gallery", on_delete=models.CASCADE, related_name="studio"
    )
    owner = models.ForeignKey(Artist, null=True, on_delete=models.PROTECT)
    invite = models.EmailField(blank=True)
    delegated = models.BooleanField(default=False)
    archived = models.BooleanField(default=False)
    review = models.CharField(max_length=16, default="draft")
    feedback = models.TextField(blank=True)
    revision = models.PositiveIntegerField(default=1)
    draft = models.JSONField(default=dict)
    quote = models.JSONField(default=dict)
    live = models.JSONField(default=dict)
    updated = models.DateTimeField(auto_now=True)


class Wizard(models.Model):
    manager = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    source = models.PositiveBigIntegerField(default=0)
    fields = models.JSONField(default=dict)
    poster = models.BinaryField(default=bytes)
    cover = models.BinaryField(default=bytes)

    class Meta:
        constraints = (
            models.UniqueConstraint(fields=["manager", "source"], name="manager_step"),
        )


class StudioImage(models.Model):
    id = models.UUIDField(default=uuid4, primary_key=True)
    studio = models.ForeignKey(Studio, on_delete=models.CASCADE)
    content = models.BinaryField()


class Notice(models.Model):
    # Null recipient denotes the management inbox.
    artist = models.ForeignKey(Artist, null=True, on_delete=models.CASCADE)
    text = models.TextField()
    time = models.DateTimeField(auto_now_add=True)
    read = models.BooleanField(default=False)
    milestone = models.CharField(max_length=120, null=True, unique=True)


class StudioEvent(models.Model):
    at = models.DateTimeField(auto_now_add=True)
    actor = models.PositiveBigIntegerField()
    label = models.CharField(max_length=60)
    target = models.PositiveBigIntegerField()


class Visit(models.Model):
    day = models.DateField()
    gallery = models.ForeignKey("gallery.Gallery", on_delete=models.CASCADE)
    count = models.PositiveBigIntegerField(default=0)

    class Meta:
        constraints = (
            models.UniqueConstraint(fields=["day", "gallery"], name="daily_visits"),
        )
