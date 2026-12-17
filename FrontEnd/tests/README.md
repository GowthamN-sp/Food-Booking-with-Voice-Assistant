# Frontend UI verification

Run the targeted logic checks from `FoodApp/FrontEnd`:

```powershell
node --test tests/ui.test.mjs
npm run lint
$env:VITE_API_BASE_URL = 'http://127.0.0.1:8000'
npm run build
npm audit
```

The build requires an API origin. Use the intended production API origin for a deployment build.

`browser.html` runs the actual React application in controlled iframe viewports, using `fixture.js` to supply isolated API responses. These fixtures are test code and are excluded from the Vite production entry point. Payment and order creation requests are blocked. They do not prove successful live authentication or gateway payment.

With Vite running at localhost:5173, open `http://[::1]:5173/tests/browser.html` in a dedicated browser window and press **Run responsive and functional checks**. The runner checks eleven routes at nine widths, then populated-cart layouts and functional flows. It temporarily uses test storage on the IPv6 origin and restores the named storage keys afterward.

To save the JSON report, run this collector from the repository root before starting the browser checks:

```powershell
python FoodApp/verification/collect-browser-results.py
```

The collector binds only to 127.0.0.1:8766 and accepts reports from the local test origin. Stop it when verification is finished. The runner also displays results if the collector is unavailable.

`?flows=1` reuses `matrix-results.json` for development; use the plain URL after layout changes to get fresh measurements. The saved matrix is evidence from December 15, 2026.

`live.js` is an optional browser-console test module intended only for a disposable guest session against the local Django API. It changes that session's cart and later removes its test additions. Do not run it against a customer's session. The completed live report is preserved in `verification/live-functional-results.json`.

The recorded December 15 suite passed 108 layout checks and 19 fixture flows. Additional fixture cases for empty narration, visible cart errors, populated favorites, and selected addresses were added afterward; they remain unexecuted because resumed Computer Use was stopped with Escape. Final unit, lint, build, audit, and backend results are recorded separately for December 17.
# Hands-free voice checks

Run `node --test tests/speech.test.mjs tests/ui.test.mjs` for speech state transitions and UI utility regressions. Open `/tests/voice.html` on the Vite server and click **Run voice checks** for the isolated React integration checks. Speech, microphone events, spoken replies and the Echo API are simulated; the fixture does not request microphone permission or use customer data. It checks cross-page wake commands under StrictMode, duplicate submissions, standalone wake phrases, pauses during processing/speaking, manual search takeover, automatic restarts, stopping voice, turning off and permission failures.

For an acoustic check, use the real app on HTTPS or localhost, click **Enable hands-free**, grant microphone access, and say “Hey Echo, find pizza”. Repeat after the spoken reply. Also try “Hey Echo”, pause, then your request; hide and return to the tab; and click **Turn off** to confirm the browser microphone indicator clears. This feature runs in the active tab and depends on the browser speech service.
