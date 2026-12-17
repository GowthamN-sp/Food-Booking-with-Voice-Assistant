# Savora V2 — local-review patch

Base GitHub commit: `ace3a2119f3af01b016b03330be1b3ee6a233276` (main, 2026-11-27).

## Includes

- Updated visual tokens, responsive mobile tab navigation, dedicated Echo landing page.
- Backend-grounded Echo chat tools (search, menu subtotals, deterministic meal selection, cart update, latest order status) plus optional Groq SSE narration. The LLM does not choose or execute tools; server-side routing does. No payments initiated by AI.
- Signed-in favorites API and device-local guest favorites view; favorites UI.
- Backend saved-address API, location picker and selection of saved addresses in the existing checkout form. Real delivery-zone validation is not wired in.
- Additive Django migration for favorites, addresses, and short account-only Echo history.
- PWA install manifest, icons, conservative public-shell service worker.
- 30 retouched **existing** JPG photos. Removed legacy baked-in promotional title strips and improved consistency, but these are NOT newly generated white-background photos.
- Render startup guarded by explicit `APPLY_MENU_IMPORT=true`; previously an environment variable could cause menu import on every restart.
- Vercel geolocation permission header update.

## Not included / must not be represented as complete

- A full end-to-end redesign of every customer screen, real delivery-zone validation, and cross-device guest favorite merge.
- Real model-driven Groq function calling in the new Echo chat (the previous Groq voice endpoint remains untouched). The new tool dispatcher is deterministic.
- Verified multilingual STT/synthesis, voice barge-in, and full conversation context sent to the model. Groq token streaming is implemented behind an SSE endpoint, but has not been live-tested with provider credentials.
- Newly generated food photography with off-white studio backgrounds; 30 existing source photos are cropped/optimized instead.
- Real live courier GPS, production delivery-radius validation, and payment webhook reconciliation improvements.
- Verified builds/tests against installed dependencies and production provider dashboards; local test required.

## Apply

Use a clean worktree from the exact base commit (or ensure the patch checks):

```powershell
git switch -c feat/savora-v2-local
git apply --check --binary .\savora-v2-local.patch
git apply --binary .\savora-v2-local.patch
.\Setup-SavoraV2.ps1
```

Do NOT push/merge/deploy without inspecting the result. Back up Neon first if deploying Django migrations. `start.sh` runs `migrate` at Render startup; deploy only after planned migration validation on a database copy. Keep `APPLY_MENU_IMPORT=false` unless intentionally reseeding the menu. `SEED_MENU=false` should remain in Render.

## Rollback

Before commit: `git apply -R --binary savora-v2-local.patch` from the repository root (only if the patch is the only local modification). After commit: revert the feature commit. Additive Django tables can remain without affecting the original ordering schema; don't drop customer data casually. If a deployment fails, revert the frontend/backend commits and redeploy the former known-good builds.

## API endpoints

`GET/POST/DELETE /v2/favorites/` (Bearer token required), `GET/POST/DELETE /v2/addresses/` (Bearer token required), `POST /v2/echo/` and `/v2/echo/stream/` (guest session or user token), `GET /v2/echo/history/` (Bearer token required). Existing `/voice/`, `/create-order/`, `/verify-payment/`, and `/razorpay/webhook/` unchanged.
