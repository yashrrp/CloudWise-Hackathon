# CloudWise Test Report

- **Date of run:** 28 December 2026
- **Environment:** Linux (cloud VM), Node.js v24.22.1, npm 11.19.1
- **Test runner:** built-in `node --test` with `supertest` (HTTP) and `mongodb-memory-server` (real MongoDB, in-memory instance)
- **Command:** `cd server && npm test`

## 1. Summary

| Test file | Area | Tests | Passed | Failed |
| --- | --- | --- | --- | --- |
| `server/tests/engines.test.js` | Config, cost engine, scaling engine, advisors, parser | 20 | 20 | 0 |
| `server/tests/api.test.js` | REST API contract, validation, reports, exports, CORS, 404 | 23 | 23 | 0 |
| `server/tests/db.test.js` | MongoDB persistence and schema validation | 2 | 2 | 0 |
| **Total** | | **45** | **45** | **0** |

Frontend production build: `cd client && npm run build` -> **success** (2,259 modules, `dist/index.html` 0.73 kB, CSS 35.87 kB, JS 857.96 kB / 237.51 kB gzip). Vite prints a chunk-size warning (> 500 kB) because Recharts is bundled; this is a warning, not an error.

> Note: `npm test` runs the three test files listed above. Earlier drafts used `node --test tests/`, which fails on Node 24 because the directory is treated as a module; the script now names the files explicitly.

## 2. Engine tests (`engines.test.js`) — 20 passed

| # | Test | Input | Expected | Result |
| --- | --- | --- | --- | --- |
| 1 | Config matches the official page 1 values | `cloudwise.config.js` | 70% target, min 1, delay 1 h, 30/720, 36-month term, all rates (₹4/8/16, 150 req/s, 40% reserved, ₹6/150, ₹150/user, ₹2/GB, ₹5/GB, ₹2,40,000, ₹3,000, 400 req/s) | PASS |
| 2 | `instancesNeeded` formula | various rps, capacity, target, min | `max(min, ceil(rps / (capacity × 0.70)))`, floor 1 | PASS |
| 3 | Flat 70 req/s, 100 users, 100 GB, 50 GB | flat curve | On-demand IaaS 3330 (compute 2880, storage 200, transfer 250, daily 111); reserved 2178 (compute 1728); PaaS 4770 (4320); SaaS 15450 (15000); on-premise 9666.67; cheapest suitable = reserved IaaS; mixed 2178 (saving 1152, 34.59%); break-even `null` | PASS |
| 4 | Flat 500 req/s, 1000 users, no storage/transfer | flat curve | All IaaS sizes cost the same; on-demand 23040; reserved 13824; PaaS 21600; SaaS 150000; on-premise 19333.33; break-even month 62 (series through month 62) | PASS |
| 5 | Zero values | users 0, storage 0, transfer 0 | Accepted; no negative costs | PASS |
| 6 | Suitability rules | `needsOsControl`, `dataOnCampus` | OS control -> PaaS and SaaS unsuitable; data on campus -> all public cloud unsuitable, on-premise suitable; `cheapestSuitable` ignores unsuitable options | PASS |
| 7 | College ERP template | 800 users, template curve, 100 GB, 50 GB | Peak 6 Small instances, non-negative results, on-demand IaaS cheapest at 9210 | PASS |
| 8 | Bad curve length | 23 values | `estimateCost` throws | PASS |
| 9 | Simulator: flat load, enough instances | flat 100 rps, Small, initial 2 | No events, no breaches, cost 192 | PASS |
| 10 | Simulator: scale-up delay breach | flat 100 rps, Small, initial 1 | 1 breach hour (hour 0, delay), 1 scale-out effective hour 1, cost 188, saving 4 (2.08%), waste 0 | PASS |
| 11 | Simulator: one-hour spike | 10, then 500 at hour 1, 10 after | Scale-out at hour 1 (delta 7, effective hour 2), scale-in at hour 2 (−7); cost 96, fixed 768, saved 672 (87.5%), waste 83.85% | PASS |
| 12 | Simulator: max cap | 1000 rps, max 3 | 24 breach hours with cause `max-instances-cap`; cost 288, fixed 1440 | PASS |
| 13 | Simulator: min floor | zero traffic, min 2 | Running instances never below 2 | PASS |
| 14 | Simulator: PaaS scaling | 1000 rps at hours 1–2, PaaS | One instance at a time: events (1 out 1), (2 out 1), (3 in −1), (4 in −1); breaches hours 1–2; cost 156 | PASS |
| 15 | Simulator: scale-out step | step 2 at 500 rps | Running `[1,3,5,7,8,8]`, 4 events, breaches hours 0–3 | PASS |
| 16 | Simulator: cooldown | 1 hour cooldown, rising load | Only 1 scaling event | PASS |
| 17 | Simulator determinism | Same inputs twice | Deep-equal results | PASS |
| 18 | Service advisor | Three different profiles | Not hard-coded: returns PaaS, IaaS and SaaS for the matching inputs | PASS |
| 19 | Deployment advisor | Rule-based profiles | Transparent rules drive Public, Private, Hybrid and Community results | PASS |
| 20 | Plain-English parser | Example sentences | Extracts users, storage, data out, template, OS-control flag | PASS |

## 3. API tests (`api.test.js`) — 23 passed

Environment for these tests: `NODE_ENV=test`, `ROLL_NO=TESTROLL001`, `COMMIT_SHA=abc1234`, `CORS_ORIGIN` and `MONGODB_URI` removed (the repository uses the in-memory store). Rate limiting is disabled in test mode.

| # | Test | Check | Result |
| --- | --- | --- | --- |
| 1 | `GET /health` | 200; `roll_no` = `TESTROLL001`; `problem` = 2 (number); `commit` = `abc1234`; `roll_no`/`problem`/`commit` keys exist | PASS |
| 2 | `GET /api/rates` | Official rate card values and system parameters returned | PASS |
| 3 | `GET /api/templates` | Two templates, each with 24 values | PASS |
| 4 | `GET /api/advisor/rules` | Both advisors' rules, cost rating rules, scaling rules, assumptions returned | PASS |
| 5 | `POST /api/estimate` | 200; hand-checked totals for all five options; compute + storage + transfer = total for each | PASS |
| 6 | `POST /api/estimate` with template + requirements | Template curve used; `needsOsControl` / `dataOnCampus` change `suitable` and `cheapestSuitable` | PASS |
| 7 | `POST /api/estimate` zero values | 200; no negative numbers anywhere | PASS |
| 8 | `POST /api/estimate` invalid inputs | 400 `ValidationError` with `details[]` (missing traffic, 23-value curve, negative storage, unknown template, wrong types) | PASS |
| 9 | `POST /api/advisor/service-model` | PaaS, IaaS and SaaS each win for the matching profile | PASS |
| 10 | `POST /api/advisor/service-model` invalid | 400 with field details for missing/invalid enums | PASS |
| 11 | `POST /api/advisor/deployment-model` | Private, Hybrid, Public and Community each win for the matching profile | PASS |
| 12 | `POST /api/scaling/simulate` | 200; deterministic summary values; 24 timeline entries; `simulated: true` | PASS |
| 13 | `POST /api/scaling/simulate` template | Instances stay within `[min, max]`; response includes template workload | PASS |
| 14 | `POST /api/scaling/simulate` invalid | 400 for `minInstances < 1`, `max > 1000`, initial outside limits, non-integer, bad type, bad steps/cooldown, short curve | PASS |
| 15 | `POST /api/workload/parse` | Fills fields from plain English; empty text -> 400 | PASS |
| 16 | Reports empty + create | List starts empty; `POST /api/reports` returns 201 with `id` (24 hex) and `sharePath`; server ignores a client-sent fake `estimate` and recomputes it | PASS |
| 17 | `GET /api/reports` filters | `limit` and `search` work; invalid `limit` -> 400 | PASS |
| 18 | `GET /api/reports/:id` | Returns the full scenario; unknown or malformed ID -> 404 `NotFound` | PASS |
| 19 | Export endpoints | CSV starts with UTF-8 BOM and contains scenario data; PDF starts with `%PDF-` and is larger than 2000 bytes; `format=xml` -> 400 | PASS |
| 20 | `POST /api/reports` invalid | 400 for missing name, long name, missing workload, bad workload | PASS |
| 21 | `DELETE /api/reports/:id` | 200 `{ success: true, deleted: true }`; second GET -> 404 | PASS |
| 22 | Unknown route | JSON 404 with `error: 'NotFound'` | PASS |
| 23 | CORS | Configured origin gets `Access-Control-Allow-Origin`; other origins get 403 | PASS |

## 4. Database tests (`db.test.js`) — 2 passed

These tests start a real MongoDB server in memory (`mongodb-memory-server`) and connect through the same `connectDatabase(uri)` and repository code used in production.

| # | Test | Check | Result |
| --- | --- | --- | --- |
| 1 | Persistence | Create a scenario through the repository; `/health` reports `mongodb-connected`; a fresh read returns the same scenario with its estimate and simulation (`totalSimulatedCost` 96 for flat 70 rps starting at 1 instance) | PASS |
| 2 | Schema validation | Documents with a 23-value curve, negative users or missing name are rejected by Mongoose | PASS |

## 5. Frontend checks performed

Checked in a headless browser against the local servers (Vite dev server on port 3005, Express API on port 5000 with the in-memory store). These are exploratory checks, not part of `npm test`.

| Check | Observed | Result |
| --- | --- | --- |
| Dashboard loads | API pill shows "API online · `<commit>`"; quick estimate for College ERP (800 users) shows On-demand IaaS, ₹9,210/month, ₹307/day, 6 × Small at peak 410 req/s | PASS |
| Cost Calculator default | Five options, cost breakdown table, IaaS size table, mixed plan (₹8,058, saving ₹1,152 / 12.51%) and break-even card render; no alerts | PASS |
| Cost Calculator save | "Save scenario" returns a share URL `/scenario/9bdec8492f998293d9cecd8d` (24 hex) and PDF/CSV links | PASS |
| Plain-English parser | Food delivery sentence filled 2,500 users, 250 GB, 150 GB, OS control on, campus-only on; "Requirements applied" shown; cheapest suitable became On-premise | PASS |
| Manual recalculate with storage 45 GB | "Recalculate now" sends the request and updates the result (no native-validation block) | PASS |
| Simulator default run | College ERP, Small, 1 → 12 instances: cost ₹268 vs fixed ₹576, saved ₹308 (53.5%), waste 49.3%, 5 breach hours, 5 scale-out and 5 scale-in events; matches the engine | PASS |
| Simulator manual run | Switch to Food delivery: Users field becomes 2,500 and the curve changes; "Run simulation" sends `template: "food-delivery"` and shows cost ₹252, saved ₹516, waste 61.5%, 8 breach hours (8 out, 6 in); matches the engine | PASS |
| Simulator custom curve + reset | Editing hour 0 to 45 posted `template: "custom"`; "Reset simulation" cleared the result and restored the default curve | PASS |
| Reports page | Lists both saved scenarios (1 with simulation, 1 cost-only), search box, export-all link | PASS |
| Share page `/scenario/:id` | Loads saved scenario: share URL, workload facts, cost comparison, simulation charts, event log | PASS |
| Compare page | Auto-picks the two saved scenarios, puts `?a=…&b=…` in the URL, shows verdict ("…cheaper on the cheapest suitable option: ₹8,880 against ₹9,210 per month, a saving of ₹330 (3.6%)"), workload, cost and simulation tables | PASS |
| How we decide | Loads rules from the API: 28 service rules, 16 deployment rules, 11 cost rating rules; 44 table rows visible | PASS |
| Cloud Concepts, Settings, 404 | Pages render; API health details shown in Settings; unknown path shows the 404 page | PASS |
| Bad scenario ID | `/scenario/000000000000000000000000` shows "This scenario could not be opened — Scenario not found." with retry | PASS |
| Advisors | "Get recommendation" / deployment submit return results; no alerts | PASS |
| Exports through the API from the browser | PDF 200 `application/pdf` (39,549 bytes), CSV 200 starting with BOM + "Section,Field,Value" | PASS |
| Console errors | No uncaught page errors during any of the flows above | PASS |

Three real UI bugs were found and fixed during these checks: (1) the traffic-curve inputs used `step="10"`, so native HTML validation silently blocked the simulator's "Run simulation" and the calculator's "Recalculate now" for curves with values like 45. Fixed by changing the editor inputs to `step="any"` and adding `noValidate` to both forms (the app's own validation and the server validation remain). (2) The breach list read `entry.breachCause` while breach entries use `cause`, so "max cap" breaches were labelled "Scale-up delay". (3) The "Cost distribution" card in `CostResults.jsx` defaulted to the summary object (which has no compute/storage fields), so it showed ₹0 instead of the donut until the user picked an option from the dropdown; the default is now taken from the full `options` array. All three were re-checked after the fix. The simulator's manual-run flow is covered by the "Simulator manual run" row above; the distribution donut now shows Compute ₹8,760, Storage ₹200 and Transfer ₹250 for the default College ERP estimate.

## 6. Not verified / known limitations

| Item | Status | Note |
| --- | --- | --- |
| Live deployment on Vercel + Render + MongoDB Atlas | **Not done** | No deployment credentials were available while building. Config files (`vercel.json`, `render.yaml`, `.env.example`) are ready; follow README section 6. It must be tested after the student deploys |
| `/health` showing the real roll number | Pending | Returns `ROLL_NO_NOT_SET` until `ROLL_NO` is set on Render (or in `server/.env`) |
| PDF report visual layout | Not inspected visually | PDF generation is exercised by tests (header, fonts, tables, footers) and through the API, but the rendered pages were not reviewed image by image. Open one exported PDF before the viva |
| Rate limiter under load | Not load-tested | Limit is configured (600 requests / 15 min / IP) and bypassed only in tests |
| Mobile / tablet layout on physical devices | Not tested | Responsive Tailwind layouts and a mobile sidebar drawer are implemented; only desktop-width headless browser was used |
| Accessibility audit | Not performed | Semantic headings, labels, `aria-label`s on icon controls and a visible focus ring are present |
| Cross-browser testing | Limited | Checked in Chromium (headless). Safari/Firefox were not tested |
| Real auto-scaling behaviour | Simulated by design | The simulator is a deterministic model of the official rules, not a load test on real VMs |

## 7. Re-running the tests

```bash
cd server
npm install          # first time only
npm test             # 20 engine + 23 API + 2 database tests = 45

# single files if needed
node --test tests/engines.test.js
node --test tests/api.test.js
node --test tests/db.test.js

cd ../client
npm run build        # production build check
```

The database test downloads a MongoDB binary on its first run (cached afterwards), so the first `npm test` can take a little longer.
