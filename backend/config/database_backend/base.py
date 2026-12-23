"""Hosted PostgreSQL backend with a private schema, compatible with session poolers."""
from django.db.backends.postgresql.base import DatabaseWrapper as PostgreSQLDatabaseWrapper


class DatabaseWrapper(PostgreSQLDatabaseWrapper):
    def init_connection_state(self):
        super().init_connection_state()
        # A session-mode pooler supports SET; avoid an unsupported startup
        # options parameter. Set this on every newly established connection.
        with self.connection.cursor() as cursor:
            cursor.execute("SET search_path TO noora")
