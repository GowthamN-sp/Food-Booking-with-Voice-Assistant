#!/usr/bin/env bash
set -o errexit
set -o nounset
set -o pipefail
# Render Free has no pre-deploy command or shell. Run migrations before listening.
python manage.py migrate --noinput
if [[ "${APPLY_MENU_IMPORT:-false}" == "true" && -n "${MENU_IMPORT_FILE:-}" ]]; then
  python manage.py menu_data import "$MENU_IMPORT_FILE" --apply
elif [[ "${SEED_MENU:-false}" == "true" ]]; then
  python manage.py seed_food_items
fi
python manage.py expire_savora_pending_orders --minutes 30
exec gunicorn Backend.wsgi:application --bind "0.0.0.0:${PORT:-8000}" --workers 1 --threads 4 --timeout 90 --access-logfile - --error-logfile -
