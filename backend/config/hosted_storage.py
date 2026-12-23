"""Portable media MIME mapping for minimal container images."""
from pathlib import PurePosixPath

from storages.backends.s3 import S3Storage


class ArtworkStorage(S3Storage):
    def get_object_parameters(self, name):
        parameters = super().get_object_parameters(name)
        media_types = {".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"}
        content_type = media_types.get(PurePosixPath(name).suffix.lower())
        if content_type:
            parameters["ContentType"] = content_type
        return parameters
