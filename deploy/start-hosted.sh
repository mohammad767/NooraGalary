#!/bin/sh
set -eu
python manage.py prepare_hosted
python manage.py bootstrap_hosted
python manage.py collectstatic --noinput
exec gunicorn config.wsgi:application \
  --bind "0.0.0.0:${PORT:-10000}" --workers 1 --threads 2 \
  --timeout 90 --max-requests 500 --max-requests-jitter 50 \
  --no-control-socket --access-logfile - --error-logfile -
