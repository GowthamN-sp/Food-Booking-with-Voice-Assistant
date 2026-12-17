# Savora V2 — review-first deployment

**Important:** This is an incremental local-preview patch, not a fully validated production release. No action here should be run against the production database until a tested backup/restore path exists.

## Baseline and local workflow

The binary patch targets `GowthamN-sp/Food-Booking-with-Voice-Assistant` `main` commit `ace3a2119f3af01b016b03330be1b3ee6a233276`.

Open PowerShell in your existing local Git repository. Use a clean worktree and create a development branch:

```powershell
git status
git rev-parse HEAD
git switch -c feat/savora-v2-local
git apply --check --binary .\savora-v2-local.patch
git apply --binary .\savora-v2-local.patch
.\Setup-SavoraV2.ps1
```

The patch and 30 JPG replacements change working-tree files only. `git apply` does not commit, push, migrate, or deploy.

### Local backend

Use your own isolated local database (not the production Neon DATABASE_URL). Create and activate a venv, install `Backend/requirements.txt`, then run Django checks/migrations on that test DB:

```powershell
cd Backend
python -m pip install -r requirements.txt
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py migrate
python manage.py test --settings=Backend.test_settings
```

Test `GET /`, `GET /health/`, signed-in favorites, saved addresses, Echo chat/stream, guest cart, login transfer, COD, and Razorpay test payments. Some new endpoints require the additive `0003_savora_v2_customer` migration before they work.

## Review hosting settings before release

- **Vercel:** Existing Vite build and frontend URL remain. Confirm `FrontEnd` is still the correct project root and `VITE_API_BASE_URL` points to the existing Render API.
- **Render:** Existing API URL remains. `render.yaml` has automatic deployment disabled. Review the manual deployment action before clicking it.
- **Neon:** Export/backup before the first new backend release. Test the migration against a copy of the production schema. The patch adds independent customer tables; it does not rewrite orders or FoodItems.
- **Menu import:** `start.sh` now needs **`APPLY_MENU_IMPORT=true`** to import `MENU_IMPORT_FILE`. Leave it false/absent in normal deployment. Keep `SEED_MENU=false`. Otherwise current prices/stock could be unintentionally replaced.
- **Groq:** If configured, Echo's new SSE endpoint streams model-generated narration of verified tool results. Without Groq it streams a deterministic result. Test actual limits and backend worker behavior.
- **Razorpay:** Existing test-mode payment endpoints remain unchanged; verify callbacks, ownership, captured status, errors and webhook on a test order. Do not enable live mode as part of this patch.
- **Maps:** GPS and OSM location-picker operate over HTTPS when permitted; saved addresses can populate the current checkout text area. The patch does **not** verify delivery radius or calculate geographic fees.
- **PWA:** Install manifest/service worker caches public assets, not private authenticated API responses. Test update/reload behavior after new deployment.

## Suggested controlled deployment order

1. Backup the production database, export current environment settings, and note the current known-good Render and Vercel deployments.
2. Push the feature branch **only after local validation and your explicit decision**; inspect a Vercel preview, especially mobile navigation and the new cropped food images.
3. Validate the Django migration against an isolated Neon copy. Review migration SQL if needed.
4. Deploy the updated Render backend, then verify `/health/`, legacy APIs and the V2 endpoints. Deploy frontend only after backend compatibility is confirmed.
5. Release the Vercel frontend and run a fresh-browser smoke test on desktop/mobile; test Echo, cart, address selection, order status and Razorpay in test mode.
6. Keep the previous deployment ready for rollback. For a frontend/backend regression, revert the feature commit and redeploy the old build. Do not automatically roll back database tables containing customer data.

## Limitations

This patch is not an all-screen redesign and does not implement genuine provider-chosen function-calling, guaranteed Kannada/Hindi speech support, production courier tracking, delivery-zone pricing, or new AI-generated licensed photos. Those must be separately validated/implemented before calling Savora 2.0 complete.
