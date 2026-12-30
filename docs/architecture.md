# CloudWise Architecture

CloudWise is a stateless three-tier web application. The React single-page app talks only to the Express REST API. The API owns every calculation and is the only component that talks to MongoDB.

![CloudWise architecture diagram](architecture-diagram.png)

## 1. Layers at a glance

| Layer | Technology | Cloud service (free tier) | Responsibility |
| --- | --- | --- | --- |
| Presentation | React 18, Vite 5, Tailwind CSS, React Router, Recharts, Lucide, Axios | Vercel (static site, Hobby plan) | Forms, charts, tables, loading / empty / error states, retry notice when the free API wakes |
| API | Node.js, Express 4, helmet, cors, express-rate-limit | Render (free Web Service, Node runtime) | Routing, validation, CORS, rate limiting, JSON responses, PDF/CSV streaming |
| Business logic | Pure JavaScript modules in `server/services/` | Runs inside the Render service | Advisors, cost engine, scaling engine, plain-English parser, CSV/PDF builders |
| Data | MongoDB with Mongoose 8 | MongoDB Atlas (free M0 cluster) | One `scenarios` collection: workload + recomputed estimate + optional simulation |
| Source | Git | GitHub (public repository) | Code, docs, tests |

The ABES Cloud rate card is a **fictional** provider from the problem statement. Its prices are data in `server/config/cloudwise.config.js`; they are never billed.

## 2. Folder structure

```
cloudwise/
├── client/                       React + Vite frontend (deployed on Vercel)
│   ├── src/
│   │   ├── components/           CostResults, SimulationResults, TrafficCurveEditor, ChartTooltip, ui/*
│   │   ├── pages/                Dashboard, ServiceAdvisor, DeploymentAdvisor, HowWeDecide, CostCalculator,
│   │   │                         Simulator, Reports, ScenarioDetail, Compare, Concepts, Settings, NotFound
│   │   ├── layouts/              DashboardLayout (sidebar, top bar, health pill, wake banner)
│   │   ├── services/api.js       Axios client + every API call + retry-on-wake interceptor
│   │   ├── hooks/                useBackendHealth (polls GET /health every 60 s)
│   │   ├── context/              ToastContext (success / error / info notifications)
│   │   └── utils/                format, constants, settings (localStorage), exportCsv
│   ├── vercel.json               SPA rewrite: every path -> index.html
│   └── .env.example              VITE_API_URL
├── server/                       Express REST API (deployed on Render)
│   ├── config/
│   │   ├── cloudwise.config.js   Official parameters + ABES Cloud rate card (single source of truth)
│   │   ├── trafficTemplates.js   College ERP and Food delivery 24-hour curves + suggested workload
│   │   ├── db.js                 Mongoose connection + status (mongodb-connected | memory-fallback)
│   │   └── commit.js             Commit hash for /health (env -> Render/Vercel vars -> git HEAD)
│   ├── routes/                   index, advisor.routes, cost.routes, scaling.routes, reports.routes
│   ├── controllers/              meta, advisor, cost, scaling, parser, report
│   ├── services/                 serviceModelAdvisor, deploymentModelAdvisor, costEngine, scalingEngine,
│   │                             workloadParser, validation, csvService, pdfService
│   ├── middleware/               errorHandler (ApiError + central handler), asyncHandler
│   ├── models/                   Scenario.model.js (Mongoose schema), scenarioRepository.js (Mongo or memory)
│   ├── assets/fonts/             Noto Sans Regular/Bold (SIL OFL) embedded in PDF reports, has the ₹ glyph
│   ├── tests/                    engines.test.js, api.test.js, db.test.js (node:test + supertest + mongodb-memory-server)
│   └── server.js                 Starts the HTTP server (app.js holds the Express app)
├── docs/                         architecture, API, test report, viva Q&A, demo script, checklist, diagram, screenshots
├── render.yaml                   Render Blueprint (rootDir server, health check /health)
├── .gitignore
└── README.md
```

## 3. Request flow

Example: the user saves a scenario from the Cost Calculator.

1. The browser sends `POST /api/reports` with `{ name, notes, workload }` to the Express API (through Vercel's `VITE_API_URL` in production, or the Vite dev proxy locally).
2. Express runs middleware in order: helmet headers -> CORS allowlist -> JSON body parser (100 kB limit) -> rate limiter on `/api` (600 requests / 15 min / IP) -> route.
3. The controller calls `validateScenarioInput` (`server/services/validation.js`). Bad input throws `ApiError(400)` and the central error handler turns it into `{ success: false, error: 'ValidationError', message, details }`.
4. The controller calls `estimateCost(workload)` and, when `simulationInput` is present, `simulateScaling(simulationInput)`. Any estimate sent by the client is ignored; the server is the source of truth.
5. `scenarioRepository.createScenario` stores one document in the `scenarios` collection (MongoDB when `MONGODB_URI` is reachable, otherwise the in-memory fallback store).
6. The API responds `201` with `{ id, sharePath: '/scenario/<id>', scenario }`. The frontend shows the shareable URL and links to the PDF/CSV export.

`GET /api/reports/:id` (the share page `/scenario/:id`) reads the stored document. `GET /api/reports/:id/export?format=pdf` streams a PDFKit report, `format=csv` returns CSV with a UTF-8 BOM so Excel shows ₹ correctly.

### Advisor and engine calls

```
POST /api/advisor/service-model   -> validateServiceAdvisorInput  -> recommendServiceModel (28 weighted rules)
POST /api/advisor/deployment-model-> validateDeploymentAdvisorInput-> recommendDeploymentModel (16 weighted rules)
POST /api/estimate                -> validateEstimateInput         -> estimateCost (cost engine)
POST /api/scaling/simulate        -> validateSimulationInput       -> simulateScaling (24-hour loop)
POST /api/workload/parse          -> validateParserInput           -> parseWorkload (rule-based text parser)
```

Every engine is a pure, deterministic function: no random numbers, no clock input, no database access. Identical inputs always return identical outputs, which makes them fast, testable and easy to explain in a viva.

## 4. Business logic modules

| Module | What it does |
| --- | --- |
| `costEngine.js` | `instancesNeeded(rps, capacity, target, min)` = `max(min, ceil(rps / (capacity × target)))`. Builds five options: on-demand IaaS (cheapest of Small/Medium/Large), reserved IaaS (peak instances × 720 h × rate × 0.6), PaaS (₹6/h, 150 req/s), SaaS (users × ₹150), on-premise (`ceil(peak / 280)` servers × (₹2,40,000/36 + ₹3,000)). Adds storage (₹2/GB-month) and transfer (₹5/GB) to the four ABES Cloud options. Returns suitability per option, `cheapestSuitable`, `cheapestOverall`, the mixed-plan bonus and the break-even bonus. |
| `scalingEngine.js` | 24-hour loop with official rules: target 70%, scale-up delay 1 h, minimum 1 instance, PaaS one instance at a time. Scale-in stops idle instances in the same hour; scale-out serves from the next hour. Applies optional step limits and cooldown. Records timeline, events, SLA breach hours, summary metrics and plain-language findings. |
| `serviceModelAdvisor.js` | Weighted scoring of IaaS / PaaS / SaaS from eight answers. Returns scores, ranking, reasons, applied rules, full model details and a three-column comparison. Tie-break: PaaS → IaaS → SaaS. |
| `deploymentModelAdvisor.js` | Weighted scoring of Public / Private / Hybrid / Community from seven answers plus the optional "data must stay on campus" and OS-control flags. Tie-break: Hybrid → Public → Private → Community. |
| `validation.js` | One place for every input check: types, ranges, enums, aliases, required fields, limits from `cloudwise.config.js`. |
| `workloadParser.js` | Rule-based parser for plain-English sentences (users, storage, data out, template, OS control, campus-only). No AI key, no external service. |
| `csvService.js`, `pdfService.js` | Export builders. PDF uses PDFKit with the bundled Noto Sans fonts (regular, bold), tables with page breaks and a footer with scenario ID and page number. |

Exact rules are listed at runtime in `GET /api/advisor/rules` and rendered on the **How we decide** page, so documentation cannot drift from the code.

## 5. Data model

One MongoDB collection, `scenarios` (Mongoose schema in `server/models/Scenario.model.js`):

| Field | Type | Notes |
| --- | --- | --- |
| `name` | String, required, 1–80 chars | Scenario label |
| `notes` | String, ≤ 500 chars | Optional notes |
| `workload.users` | Number, 0 – 10,000,000 | Used by SaaS price |
| `workload.traffic` | [Number], exactly 24 values, each ≥ 0 | Source of truth for every calculation |
| `workload.template` | String | `college-erp`, `food-delivery` or `custom` |
| `workload.storageGB`, `workload.dataOutGB` | Number ≥ 0 | Storage and transfer |
| `workload.needsOsControl`, `workload.dataOnCampus` | Boolean | Suitability rules |
| `estimate` | Mixed (object) | Full recomputed estimate returned by `estimateCost` |
| `simulation` | Mixed (object) or null | Full 24-hour run returned by `simulateScaling` |
| `simulationInput` | Mixed (object) or null | Instance type, limits and policy, so the run can be reproduced |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps; index on `createdAt` descending for newest-first listing |

Why one collection instead of separate "calculations", "simulations", "reports" collections? A saved scenario is one consistent unit (workload + cost + optional simulation). Keeping it in one document makes retrieval, comparison, PDF export and deletion atomic and simple. The embedded `estimate` and `simulation` are always recomputed on the server at save time, so a client cannot inject fake results.

### Persistence modes

| Mode | When | Behaviour | `GET /health` -> `database` |
| --- | --- | --- | --- |
| MongoDB Atlas | `MONGODB_URI` set and reachable | Documents stored in Atlas, survive restarts | `mongodb-connected` |
| In-memory fallback | `MONGODB_URI` blank or MongoDB unreachable at start | Same repository API, data lost on restart | `memory-fallback` |

The fallback keeps local demos and automated tests working without credentials. It is never hidden: `/health` reports it, the Settings page shows it and the server log warns about it. IDs are 24-character hex strings in both modes, so URLs look identical.

## 6. Security

- **Secrets only in environment variables** (`MONGODB_URI`, `CORS_ORIGIN`, `ROLL_NO`, `COMMIT_SHA`); `.env` is git-ignored and `.env.example` holds names only.
- **No database access from the browser.** React calls only the Express API. MongoDB credentials never leave Render.
- **CORS allowlist**: `CORS_ORIGIN` is a comma-separated list of allowed frontend origins. Requests without an `Origin` header (curl, health checks) are allowed. A blank value allows all origins for local development.
- **helmet** sets safe HTTP headers; `x-powered-by` is disabled.
- **Rate limiting**: 600 requests per 15 minutes per IP on `/api` (disabled when `NODE_ENV=test`).
- **Body size limit** 100 kB, JSON only.
- **Server-side validation** for every endpoint, with consistent error JSON and no stack traces.
- **Trust proxy** is enabled only in production so rate limiting sees the real client IP behind Render's proxy.
- **PDF/CSV exports** are built from the stored scenario only; no user-supplied HTML or file paths are rendered.

## 7. Free-tier behaviour and retry handling

- **Vercel Hobby** serves the static bundle from its CDN. No server code runs there.
- **Render free Web Service** sleeps after 15 minutes without traffic and needs up to about a minute to wake. The frontend shows the limitation instead of hiding it:
  - the top bar polls `GET /health` every 60 s and shows "Checking API" / "API online · `<commit>`" / "API offline · retry";
  - the Axios client retries a failed request once after 2.5 s when the failure looks like a sleeping service (network error, timeout, 502, 503, 504) and emits `cloudwise:backend-waking` / `cloudwise:backend-awake` events;
  - while waking, a cyan banner explains: "The free backend sleeps after 15 minutes idle. It can take up to a minute to wake — your request will continue automatically."
- **MongoDB Atlas M0** gives 512 MB, plenty for JSON scenario documents; the list endpoint is limited to 100 newest items per request.
- **No card, no paid plan, no external AI API.** The plain-English helper is a local rule-based parser.

## 8. Deployment topology

```
User's browser
   │  HTTPS
   ▼
Vercel (static React bundle)            https://<your-app>.vercel.app
   │  HTTPS + JSON (VITE_API_URL)
   ▼
Render free Web Service (Express API)   https://<your-api>.onrender.com
   │  GET /health  ->  { roll_no, problem: 2, commit }
   │  MongoDB driver (TLS) with MONGODB_URI
   ▼
MongoDB Atlas M0 (scenarios collection)
```

- `client/vercel.json` rewrites every path to `/index.html`, so `/scenario/<id>` works on refresh and when shared.
- `render.yaml` defines the free Node service with `rootDir: server`, `npm ci`, `npm start`, health check `/health`.
- Render sets `RENDER_GIT_COMMIT`; `/health` reads `COMMIT_SHA`, then `RENDER_GIT_COMMIT`, then `VERCEL_GIT_COMMIT_SHA`, then local `git rev-parse --short HEAD`, then `unknown`.

## 9. Design decisions and trade-offs

| Decision | Reason |
| --- | --- |
| Official rate card in one frozen config file | The PDF fixes the same values for every student; one file feeds all engines, API responses and tests |
| Calculations on the backend, not the browser | The problem statement asks for reusable backend functions; frontend and hidden tests share one implementation |
| Deterministic simulation, no randomness | Reproducible results for evaluators, tests and viva |
| Weighted rule-list advisors instead of if/else trees | Transparent, easy to extend, and every rule can be shown on "How we decide" |
| PDFKit instead of a headless browser for PDF export | Works on Render's free 512 MB instance without Chromium; fast and small |
| Local rule-based parser instead of an AI API | Zero cost, no API key, deterministic and works offline |
| In-memory fallback repository | Local demo and tests work without Atlas credentials; limitation is reported, not hidden |
| Single `scenarios` collection | One saved scenario = one document = one atomic save, fetch, export or delete |
| No login | The problem statement does not require authentication; an evaluator opens the dashboard and every feature immediately. Destructive actions (delete) ask for confirmation and are limited by the API rate limiter |
