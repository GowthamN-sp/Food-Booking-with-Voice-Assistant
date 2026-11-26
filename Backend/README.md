# Savora Django API

Django 5.2 LTS, local MySQL or PostgreSQL selected by DATABASE_URL, signed bearer auth, Groq voice parsing and Razorpay test payments.

Follow the exact [local setup and production guide](../README.md). Install `requirements-local.txt` for MySQL or `requirements.txt` for PostgreSQL/Render. Keep `.env` private. `build.sh` installs dependencies/collects static files; `start.sh` migrates, imports/seeds if configured, expires old reservations and starts Gunicorn.

For a new database run `python manage.py migrate`. For an existing legacy MySQL schema, back up first, run `python manage.py migrate_savora_schema`, then `python manage.py migrate`. No schema changes were made to your original database during validation.

Menu export/import: `python manage.py menu_data export exports/menu.json`, then preview with `python manage.py menu_data import exports/menu.json`; add `--apply` to import into the selected database. Review conflicts rather than overwriting existing dishes. The original menu snapshot is `fixtures/menu.json`.

Tests: `python manage.py test app --settings=Backend.test_settings --noinput`. This does not read `.env`. Use a disposable server via TEST_DATABASE_URL for real PostgreSQL/MySQL coverage. Never use a production role for test database creation.

## Main endpoints

- `GET /` — menu with caller-specific cart quantities
- `GET /health/` — database/schema readiness probe
- `POST /signup/`, `POST /login/`, `POST /logout/<user_id>/` — account session endpoints
- `POST /session-cart/`, `GET /session-cart/<session_id>/`, `DELETE /session-cart/clear/<session_id>/` — guest/account cart operations
- `POST /session-cart/transfer/` — atomically merge a guest cart after authentication
- `POST /update-quantity/<food_id>/` — authenticated cart update
- `POST /create-order/` — create order from product IDs and quantities; server calculates prices
- `POST /verify-payment/` — verify the Razorpay payment against the saved order
- `POST /razorpay/webhook/` — verify and reconcile Razorpay events
- `GET /orders/<user_id>/` — authenticated owner's orders
- `POST /update-order-status/<order_id>/` — admin-email-restricted fulfillment update
- `POST /voice/` — validated voice command interpretation; rule-based fallback works without Groq
