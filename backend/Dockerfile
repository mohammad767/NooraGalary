FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app/backend

COPY backend/requirements.txt backend/requirements-production.txt ./
RUN pip install --no-cache-dir -r requirements-production.txt \
    && groupadd --system --gid 10001 noora \
    && useradd --system --uid 10001 --gid noora noora

COPY --chown=noora:noora backend/ ./
# The demo seed is explicit; include its approved inputs, not local DB/media.
COPY --chown=noora:noora frontend/src/mini/mini-v1.json /app/frontend/src/mini/mini-v1.json
COPY --chown=noora:noora docs/api/gallery-snapshot.example.json /app/docs/api/gallery-snapshot.example.json
COPY --chown=noora:noora frontend/public/assets/artworks/ /app/frontend/public/assets/artworks/
RUN install -d -o noora -g noora /app/backend/media /app/backend/staticfiles

USER noora
EXPOSE 8000
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "2", "--timeout", "30", "--no-control-socket", "--access-logfile", "-", "--error-logfile", "-"]
