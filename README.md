# Savora ? food booking with Echo voice assistant

React/Vite on **Vercel Hobby**, Django on **Render Free**, PostgreSQL on **Neon Free**, **Groq Free** voice command parsing, and **Razorpay Test Mode**. Existing screens, guest/account carts, menu filtering, stock reservations, COD, online payments, order history and voice commands are retained.

This is a personal portfolio demo, not a real food service or an availability-guaranteed production system. No deployment, push, account provisioning or real payment is performed by these changes.

## Repository layout

- `FrontEnd/`: React UI; `public/food/` contains persistent bundled images.
- `Backend/`: Django API, migrations, tests, deployment scripts and menu fixtures.
- `render.yaml`: free backend service; no paid database, disk, worker or cron.
- `FrontEnd/vercel.json`: Vite build, security headers and SPA deep-link rewrites.

**Checkout note:** this workspace contains an outer Git repository and a separate Git repository at `FoodApp/`. The deployment paths below assume the connected Git repository is the **FoodApp repository**, whose root contains `Backend/`, `FrontEnd/` and `render.yaml`. Do not deploy the outer repository's Git link as if it contained these files. If you intentionally publish a normal monorepo with `FoodApp/` as a tracked directory instead, set Render root to `FoodApp/Backend`, Vercel root to `FoodApp/FrontEnd`, and select `FoodApp/render.yaml` as the Blueprint path. Review this before any approved push.

## Local setup (PowerShell)

Use Python 3.11?3.13, Node 22.12+ (or Node 24), and MySQL 8.0.13+ or PostgreSQL 14+. Commands below start from this README's directory.

```powershell
cd Backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-local.txt
Copy-Item .env.example .env
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Edit `Backend/.env`: put the generated key in `DJANGO_SECRET_KEY`, keep `DEBUG=True`, set `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, and leave `DATABASE_URL` empty to use MySQL. Create the selected database with UTF-8 encoding through MySQL Workbench or your SQL client if it does not exist. `requirements-local.txt` adds mysqlclient; Render's `requirements.txt` only needs PostgreSQL dependencies. Linux MySQL development may require MySQL client headers, a compiler and pkg-config before installing mysqlclient.

For local PostgreSQL, install `requirements.txt` instead and set `DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/savora`. URL-encode special characters in the username/password. `DATABASE_URL` takes precedence over every `DB_*` field. Do not paste a database URL into a frontend variable.

For an **existing legacy MySQL database**, take a backup first, then run:

```powershell
python manage.py migrate_savora_schema
python manage.py migrate --noinput
```

For a **fresh database** on either engine, run only:

```powershell
python manage.py migrate --noinput
```

Migration `0001` is left unchanged. `0002` freezes the current model state, creates absent tables, and adopts existing tables only after checking all required columns. It does not drop/recreate existing tables or overwrite menu data. An incomplete legacy schema fails with instructions to run the MySQL upgrader. `0002` deliberately has no destructive reverse operation; restore a verified backup for a rollback. The legacy upgrader is MySQL-only and must not run against Neon. Test adoption on a restored backup before upgrading valuable data.

Choose **one** menu source:

```powershell
# Original menu snapshot: 30 dishes, with the original categories/prices/image paths.
python manage.py menu_data import fixtures/menu.json
python manage.py menu_data import fixtures/menu.json --apply
# Alternatively, add the 20 bundled sample dishes to the current menu:
# python manage.py seed_food_items
python manage.py check
python manage.py runserver 127.0.0.1:8000
```

The snapshot is menu-only: no users, credentials, carts or order/customer data. Imports preview by default, validate the entire file, use a transaction, reject conflicting IDs/names and preserve existing rows. Repeating `--apply` skips existing items, including their current prices/stock. PostgreSQL sequences are reset after import. Seeding never overwrites an existing dish. Do not use seeding to reset inventory.

Stop any existing Vite dev server before running `npm ci` on Windows so native build-tool files are not locked.

In a second terminal:

```powershell
cd FrontEnd
Copy-Item .env.example .env
npm ci
npm run dev
```

Open `http://localhost:5173`. The local API origin is `http://localhost:8000`. If using `127.0.0.1:5173` instead, add that exact origin to `CORS_ALLOWED_ORIGINS`. Verify `http://localhost:8000/health/` returns HTTP 200 and `schemaReady: true`.

## Export your latest existing menu

From `Backend/`, while configured for the **source MySQL database**:

```powershell
New-Item -ItemType Directory -Path exports -Force
python manage.py menu_data export exports/menu-latest.json
```

The export refuses to overwrite a file. Categories are strings on menu items in the existing schema; there is no separate category table to lose. The export preserves IDs, descriptions, prices, categories, ratings, availability, stock, inventory tracking and image paths. Legacy shared cart quantities are intentionally not transferred. Only menu data is migrated; accounts and order histories remain in the source database.

For deployment, review the JSON for public menu data and copy it to `Backend/fixtures/menu.json` if you want a newer snapshot. If you prefer a private one-time import, configure Neon locally and run the import command against it **only when you are ready to write to that database**. Do not run the full Django test suite against a production database role.

Food image paths should be `/food/filename.jpg` or `/food/filename.svg`; copy any additional local images to `FrontEnd/public/food/` before building. All 30 current snapshot image paths have bundled files. These are served by Vercel and persist across backend restarts/redeployments. Runtime uploads to Render's ephemeral filesystem are not supported. External HTTPS image URLs may work but their persistence depends on the external host. The old `public/food/update_food_images.sql` is a legacy MySQL reference, not a deployment migration.

## Deploy after reviewing and approving the source

### 1. Create Neon Free

1. Create a Free Neon project in a region near the Render service.
2. In **Connect**, copy the PostgreSQL connection string, preferably the pooled hostname for the API. Preserve `sslmode=require`; use this only as the backend `DATABASE_URL`.
3. Keep the Free plan. Do not enable paid compute or paid add-ons. Store backups separately; free restore retention is limited.

Django disables server-side cursors for transaction pooling, uses health checks, a 10-second database connect timeout and `DB_CONN_MAX_AGE=0` by default. Production PostgreSQL always requires TLS. For administrative migrations you can use a direct connection string if needed; the schema uses no session-dependent SQL.

### 2. Create the Render Free backend

1. After an approved source push, select **New ? Blueprint**, choose the FoodApp repository, and use `render.yaml`. Review that the only resource is a **Free web service**.
2. Enter these environment variables in Render (use your actual hostnames):

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon connection string with TLS |
| `DJANGO_SECRET_KEY` | Blueprint-generated stable random secret |
| `DEBUG` | `False` |
| `LOAD_DOTENV` | `false` |
| `ALLOWED_HOSTS` | Your backend hostname, without `https://`; Render's assigned hostname is also added automatically |
| `CORS_ALLOWED_ORIGINS` | `https://YOUR-FRONTEND.vercel.app` |
| `CSRF_TRUSTED_ORIGINS` | `https://YOUR-FRONTEND.vercel.app,https://YOUR-BACKEND.onrender.com` |
| `GROQ_API_KEY` | Key from a Groq Free account, or empty for deterministic fallback |
| `GROQ_MODEL` | `openai/gpt-oss-20b` |
| `ALLOW_OPENAI_FALLBACK` | `false` |
| `RAZORPAY_TEST_MODE` | `true` |
| `RAZORPAY_KEY_ID` | Your `rzp_test_...` key ID |
| `RAZORPAY_KEY_SECRET` | Matching test key secret, backend only |
| `RAZORPAY_WEBHOOK_SECRET` | Independently generated test webhook secret |
| `MENU_IMPORT_FILE` | `fixtures/menu.json` to import the original 30-item menu |
| `SEED_MENU` | `false` when importing the original menu |

3. Manual configuration equivalent: root `Backend`, build `bash build.sh`, start `bash start.sh`, health path `/health/`, instance **Free**, Python **3.13.3**. `build.sh` installs requirements and runs collectstatic. `start.sh` runs migrations, optional idempotent menu import/seed, expires stale reservations, then starts Gunicorn with one worker/four threads on Render's `$PORT`.
4. Keep auto-deploy disabled until you choose to enable it. The Blueprint uses `autoDeployTrigger: off`.
5. Open `https://YOUR-BACKEND.onrender.com/health/` and check HTTP 200. Then confirm `/` returns your 30 dishes. A cold start can take a minute or longer.

Render Free has no shell, persistent disk or pre-deploy command. Initialization therefore runs before Gunicorn starts. Do not add a paid pre-deploy worker or paid cron. Failed migrations/imports fail startup rather than silently serving an incomplete database. Keep migrations backward-compatible during rolling deploys.

### 3. Create the Vercel Hobby frontend

1. Import the same approved FoodApp repository. Choose the personal **Hobby** plan, root directory **FrontEnd**, framework **Vite**, Node **22.x**, install command **npm ci**, build command **npm run build**, output **dist**.
2. Set **`VITE_API_BASE_URL=https://YOUR-BACKEND.onrender.com`** in the Production environment. This is the only required public application variable. Do not set any API key, database password, Django secret, or Razorpay secret in Vercel/Vite variables.
3. Deploy only after approval. Copy the final stable Vercel origin into Render's CORS/CSRF values and redeploy the backend if the hostname changed. Rebuild the frontend whenever its API origin changes.
4. Check direct navigation and refresh at `/cart`, `/login`, `/orders`, `/profile` and an unknown route. Vercel rewrites application paths to `index.html`; image/asset paths remain static.
5. For preview deployments, explicitly add the exact preview origin to CORS if needed. Do not allow `*.vercel.app` or wildcard CORS.

Production builds fail when the API URL is absent or malformed. HTTPS is required for a non-local backend. The existing UI is unchanged.

### 4. Configure Razorpay Test Mode

In the Razorpay dashboard select **Test Mode**, create test API keys and a webhook for `https://YOUR-BACKEND.onrender.com/razorpay/webhook/`. Subscribe to `payment.captured` and `payment.failed`, and set the same webhook secret on Render. Enable automatic capture for test payments. Follow Razorpay's current test-payment instructions; no real card details or money are needed.

Savora computes amounts from saved menu prices, creates the gateway order on the server, validates the callback signature, fetches the gateway payment, checks order/amount/currency/captured status and verifies webhook HMACs. Replayed callbacks/webhooks do not reserve/release stock again. Late capture after reservation expiry stays cancelled and is flagged for manual reconciliation. Live keys are rejected by default.

Abandoned online orders expire after 30 minutes when the next checkout runs or the backend restarts. With no traffic they remain pending until then; no paid scheduler is required. Optional manual maintenance: `python manage.py expire_savora_pending_orders --minutes 30`. Review a payment's actual gateway state before retrying a checkout after a connection failure.

## Authentication, security and voice

- Authentication stays as signed, 12-hour bearer tokens; logout increments a database token version. The API ignores Django session cookies for user authentication. Guest IDs and auth tokens stay in the existing browser localStorage. Tokens remain sensitive to XSS and shared-device access; sign out after testing.
- Requests explicitly omit cookies. Exact CORS origins allow Authorization preflight across Vercel/Render without third-party cookies or `SameSite=None`. Django admin still uses its own secure, HttpOnly, same-site session cookies and CSRF protection. API CSRF exemptions are limited to the existing bearer/guest-token flows; webhook authentication is HMAC.
- Production defaults enable HTTPS redirect, trusted proxy HTTPS detection, secure cookies, HSTS, nosniff and frame denial. Only run behind a proxy that sets `X-Forwarded-Proto`. The non-sensitive health probe is exempt from HTTPS redirects so it actually checks readiness. API responses use `Cache-Control: no-store` so shared caches cannot mix carts/users.
- Keep `SAVORA_ADMIN_EMAILS` empty for a public demo unless you have already created and secured those accounts. This app has no email verification, password reset or self-service profile edit feature; do not allow visitors to claim configured admin addresses.
- Voice/auth limits live in PostgreSQL, shared across threads/workers. Defaults: voice 10/minute per backend-observed IP and 20/minute globally, login/signup 10/minute combined per IP. `Retry-After` accompanies 429s. Proxy IP sharing can group visitors; arbitrary forwarded IP headers are intentionally not trusted. This is lightweight portfolio abuse protection, not DDoS protection.
- Echo uses browser speech recognition and speech synthesis; microphone access requires permission and HTTPS (localhost is allowed). Typed commands remain available. Groq interprets text; it does not receive microphone audio from this backend.
- Groq failures, timeouts, malformed output or quota exhaustion fall back to validated local commands. AI output never determines prices, bypasses auth or directly triggers payments. Paid OpenAI fallback is **off**, even if an OpenAI key exists. Opting in requires `ALLOW_OPENAI_FALLBACK=true`, `OPENAI_API_KEY` and optionally `OPENAI_MODEL`; that is outside a completely free setup.
- The current default `openai/gpt-oss-20b` is served **by Groq** through the OpenAI-compatible SDK. It does not invoke the paid OpenAI endpoint. Groq's older Llama default is now listed as enterprise-only; review their model catalog periodically.
- Real secrets belong only in ignored `.env` files or backend host secrets. A legacy outer `FINAL_SUMMARY.md` contained credentials and was redacted; **rotate any previously exposed keys and database passwords before publication**. Redaction cannot revoke them or erase Git history. Do not print `.env` or commit credentials.

## Tests and validation

```powershell
# Backend: isolated in-memory test database, no .env loaded and no paid API calls.
cd Backend
python manage.py test app --settings=Backend.test_settings --noinput
python manage.py makemigrations --check --dry-run --settings=Backend.test_settings

# Real database regression run: use a disposable database server/role with CREATE DATABASE.
$env:TEST_DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/postgres'
python manage.py test app --settings=Backend.test_settings --noinput
Remove-Item Env:TEST_DATABASE_URL
# MySQL also works: mysql://USER:PASSWORD@localhost:3306/savora_validation

# Set real production environment variables first; do not use your local DEBUG=True file.
python manage.py check --deploy --fail-level WARNING
python manage.py collectstatic --noinput

cd ../FrontEnd
npm ci
$env:VITE_API_BASE_URL='https://YOUR-BACKEND.onrender.com'
npm run build
npm audit
```

Tests cover auth/revocation, menu, guest transfer and cart isolation, quantity/stock checks, server pricing, COD, mocked Razorpay creation/signature/capture/replay/failure, signed webhooks, expiry, CORS, menu transfer, Groq failure fallback and rate limiting. Mocked provider tests do not replace a manual Groq/Razorpay Test Mode smoke test with your rotated keys. See `VALIDATION.md` for the exact checks performed and limits.

After deployment: signup ? add guest items ? login and confirm transfer ? change quantities ? place COD ? inspect history ? test online capture ? verify webhook ? retry voice/text commands ? logout and confirm the old token is rejected ? restart backend and verify menu/images/orders persist.

## Free-tier limits and official references

Checked 26 November 2026; provider plans and quotas can change. Keep all accounts on their free/personal tiers and do not enable paid fallback or paid add-ons. A zero-cost demo is possible within quotas, but cannot be promised unlimited or always-on.

- [Render Free](https://render.com/docs/free): sleeps after inactivity, restarts, ephemeral disk, resource/usage limits, no free shell or persistent disk; intended for hobby/testing rather than a production SLA.
- [Vercel Hobby](https://vercel.com/docs/plans/hobby): personal, non-commercial use and usage caps. Do not use this portfolio setup to sell real food.
- [Neon Free pricing](https://neon.com/pricing) and [Django connection guide](https://neon.com/docs/guides/django): managed PostgreSQL, scale-to-zero, compute/storage/restore limits. Check the dashboard's current quotas.
- [Groq models](https://console.groq.com/docs/models), [rate limits](https://console.groq.com/docs/rate-limits), [OpenAI compatibility](https://console.groq.com/docs/openai): model availability and request/token quotas apply at organization level.
- [Razorpay test payments](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/): exercise checkout and webhooks in Test Mode only.
