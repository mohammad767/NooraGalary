from django.contrib import admin
from .models import Gallery, Room, Passage, Artwork, ArtworkPlacement

@admin.register(Gallery)
class GalleryAdmin(admin.ModelAdmin):
    list_display = ('title', 'slug', 'is_published')
    list_filter = ('is_published',)
    search_fields = ('title', 'slug')
    autocomplete_fields = ('spawn_room',)

@admin.register(Room)
class RoomAdmin(admin.ModelAdmin):
    list_display = ('number', 'title', 'gallery', 'y')
    list_filter = ('gallery',)
    search_fields = ('title', 'slug', 'number')
    list_select_related = ('gallery',)

@admin.register(Passage)
class PassageAdmin(admin.ModelAdmin):
    list_display = ('slug', 'from_room', 'to_room', 'steps')
    search_fields = ('slug', 'from_room__title', 'to_room__title')
    autocomplete_fields = ('from_room', 'to_room')
    list_select_related = ('from_room', 'to_room')

@admin.register(Artwork)
class ArtworkAdmin(admin.ModelAdmin):
    list_display = ('title', 'artist_name', 'year')
    search_fields = ('title', 'slug', 'artist_name')

@admin.register(ArtworkPlacement)
class ArtworkPlacementAdmin(admin.ModelAdmin):
    list_display = ('artwork', 'room', 'scale')
    autocomplete_fields = ('artwork', 'room')
    list_select_related = ('artwork', 'room')