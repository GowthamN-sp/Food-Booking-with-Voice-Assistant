# Savora deployment validation ? 26 November 2026

## Result

The repository is prepared for the requested free portfolio architecture, with source changes kept local. No commit, push, remote database write or deployment was performed. Existing UI/layout/styles and features were retained; JSX changes only escape apostrophes and declare existing props for lint.

## Checks performed

| Check | Result |
| --- | --- |
| Django API/unit suite on isolated PostgreSQL 17.6 | 36 tests passed |
| Same suite on isolated local MySQL 8.0 test databases | 36 tests passed |
| Same suite on in-memory SQLite (fast test option only) | 36 tests passed |
| HTTPS redirect / health-probe exemption | Focused PostgreSQL test passed after final configuration change |
| Existing-table migration adoption | Tested: valid existing tables are adopted without DDL |
| Fresh database migrations | Passed on PostgreSQL, MySQL and SQLite |
| `makemigrations --check --dry-run` | No model/migration drift |
| Python 3.11 source compilation | 28 Python files passed (runtime tests used Python 3.13.3) |
| `check --deploy --fail-level WARNING` | Passed with production environment settings |
| `collectstatic --noinput` | 127 files copied, 381 post-processed |
| Original MySQL menu export | 30 dishes, 7 categories; no account/order/customer export |
| PostgreSQL menu import | First import: 30 inserted; repeat: 0 inserted, 30 preserved |
| Bundled menu images | All 30 snapshot paths exist under `FrontEnd/public/` |
| Frontend lint | Passed with zero errors/warnings |
| Vite 8.3.8 production build | Passed; JS about 309 kB / 98 kB gzip |
| Frontend dependency audit | 0 reported vulnerabilities after updates; React Router 7.18.7 |
| Manifest checks | Package/lockfile match; SPA rewrite includes routes and excludes assets |
| Shell scripts | Bash syntax checks passed; LF endings enforced |
| Local HTTP smoke | API `/health/` and frontend `/` returned 200 |
| Secrets hygiene | Real backend `.env` remains ignored; no tracked `.env`; historical outer audit credential values redacted |
| Git whitespace checks | Passed |

Tests include signup, password hashing, invalid login, logout token revocation, cross-account order/cart access, guest cart merge/replay, stock bounds, server-side pricing, COD, Razorpay failure compensation, invalid signatures, captured amounts/currency, payment replay, HMAC webhooks, expiry and a capture/expiry race. AI tests cover Groq-compatible structured responses, malformed output, timeouts, local fallback, paid fallback disabled by default, explicit opt-in and 429 limits. Tests reject boolean/fractional quantities and invalid JSON.

Provider HTTP calls are mocked in automated tests. Webhook HMAC tests use actual cryptographic signatures. No paid OpenAI call or real payment was made.

## Important limits and remaining manual checks

1. **Rotate previously exposed credentials before publication.** The pre-existing outer `FINAL_SUMMARY.md` contained credential values. Redaction is not rotation and does not rewrite Git history. Existing `.env` values were not changed or printed intentionally as part of setup; generate fresh provider keys and a new production Django secret.
2. **Browser UI interaction could not be completed.** The browser access host was unavailable. Automatic approval review rejected access to the available native Chrome window because it was a signed-in Gmail window unrelated to this task. No Gmail window was opened. A dedicated local-test browser window or manual UI pass is still required. Browser speech/microphone permission and visual responsiveness are unverified.
3. **Groq and Razorpay external smoke tests remain.** After rotating keys, test Groq using the configured free account/model and exercise a Razorpay Test Mode capture, callback and signed webhook against your approved deployment. The tests do not prove provider credentials, account entitlements or network reachability.
4. **Gunicorn/host runtime is not exercised on Windows.** Gunicorn is configured for Render's Linux runtime; startup shell syntax, Django WSGI configuration/static collection and API behavior are checked locally. Review Render startup/health logs after an approved deployment.
5. **Free plans have limits.** Render sleeps and has ephemeral disk; Neon/Groq/Vercel have quotas. Vercel Hobby is personal/non-commercial. This is a zero-cost portfolio configuration within those quotas, not an always-on commercial deployment guarantee.
6. **Checkout expiry is opportunistic.** Without a paid scheduler, abandoned reservations expire on startup or the next checkout (30-minute threshold, up to 100 per pass), not exactly on a timed schedule while idle. Never treat a late capture as a newly fulfillable order.
7. **Original database was not migrated in place.** Validation used disposable test databases and a read-only export from the original menu. Existing legacy MySQL upgrade should still be rehearsed on your own full backup before applying it to valuable accounts/orders. Export/import transfers menu data only.
8. **Local dependency cache needs refresh.** The original `node_modules` had a locked native Rollup binary. Final frontend checks used an isolated source copy. Stop your existing Vite processes and run `npm ci` in `FrontEnd/` before resuming local development. Never commit node_modules or test tools.
9. **Existing product/security boundaries remain.** No email verification/password reset/profile editing was added. Keep admin email configuration empty for a public demo unless those accounts already belong to you. Existing bearer tokens use localStorage; rate limiting is lightweight database-based protection and may group users behind a shared proxy IP.

The exact local commands, deployment environment variables, directory roots, build/start commands, menu transfer procedure, webhook setup and post-deployment checklist are in [README.md](README.md).

## Changed files

Paths below are relative to the actual `FoodApp` Git repository. The original outer repository's `.vscode/` and nested Git relationship were preserved.

- `.gitattributes`
- `.gitignore`
- `Backend/.env.example`
- `Backend/.env.production.example`
- `Backend/Backend/settings.py`
- `Backend/Backend/test_settings.py`
- `Backend/QUICK_REFERENCE.md`
- `Backend/README.md`
- `Backend/SECURITY_SETUP.md`
- `Backend/app/management/commands/expire_savora_pending_orders.py`
- `Backend/app/management/commands/menu_data.py`
- `Backend/app/management/commands/migrate_savora_schema.py`
- `Backend/app/management/commands/seed_food_items.py`
- `Backend/app/management/commands/update_savora_market_prices.py`
- `Backend/app/middleware.py`
- `Backend/app/migrations/0002_portable_schema.py`
- `Backend/app/models.py`
- `Backend/app/payments.py`
- `Backend/app/rate_limits.py`
- `Backend/app/sql.py`
- `Backend/app/test_integration.py`
- `Backend/app/views.py`
- `Backend/build.sh`
- `Backend/fixtures/menu.json`
- `Backend/requirements-local.txt`
- `Backend/requirements.txt`
- `Backend/start.sh`
- `FrontEnd/README.md`
- `FrontEnd/eslint.config.js`
- `FrontEnd/package-lock.json`
- `FrontEnd/package.json`
- `FrontEnd/src/components/CartPage.jsx`
- `FrontEnd/src/components/NotFoundPage.jsx`
- `FrontEnd/src/components/ProtectedRoute.jsx`
- `FrontEnd/src/config.js`
- `FrontEnd/src/context/GlobalStateContext.jsx`
- `FrontEnd/vercel.json`
- `FrontEnd/vite.config.js`
- `PRODUCTION_SETUP.md`
- `README.md`
- `VALIDATION.md`
- `render.yaml`

Outer workspace files also changed: `.gitignore` (test tooling/secret ignores) and `FINAL_SUMMARY.md` (credential redaction only).
