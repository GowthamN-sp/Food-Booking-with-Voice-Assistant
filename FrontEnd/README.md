# Savora frontend

The existing React UI uses Vite, React Router, browser speech APIs and the Django bearer-token API. Screens/styles are preserved.

## Local

Use Node 22.12+ or Node 24. From this directory:

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

The local `.env` sets `VITE_API_BASE_URL=http://localhost:8000`. With Django `DEBUG=True`, local development allows `localhost` and `127.0.0.1` on Vite ports 5173 and 5174. Vite may select 5174 when 5173 is already occupied. Restart Django after changing its settings. Production still uses the explicit `CORS_ALLOWED_ORIGINS` environment setting.

## Vercel Hobby

Connect the FoodApp Git repository, choose root `FrontEnd`, framework Vite, Node 22.x, install `npm ci`, build `npm run build`, output `dist`. Set `VITE_API_BASE_URL=https://YOUR-BACKEND.onrender.com` for Production. Rebuild after changing it. `vercel.json` preserves deep links and static food images.

```powershell
$env:VITE_API_BASE_URL='https://YOUR-BACKEND.onrender.com'
npm run build
npm audit
```

Builds reject missing/malformed API URLs. Only the backend origin is public configuration: never put Groq/OpenAI keys, database passwords or Razorpay secrets in VITE variables. Auth is an explicit Authorization header with cookies omitted. Allow exact frontend origins on Render.

Food images live in `public/food/` and are deployed with the frontend. Browser speech recognition needs HTTPS and microphone permission; typed commands work without microphone support. Razorpay loads its official Checkout script and sends verification to Django.

## Hands-free Echo

Click **Enable hands-free** in the voice strip and allow microphone access once per page session. Say **“Hey Echo, find pizza”** from any page to open Echo and send your request, or say **“Hey Echo”**, pause, then speak your request within 12 seconds. “Hi Echo” and “Okay Echo” also work. Echo reads voice replies aloud, then resumes waiting for the wake phrase. **Turn off** stops microphone use. Manual microphone and typed input remain available.

The single shared recognizer pauses while Echo is processing or speaking and while the tab is hidden. Listening resumes automatically after normal recognition timeouts; permission errors and repeated connection failures require enabling it again. Reloading the page leaves hands-free off. Use a supported browser such as Chrome on HTTPS or localhost. Browser/OS restrictions may suspend recognition; this is an active-tab feature, not a system-wide background assistant. Browser speech services may transmit audio to their provider; only requests following a wake phrase are sent to Savora's Echo API. Recognition uses Echo's selected conversation language.

Voice regression checks: `node --test tests/speech.test.mjs tests/ui.test.mjs`.

See the [complete deployment guide](../README.md), including free-tier limits, test payments and manual browser checks. Nothing should be pushed or deployed without the owner's approval.
