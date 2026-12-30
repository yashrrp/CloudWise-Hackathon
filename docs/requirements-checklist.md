# CloudWise Requirement Checklist

Source of truth: official "Cloud Hackathon 2026 — Problem 2 CloudWise" PDF (3 pages) and the student's project brief.

Status legend: **Done** = implemented and checked locally; **Pending input** = needs your roll number / name / deployment; **You do** = must be done by you (deploy, record video, fill links).

## 0. Official inputs and "no invention" rules

| Item | Status | Where |
| --- | --- | --- |
| PDF read in full (3 pages) | Done | Parameters extracted below |
| Roll-number variant | **Not applicable** | The official PDF fixes the same values for every student ("Every student builds with these same values"). The `[ENTER LAST TWO DIGITS]` placeholder in the brief is not used by any formula |
| Official system parameters: target utilisation 70%, min instances 1, scale-up delay 1 h, `ceil(rps/(capacity×0.70))`, floor 1, 30-day month, 720 h | Done | `server/config/cloudwise.config.js` (`SYSTEM_PARAMETERS`), verified by test 1 |
| Official ABES Cloud rate card (IaaS Small/Medium/Large ₹4/8/16 per h at 100/200/400 req/s; reserved 40% off, 720 h billed; PaaS ₹6/h, 150 req/s, one at a time; SaaS ₹150/user/month unlimited; storage ₹2/GB-month; transfer ₹5/GB; on-premise ₹2,40,000 over 36 months + ₹3,000/month upkeep, 400 req/s) | Done | `server/config/cloudwise.config.js` (`RATE_CARD`), test 1, `GET /api/rates` |
| Official templates "college ERP" and "food delivery" with 24 values | Done | `server/config/trafficTemplates.js`, test on `/api/templates` |
| No invented prices, requirements or variant values | Done | Every price comes from the config file and is tested against hand calculations |
| Your full roll number and name | **Pending input** | Needed for `ROLL_NO` on Render (`/health`) and README/demo placeholders `[YOUR NAME]`, `[YOUR ROLL NUMBER]` |

## 1. Mandatory features from the PDF

| # | Requirement | Status | Implemented in | Verified by |
| --- | --- | --- | --- | --- |
| 1 | Workload form: users, 24-value traffic curve or templates, storage GB, data out GB, OS-level control, data must stay on campus | Done | `client/src/pages/CostCalculator.jsx`, `TrafficCurveEditor.jsx`, `POST /api/estimate` (`server/services/validation.js`, `costEngine.js`) | API tests (estimate, template, requirements, zero values, invalid); browser check |
| 2 | Recommendation engine for service model and deployment model, rules listed on a "How we decide" page | Done | `serviceModelAdvisor.js` (28 rules), `deploymentModelAdvisor.js` (16 rules), `GET /api/advisor/rules`, `client/src/pages/HowWeDecide.jsx` | Engine tests 18–19; API tests 4, 9–11; browser check (44 rule rows) |
| 3 | Monthly comparison of on-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise for a 30-day month, compute / storage / transfer separate | Done | `costEngine.js`, `CostResults.jsx` (summary cards, stacked bar, donut, breakdown table, IaaS size table) | Engine tests 3–7; API tests 5–8; browser check |
| 4 | Elasticity simulator: chart against fixed peak provisioning, over-provisioning waste %, money saved, every SLA breach hour from scale-up delay | Done | `scalingEngine.js`, `client/src/pages/Simulator.jsx`, `SimulationResults.jsx` | Engine tests 9–17; API tests 12–14; browser check |
| 5 | Saved scenarios in a cloud DB with shareable URL `/scenario/{id}` | Done (Atlas mode needs your `MONGODB_URI`) | `Scenario.model.js`, `scenarioRepository.js`, `POST /api/reports`, `client/src/pages/ScenarioDetail.jsx`, `vercel.json` SPA rewrite | API tests 16–21; DB tests 1–2 (real MongoDB via mongodb-memory-server) |
| 6 | Side-by-side comparison of any two saved scenarios | Done | `client/src/pages/Compare.jsx` (`/compare?a=…&b=…`) | Browser check with two saved scenarios |
| 7 | REST API `POST /api/estimate` | Done | `server/routes/index.js`, `costController.js` (alias `POST /api/cost/calculate`) | API tests 5–8 |
| 8 | `/health` returns `{ "roll_no", "problem": 2, "commit" }` | Done; `roll_no` pending your value | `metaController.health`, `config/commit.js` | API test 1; local output shows `ROLL_NO_NOT_SET` until `ROLL_NO` is set |

## 2. Bonus features from the PDF

| Bonus | Status | Where |
| --- | --- | --- |
| Break-even chart (month when on-premise becomes cheaper) | Done | `costEngine.js` (`bonus.breakEven`), break-even card + line chart in `CostResults.jsx`; test: flat 500 req/s -> month 62 |
| Mixed plan (reserved base + on-demand peaks, cheapest mix found automatically) | Done | `findMixedPlan` in `costEngine.js` (tries every reserved count 0…peak for every VM size), mixed plan card; test: flat 70 -> 2178 |
| Export scenario report as PDF | Done | `server/services/pdfService.js` (PDFKit + Noto Sans), `GET /api/reports/:id/export?format=pdf`, buttons on Calculator, Simulator, Scenario, Reports | API test 19 (header + size); visually not inspected |
| Optional AI plain-English form fill | Done as a **rule-based** helper (no AI key, no paid API), clearly labelled | `server/services/workloadParser.js`, `POST /api/workload/parse`, parser box in `CostCalculator.jsx` | Engine test 20, API test 15, browser check |
| CSV export (brief asks "PDF or CSV if feasible") | Done | `csvService.js`, `?format=csv`, export-all endpoint | API test 19, browser check |

## 3. Frontend pages and UX (brief sections 4–9)

| Requirement | Status | Where |
| --- | --- | --- |
| Pages: Dashboard, Cloud Advisor, Cost Calculator, Deployment Model Advisor, Auto-Scaling Simulator, Reports and History, About Cloud Computing, Settings (+ How we decide, Compare Scenarios, Scenario, 404) | Done | `client/src/pages/`, routes in `App.jsx` |
| Professional dark dashboard: navy/black background, blue/cyan/violet accents, sidebar, top bar, cards, charts, responsive, lightweight animation | Done | `DashboardLayout.jsx`, `index.css`, `tailwind.config.js` |
| Loading, empty, error states and success notifications | Done | Skeleton loaders, `EmptyState`, `ErrorAlert`, `ToastContext` across pages |
| Service advisor outputs: recommendation, why, advantages, disadvantages, management responsibilities, scalability, cost considerations, real-world examples, comparison table, who manages what, control, flexibility, maintenance | Done | `ServiceAdvisor.jsx` + `serviceModelAdvisor.js` (`details`, `comparison`) |
| Deployment advisor outputs: recommended model, reason, benefits, limitations, cost implications, use cases, comparison of all four | Done | `DeploymentAdvisor.jsx` + `deploymentModelAdvisor.js` |
| Calculator: official rate card, accurate formulas, individual costs, total, daily cost, cost per resource, breakdown, comparison, cheapest suitable without ignoring requirements, instant recalculation, charts, currency formatting | Done | `CostCalculator.jsx`, `CostResults.jsx`; `formatINR` uses `en-IN` INR |
| Simulator: initial / min / max instances, CPU utilisation threshold, scaling policies, start, reset, 24-hour workload, scale-out, scale-in, instance counts, CPU, resource use, cost changes | Done with one official deviation: the **CPU target of 70% is locked** because the PDF fixes it for everyone (not configurable) | `Simulator.jsx`, `SimulationResults.jsx`, `scalingEngine.js` |
| Simulator visualisations: CPU utilisation, running instances, workload variation, hourly cost + timeline, event log, scale-out and scale-in events, current resource status, total simulated cost | Done | 6 stat cards, 4 charts, timeline table, event log, breach list in `SimulationResults.jsx` |
| Deterministic simulation | Done | No randomness or clock input; engine test 17 |
| Reports: save, view, delete, export PDF/CSV, view previous calculations and simulations, resource utilisation reports | Done | `Reports.jsx`, `ScenarioDetail.jsx`, server PDF/CSV exports; resource utilisation = CPU utilisation + waste % in the stored simulation |
| Service-model comparison and deployment-model comparison in reporting | Done | Advisor comparison tables; saved scenario stores cost + simulation; Compare page compares the cost and simulation sides of two scenarios |

## 4. Backend, API, database and security (brief sections 10–13)

| Requirement | Status | Where |
| --- | --- | --- |
| Endpoints `GET /health`, `GET /api/rates`, `POST /api/advisor/service-model`, `POST /api/advisor/deployment-model`, `POST /api/cost/calculate`, `POST /api/scaling/simulate`, `GET /api/reports`, `POST /api/reports`, `GET /api/reports/:id`, `DELETE /api/reports/:id` | Done (+ `POST /api/estimate`, `GET /api/templates`, `GET /api/advisor/rules`, `POST /api/workload/parse`, export routes, `/api/health`) | `server/routes/`, documented in `docs/api-documentation.md` |
| Proper status codes, validation, central error handling, consistent JSON | Done | `middleware/errorHandler.js`, `services/validation.js`; API tests 8, 10, 14, 20, 22 |
| CORS, env vars, DB connection handling, no hardcoded secrets, no exposed credentials | Done | `server/app.js`, `server/config/db.js`, `.env.example`; API test 23 |
| Frontend only talks to Express | Done | `client/src/services/api.js` is the only network layer; no DB driver in `client/` |
| Database design with schema validation; auth only if required | Done: one `scenarios` collection with Mongoose validation; **no login** because the PDF does not require it (evaluator demo mode) | `models/Scenario.model.js`, `models/scenarioRepository.js`; DB tests 1–2 |
| Cloud concepts page connecting each concept to a real feature | Done | `client/src/pages/Concepts.jsx` (five characteristics, virtualization, pooling, economics, service models, deployment models, elasticity, security, free-tier limits) |
| Security and code quality: env vars, server validation, safe errors, CORS, rate limiting, reusable components, clean structure, no TODOs/dummy code, simulated data labelled | Done | helmet, CORS allowlist, 600 req/15 min limiter, 100 kB JSON limit, shared UI components, "Simulated" badges/labels |

## 5. Testing (brief section 14)

| Requirement | Status | Where |
| --- | --- | --- |
| Health, both advisors, cost calculations, invalid inputs, zero values, boundary values | Done | `server/tests/api.test.js`, `engines.test.js` |
| Min/max scaling limits, scale-out, scale-in, 24-hour simulation | Done | Engine tests 9–17 |
| DB persistence, report retrieval and deletion | Done | `db.test.js`, API tests 16–21 |
| No negative costs, invalid instance counts, scaling beyond limits, inconsistent API responses | Done | Engine test 5, 12, 13; API tests 7, 13–14 |
| Test report document | Done | `docs/test-report.md` (45 passed, 0 failed; limitations listed) |

## 6. Deployment and GitHub (brief sections 15–17)

| Requirement | Status | Where / what you must do |
| --- | --- | --- |
| Frontend on Vercel (free), using deployed backend URL | **You do** | `client/vercel.json`, `client/.env.example` (`VITE_API_URL`); steps in README section 6 |
| Backend on Render (free), MongoDB via env vars, production CORS | **You do** | `render.yaml`, `server/.env.example`; set `MONGODB_URI`, `CORS_ORIGIN`, `ROLL_NO` on Render |
| Health endpoint works on the deployed API | **You do (verify after deploy)** | Open `https://<your-api>.onrender.com/health` |
| Verify all features on the deployed website | **You do (after deploy)** | Use the Post-deploy checklist in README section 6 |
| Public GitHub repo, no `.env` committed | **You do** | `.gitignore` excludes `.env`, `node_modules`, `dist`; only `.env.example` files are tracked |
| Deployment instructions in README | Done | README section 6 |
| Free-tier limits respected, sleeping backend handled with retry/loading without hiding it | Done in code; live check **You do** | `api.js` interceptor, `useBackendHealth`, wake banner |
| Do not claim deployment success before testing | Followed | This checklist and the final report say clearly that live deployment was not performed here |

## 7. Submission deliverables (brief sections 16–21)

| Item | Status | File |
| --- | --- | --- |
| Professional repo structure | Done | `client/`, `server/`, `docs/`, `.gitignore`, `README.md`, `render.yaml` |
| README with all requested sections and PDF template order | Done (placeholders for name, roll number, live links and video need your values) | `README.md` |
| Architecture diagram (PNG or PDF) | Done | `docs/architecture-diagram.png` (embedded in README and `docs/architecture.md`) |
| Architecture document | Done | `docs/architecture.md` |
| API documentation | Done | `docs/api-documentation.md` |
| Test report | Done | `docs/test-report.md` |
| Demo video script (2–3 min) | Done; recording **You do** | `docs/demo-script.md` |
| 30+ viva questions with answers | Done (38) | `docs/viva-questions.md` |
| Requirement checklist | Done | this file |
| Screenshots | Done locally (headless browser screenshots of the local run); re-take optional after deploy | `docs/screenshots/` |
| Live deployment URL, `/health` URL, GitHub URL, demo video link in README | **You do** | Replace the placeholders in README section 7 |

## 8. Marks mapping (expected)

| Rubric item | Marks | Where CloudWise earns them |
| --- | --- | --- |
| Live deployment | 15 | Vercel + Render + Atlas configs and instructions ready. **Marks depend on you deploying and checking the live URLs** |
| Cloud architecture and concepts | 20 | Three-tier stateless design, four transparent engines, Cloud Concepts page tied to real features, How we decide page |
| Functionality and hidden tests | 20 | 45 automated tests, official rate card values, `/health` format, `POST /api/estimate`, deterministic engines, flexible input aliases |
| Code quality and GitHub | 10 | Clean client/server separation, shared config, validation, error handling, no secrets, no TODOs, README + docs, meaningful commits (commit regularly) |
| Innovation and bonus features | 10 | Mixed plan optimiser, break-even chart, PDF export with ₹ font support, rule-based plain-English form fill, scenario comparison, shareable URLs |
| UI and UX | 5 | Commercial-style dark dashboard, charts, loading/empty/error states, toasts, responsive layout, wake-up notice |
| Documentation and demo video | 10 | README, architecture diagram, API docs, test report, demo script, viva Q&A. **Record the video** |
| Viva | 10 | `docs/viva-questions.md` (38 Q&A) and clear explanations in README |
