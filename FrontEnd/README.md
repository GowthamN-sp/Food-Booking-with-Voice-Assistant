# Savora frontend

The existing React UI uses Vite, React Router, browser speech APIs and the Django bearer-token API. Screens/styles are preserved.

## Local

Use Node 22.12+ or Node 24. From this directory:

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

The local `.env` sets `VITE_API_BASE_URL=http://localhost:8000`. Match the browser origin in Django's CORS settings.

## Vercel Hobby

Connect the FoodApp Git repository, choose root `FrontEnd`, framework Vite, Node 22.x, install `npm ci`, build `npm run build`, output `dist`. Set `VITE_API_BASE_URL=https://YOUR-BACKEND.onrender.com` for Production. Rebuild after changing it. `vercel.json` preserves deep links and static food images.

```powershell
$env:VITE_API_BASE_URL='https://YOUR-BACKEND.onrender.com'
npm run build
npm audit
```

Builds reject missing/malformed API URLs. Only the backend origin is public configuration: never put Groq/OpenAI keys, database passwords or Razorpay secrets in VITE variables. Auth is an explicit Authorization header with cookies omitted. Allow exact frontend origins on Render.

Food images live in `public/food/` and are deployed with the frontend. Browser speech recognition needs HTTPS and microphone permission; typed commands work without microphone support. Razorpay loads its official Checkout script and sends verification to Django.

See the [complete deployment guide](../README.md), including free-tier limits, test payments and manual browser checks. Nothing should be pushed or deployed without the owner's approval.
