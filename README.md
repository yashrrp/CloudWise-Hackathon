# CloudWise — Cloud Service Model & Cost Advisor

**Problem Statement 2 — ABES Cloud Computing CIA Hackathon 2026**  
A full-stack, zero-cost, deployable decision-support platform that recommends IaaS / PaaS / SaaS and a cloud deployment model, compares monthly ABES Cloud costs, and simulates 24-hour auto-scaling.

> **Live demo:** `[ADD YOUR VERCEL URL]`  
> **Health endpoint:** `[ADD YOUR RENDER URL]/health`  
> **Demo video:** `[ADD YOUR 2–3 MINUTE VIDEO LINK]`

Built by **[YOUR FULL NAME]**, Roll Number **[YOUR ROLL NUMBER]** — individual submission.

---

## 1. Project Overview

- **Project name:** CloudWise — Cloud Service Model & Cost Advisor
- **Name:** `[YOUR FULL NAME]`
- **Roll number:** `[YOUR ROLL NUMBER]`
- **Problem chosen:** Problem 2 — CloudWise (ABES Cloud Computing CIA Hackathon 2026)
- **Summary (13 words):** Recommends cloud service/deployment models, compares ABES Cloud costs, and simulates 24-hour auto-scaling.

CloudWise helps an ABES incubation-cell startup answer three questions before spending money on cloud:

1. **Which service model fits?** IaaS, PaaS or SaaS — scored using 28 transparent weighted rules (and derived directly from workload flags in `POST /api/estimate`).
2. **Which deployment model fits?** Public, Private, Hybrid or Community cloud — scored using 16 transparent rules including the "data must stay on campus" requirement.
3. **What will it cost, and how does it behave under load?** The official ABES Cloud rate card is applied by a backend cost engine to compare on-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise for a 30-day month with compute, storage and transfer shown separately. A deterministic 24-hour simulator then shows elasticity: needed vs running instances, CPU utilisation, cost per hour, scale-out and scale-in events, over-provisioning waste avoided, money saved and every SLA breach hour caused by the 1-hour scale-up delay.

Saved scenarios live in MongoDB and have shareable URLs (`/scenario/{id}`), PDF and CSV exports and a side-by-side comparison page.

### Pages

| Page | Route | What it does |
| --- | --- | --- |
| Dashboard | `/` | Live quick estimate, rate card, architecture, recent scenarios, service health |
| Cloud Advisor | `/advisor` | Service-model recommendation with scores, reasons, details and comparison |
| Deployment Advisor | `/deployment` | Deployment-model recommendation with reasons, benefits, limits and comparison |
| How we decide | `/how-we-decide` | Every rule the backend runs, loaded live from `GET /api/advisor/rules` |
| Cost Calculator | `/calculator` | ABES Cloud monthly cost comparison, charts, breakdown, mixed plan, break-even, save and export |
| Scaling Simulator | `/simulator` | 24-hour auto-scaling simulation with four charts, timeline, event log and SLA breach list |
| Reports & History | `/reports` | Saved scenarios: search, open, compare, export PDF/CSV, delete |
| Compare Scenarios | `/compare` | Any two saved scenarios side by side (URL: `/compare?a=<id>&b=<id>`) |
| Saved Scenario | `/scenario/:id` | Shareable scenario page: share URL, estimate and optional simulation, exports, delete |
| Cloud Concepts | `/concepts` | Units 1–3 concepts, each linked to the feature and file that demonstrates it |
| Settings | `/settings` | Browser workspace defaults and live API health details |

### Features

**Mandatory**
- Service-model advisor (IaaS / PaaS / SaaS) with reasons, advantages, disadvantages, responsibilities, scalability, cost notes, examples and a comparison table.
- Deployment-model advisor (Public / Private / Hybrid / Community) with reasons, benefits, limitations, cost implications, use cases and a comparison.
- ABES Cloud Cost Calculator using the official rate card and formulas, with mixed plan and break-even bonuses.
- 24-hour Auto-Scaling Simulator with configurable initial / minimum / maximum instances, optional step limits and cooldown, four charts, timeline, event log and SLA breach list.
- Reports and History stored in MongoDB with shareable URLs, PDF export, CSV export, deletion and side-by-side comparison.
- REST API with validation, central error handling, CORS, rate limiting and `/health`.
- Cloud concepts page connected to real features.

**Bonus**
- Break-even chart: month when on-premise becomes cheaper than the cheapest suitable cloud option.
- Mixed plan optimiser: reserved base plus on-demand peaks; the engine tests every reserved count for every VM size and keeps the cheapest split.
- PDF report export generated on the server with PDFKit and Noto Sans fonts (₹ supported).
- Plain-English workload helper: a deterministic, rule-based parser fills the form (no AI key, no paid API).
- CSV export per scenario and for all scenarios.
- Automatic retry with a visible "Waking API" notice when Render's free service sleeps.

---

## 2. System Parameters (Official)

Taken from page 1 of the official PDF (`Cloud Hackathon 2026 — Problem 2 CloudWise.pdf`). The PDF fixes the same values for every student; **there are no roll-number variants**. The `[ENTER LAST TWO DIGITS]` placeholder in the brief is not used by any formula. All values live in one file, [`server/config/cloudwise.config.js`](server/config/cloudwise.config.js).

| System parameter | Official value |
| --- | --- |
| Target CPU utilisation per instance | 70% |
| Minimum instances per hour | 1 |
| Scale-up delay | 1 hour (new instances serve traffic only from the next hour) |
| Instances needed in an hour | `max(1, ceil(requests per second ÷ (instance capacity × 0.70)))` |
| Scaling of PaaS instances | One instance at a time |
| Monthly comparison window | 30 days = 720 hours |

| ABES Cloud rate card (fictional provider, version `ABES-Cloud-2026`) | Rate | Capacity |
| --- | --- | --- |
| IaaS VM Small (2 vCPU, 4 GB) | ₹4 / hour | 100 req/s |
| IaaS VM Medium (4 vCPU, 8 GB) | ₹8 / hour | 200 req/s |
| IaaS VM Large (8 vCPU, 16 GB) | ₹16 / hour | 400 req/s |
| Reserved IaaS (any size) | 40% off, billed for all 720 hours | Same as on-demand |
| PaaS app instance | ₹6 / hour | 150 req/s (scales one instance at a time) |
| SaaS subscription | ₹150 / user / month | Unlimited |
| Storage | ₹2 / GB-month | — |
| Data transfer out | ₹5 / GB | — |
| On-premise server (= VM Large, 8 vCPU, 16 GB) | ₹2,40,000 one-time over 36 months + ₹3,000 / month power and upkeep | 400 req/s |

**Stated assumptions** (also returned with every estimate and shown on the How we decide page):
- Storage (₹2/GB-month) and data transfer (₹5/GB) are charged on every ABES Cloud option (on-demand IaaS, reserved IaaS, PaaS, SaaS). On-premise uses local disks and the campus LAN, so it has no storage or transfer charge.
- On-demand IaaS headline = the cheapest VM size for the workload; all three sizes are shown in the IaaS size comparison table.
- Reserved IaaS reserves enough instances for the peak hour and is billed 720 hours × hourly rate × 0.6.
- On-premise servers = `ceil(peak req/s ÷ (400 × 0.70))` = `ceil(peak ÷ 280)`; monthly = servers × (₹2,40,000 ÷ 36 + ₹3,000) = ₹9,666.67 per server.
- Every cost in this project is **simulated** from the fictional ABES Cloud rate card.

---

## 3. Technical Architecture

![CloudWise architecture diagram](docs/architecture-diagram.png)

Full document: [`docs/architecture.md`](docs/architecture.md).

| Layer | Technology | Where it runs (free tier) | Service model & why |
| --- | --- | --- | --- |
| **Frontend (UI)** | React 18, Vite 5, Tailwind CSS 3, React Router 6, Recharts 2, Lucide React, Axios | **Vercel** (Hobby — static CDN + SPA rewrite) | **PaaS / SaaS-style managed static hosting** — Vercel builds `client/dist` from Git and serves it globally over HTTPS without us managing any OS, web server or CDN nodes. |
| **Backend (API + Business Logic)** | Node.js, Express 4, helmet, cors, express-rate-limit, PDFKit + Noto Sans, engines (`serviceModelAdvisor`, `deploymentModelAdvisor`, `costEngine`, `scalingEngine`, `workloadParser`) | **Render** (Free Web Service — Node runtime) | **PaaS** — Render provisions and patches the Linux OS and Node.js runtime; we deploy only our stateless Express code and environment variables (`MONGODB_URI`, `CORS_ORIGIN`, `ROLL_NO`). |
| **Database** | MongoDB with Mongoose 8 (one `scenarios` collection) | **MongoDB Atlas** (Free M0 cluster) | **DBaaS (PaaS / SaaS managed database)** — Atlas manages the database engine, TLS, backups and storage hardware; the backend connects over `MONGODB_URI` with no server administration. |
| **Storage** | In-process PDFKit streaming & JSON documents in MongoDB | **Not needed** (no external object storage) | **N/A (ephemeral / in-DB)** — Scenarios are small JSON documents in Atlas M0 and PDF/CSV reports are streamed directly from Render without storing files on server disk. |
| **Source Code** | Git | **GitHub** (public repository) | **SaaS** — Hosted version control and CI triggers for Vercel and Render. |

**Key design points**
- **One source of truth for numbers.** The official parameters and rate card live in `server/config/cloudwise.config.js`. Changing a value there changes every engine, API response and screen.
- **Frontend talks only to Express.** `client/src/services/api.js` is the only network layer; no database driver or database credential exists in `client/`.
- **Stateless API.** Each request carries everything it needs; saved data lives in MongoDB. The API can restart without losing scenarios (when Atlas is connected).
- **Pure, deterministic engines.** The advisors, cost engine and scaling engine take plain objects and return plain objects. No randomness, no clock reads, no database access. They are tested directly and through the API.
- **The server is the source of truth for saved scenarios.** `POST /api/reports` stores the workload and recomputes the estimate and simulation; a client cannot inject fake results.
- **Transparency.** `GET /api/advisor/rules` returns the exact rules the engines run, and the How we decide page displays them.
- **Honest failure modes.** If MongoDB is unreachable the API uses an in-memory store and reports `database: "memory-fallback"` in `/health` and in the Settings page. If Render's free service sleeps, the UI shows "Waking API…" and retries once automatically.

**Folder structure (short)**

```
client/   React app (pages, components, layouts, services, hooks, utils) + vercel.json
server/   Express API (config, routes, controllers, services, middleware, models, tests, pdf fonts)
docs/     architecture, API docs, test report, viva Q&A, demo script, checklist, diagram, screenshots
render.yaml, .gitignore, README.md
```

---

## 4. Proof of Zero Cost

| Service | Plan used | Cost | Limits respected |
| --- | --- | --- | --- |
| Vercel (frontend) | Hobby (free) | ₹0 | Static site, automatic HTTPS, 100 GB/month bandwidth (well above demo traffic) |
| Render (backend API) | Free Web Service | ₹0 | 512 MB RAM, 750 instance-hours per month, sleeps after 15 minutes idle; no background jobs needed |
| MongoDB Atlas (database) | M0 free cluster | ₹0 | 512 MB storage; scenarios are small JSON documents; list endpoint returns newest 100 |
| GitHub (source code) | Public repository | ₹0 | — |
| Fonts for PDF | Noto Sans (SIL Open Font License) bundled in `server/assets/fonts/` | ₹0 | No runtime download |
| PDF generation | PDFKit (open source, npm) | ₹0 | Runs in-process on Render, no headless Chromium |
| Plain-English helper | Rule-based parser in our own code | ₹0 | No AI API key, no paid token usage |
| Domain / SSL | Provider subdomains (`*.vercel.app`, `*.onrender.com`) | ₹0 | HTTPS included |
| **Total** | | **₹0** | No credit or debit card is needed for any of these services |

**Zero-cost confirmation:** No credit or debit card was entered on Vercel, Render, MongoDB Atlas, or GitHub, and no paid plan or pay-as-you-go trial upgrade was started.

How the zero-cost rule is protected in the code:
- Every external dependency in `client/package.json` and `server/package.json` is an open-source npm package; there is no paid SDK and no AI API client.
- No payment keys, no card details and no `.env` files exist in the repository (`.gitignore` blocks `.env*` except `.env.example`).
- Rate limiting (600 requests / 15 min / IP) and the 100 kB body limit keep the free API from being abused.
- The ABES Cloud charges shown in the app are **fictional and simulated**; nothing in the app can create a real bill.

> The real cloud bills can only be confirmed after you deploy. Right after deploying, open the Billing pages of Vercel, Render and Atlas and confirm ₹0 / $0 before submitting.

---

## 5. Scaling to 800 Users

### 5.1 What happens if all 800 ABES students use CloudWise at once?

1. **Frontend (Vercel CDN):** Serves the static React bundle (`dist/index.html` + assets) from edge nodes with minimal latency. All 800 students load the UI cleanly without touching our backend.
2. **What fails first on the free tier:**
   - **Shared-campus IP rate limiting (`429 TooManyRequests`):** `server/app.js` limits `/api` to `600 requests / 15 minutes / IP`. If all 800 students connect from the ABES campus Wi-Fi behind one public NAT IP, requests beyond 600 in 15 minutes are rejected with HTTP `429` before reaching the engines.
   - **Render Free Web Service (1 instance, 512 MB RAM, 0.1 shared vCPU, 15-min idle sleep):** If the service is asleep, the first wave waits 30–60 s for cold start. Once awake, 800 simultaneous `POST /api/estimate`, `POST /api/scaling/simulate`, or CPU-heavy `GET /api/reports/:id/export?format=pdf` (PDFKit layout + font embedding) requests queue on a single Node.js event loop, spiking RAM/CPU and causing slow responses or `502`/`504` timeouts.
   - **MongoDB Atlas M0:** Concurrent `POST /api/reports` saves and `GET /api/reports` queries compete for the M0 shared cluster's IOPS and ~500 connection ceiling; exceeding 512 MB storage blocks new writes.
3. **How elasticity handles 800 concurrent users:**
   - **Stateless horizontal scaling (more instances / serverless):** Because our Express API holds no session state in memory or on disk, putting a load balancer in front of multiple auto-scaled Node instances (or moving pure compute routes like `/api/estimate`, `/api/scaling/simulate`, `/api/advisor/*` to serverless functions) distributes the 800 concurrent requests across parallel workers immediately.
   - **Edge caching & rate-limit tuning:** `GET /api/rates`, `GET /api/templates`, and `GET /api/advisor/rules` are static config and can be cached at the CDN; rate limits can key on per-session/client tokens rather than campus NAT IP.
   - **Database pooling & scaling:** Reusing Mongoose's connection pool (`maxPoolSize`) and moving from M0 to an auto-scaling cluster handles concurrent scenario reads/writes without connection exhaustion.

### 5.2 Workload benchmark: running an 800-user College ERP through CloudWise

Using the built-in College ERP template (**800 users, peak 410 req/s at 15:00, 100 GB storage, 50 GB data out per month, no OS-level control, public cloud allowed**):

### Monthly cost comparison (30-day month) — verified by `server/tests/engines.test.js`

| Option | Compute / month | Storage / month | Transfer / month | **Total / month** | Daily cost |
| --- | --- | --- | --- | --- | --- |
| On-demand IaaS (VM Small, 6 at peak) ✅ cheapest suitable | ₹8,760 | ₹200 | ₹250 | **₹9,210** | ₹307 |
| Reserved IaaS (Small, 6 reserved for peak, 40% off, 720 h billed) | ₹10,368 | ₹200 | ₹250 | ₹10,818 | ₹360.60 |
| PaaS (₹6/h, 150 req/s each) | ₹9,540 | ₹200 | ₹250 | ₹9,990 | ₹333 |
| SaaS (800 users × ₹150) | ₹1,20,000 | ₹200 | ₹250 | ₹1,20,450 | ₹4,015 |
| On-premise (2 servers, no storage/transfer charge) | ₹19,333.33 | ₹0 | ₹0 | ₹19,333.33 | ₹644.44 |

**Bonus results for the same workload**
- **Mixed plan:** 1 reserved VM Small + on-demand for the peaks → compute ₹7,608, total **₹8,058 / month**, saving **₹1,152 (12.51%)** against pure on-demand.
- **Break-even:** on-premise monthly upkeep alone is ₹6,000 for 2 servers; on-premise becomes cheaper than on-demand IaaS only from **month 150**, which is beyond the 36-month term. The chart shows cumulative on-premise cost above the cloud line for the whole 36-month window.

**Why on-demand IaaS wins at 800 users:** the College ERP curve is quiet at night (5–10 req/s) and busy 09:00–17:00. On-demand pays only for the VMs each hour needs (73 VM-hours per day), which beats reserving for the peak all month. SaaS is the most expensive by far because 800 users × ₹150 grows linearly with users. Reserved IaaS wins instead when the load is steady: for a flat 500 req/s workload, reserved IaaS is ₹13,824 against ₹23,040 on-demand, and the mixed plan converges to pure reserved. Break-even for that steady high load comes at **month 62**.

### 24-hour auto-scaling simulation (College ERP, VM Small, start 1, min 1, max 12) — verified by the API and browser checks

| Metric | Value |
| --- | --- |
| Auto-scaled cost for 24 hours | **₹268** (67 VM-hours) |
| Fixed provisioning for the peak (6 instances × 24 h) | ₹576 |
| Money saved by scaling | **₹308 (53.47%)** |
| Over-provisioning waste avoided (fixed plan) | **49.31%** |
| SLA breach hours | **5** (all caused by the 1-hour scale-up delay) |
| Scale-out / scale-in events | 5 / 5 |
| Peak needed instances | 6 (at 15:00, 410 req/s) |

**Reading the result:** fixed provisioning buys 6 VMs for the whole day even though most hours need 1–3. The elastic plan follows the curve and saves more than half the compute bill. The price of elasticity is visible too: when traffic rises faster than one hour's notice, new VMs arrive late, so the hour is flagged as an SLA breach. For Food delivery (peak 500 req/s at 20:00) the same run needs 8 instances at peak: cost **₹252**, fixed **₹768**, saved **₹516**, waste **61.5%**, **8 breach hours** — a sharper curve gives bigger savings and bigger delay risk. If the team caps `maxInstances` too low, the simulator shows breach hours with cause `max-instances-cap`; the fix is more reserved base capacity or a higher cap.

---

## 6. Setup and API

### 6.1 Run locally (5 minutes)

Prerequisites: **Node.js 18.18 or newer** (tested on Node 24) and npm. Git optional.

```bash
# 1. Get the code
git clone https://github.com/<your-username>/cloudwise.git
cd cloudwise

# 2. Backend (terminal 1)
cd server
npm install
npm start                  # http://localhost:5000  (no .env needed for a local demo)

# 3. Frontend (terminal 2)
cd client
npm install
npm run dev                # http://localhost:3005  (proxies /api and /health to port 5000)
```

Open `http://localhost:3005`. Without `MONGODB_URI`, the API runs with an in-memory store: everything works, but saved scenarios are lost when the API restarts, and `/health` reports `database: "memory-fallback"`. To use a real database locally, copy `server/.env.example` to `server/.env` and paste your Atlas connection string into `MONGODB_URI`.

**What the commands mean (viva-friendly)**
- `npm install` downloads the libraries listed in `package.json` into `node_modules/`.
- `npm start` (backend) runs `node server.js`: loads `server/app.js`, connects to MongoDB if `MONGODB_URI` is set, and listens on `PORT` (default 5000).
- `npm run dev` (frontend) starts Vite's development server on port 3005. Vite serves the React code, rewrites JSX on the fly, and forwards `/api/*` and `/health` to `http://127.0.0.1:5000` (see `client/vite.config.js`), so the browser sees one origin.
- `npm run build` (frontend) creates the optimized static files in `client/dist/`, which is what Vercel serves.

### 6.2 Environment variables

**Server** (`server/.env.example`):

| Variable | Example | Meaning |
| --- | --- | --- |
| `PORT` | `5000` | Port for the API (Render sets it automatically in production) |
| `NODE_ENV` | `development` / `production` | Enables trust proxy in production; disables rate limiting only in `test` |
| `MONGODB_URI` | `mongodb+srv://user:pass@cluster.mongodb.net/cloudwise` | Atlas connection string. Blank → in-memory fallback |
| `CORS_ORIGIN` | `https://cloudwise.vercel.app` | Comma-separated allowed frontend origins. Blank → allow all (local development) |
| `ROLL_NO` | your university roll number | Returned by `GET /health` as `roll_no` |
| `COMMIT_SHA` | optional short hash | Returned by `GET /health` as `commit`. Render sets `RENDER_GIT_COMMIT` automatically, so usually leave blank |

**Client** (`client/.env.example`):

| Variable | Example | Meaning |
| --- | --- | --- |
| `VITE_API_URL` | `https://cloudwise-api.onrender.com` | Base URL of the deployed API, no trailing slash. Blank locally → the Vite proxy is used |

Never commit `.env` files. In production set these values in the Render and Vercel dashboards.

### 6.3 API summary

Full reference with request/response examples: [`docs/api-documentation.md`](docs/api-documentation.md).

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` (alias `/api/health`) | `{ roll_no, problem: 2, commit, status, database, … }` |
| POST | `/api/auth/login` | Sign in with email and password (returns stateless signed token + user) |
| POST | `/api/auth/register` | Create a new CloudWise user account |
| GET | `/api/auth/me` | Verify Bearer token and return the signed-in user |
| GET | `/api/rates` | Official rate card, system parameters, limits |
| GET | `/api/templates` | College ERP and Food delivery 24-hour curves |
| GET | `/api/advisor/rules` | Every rule used by advisors and engines |
| POST | `/api/advisor/service-model` | IaaS / PaaS / SaaS recommendation |
| POST | `/api/advisor/deployment-model` | Public / Private / Hybrid / Community recommendation |
| POST | `/api/estimate` (alias `/api/cost/calculate`) | Monthly cost comparison for a workload |
| POST | `/api/scaling/simulate` | Deterministic 24-hour auto-scaling simulation |
| POST | `/api/workload/parse` | Rule-based plain-English workload parser |
| GET | `/api/reports?limit=&search=` | List saved scenarios (summaries) |
| POST | `/api/reports` | Save a scenario (server recomputes estimate and optional simulation) |
| GET | `/api/reports/:id` | Full saved scenario (share page) |
| DELETE | `/api/reports/:id` | Delete a saved scenario |
| GET | `/api/reports/:id/export?format=pdf\|csv` | PDF or CSV report for one scenario |
| GET | `/api/reports/export?format=csv` | CSV summary of all saved scenarios |

Example request (works on localhost and on your Render URL):

```bash
curl -X POST http://localhost:5000/api/estimate \
  -H "Content-Type: application/json" \
  -d '{"users":100,"traffic":[70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70],"storageGB":100,"dataOutGB":50}'
```

### 6.4 Calculation methodology

For every hour `h` (0–23) and an instance type with capacity `C` req/s and hourly rate `R`:

```
needed(h)   = max(minInstances, ceil( traffic(h) / (C × 0.70) ))        (instances needed in hour h)
```

| Option | Monthly compute | Other charges |
| --- | --- | --- |
| On-demand IaaS | `Σ needed(h) × R × 30 days` (for each VM size; cheapest size becomes the headline) | + storage + transfer |
| Reserved IaaS | `needed(peak hour) × 720 × R × (1 − 0.40)` | + storage + transfer |
| PaaS | `Σ ceil(traffic(h) / (150 × 0.70)) × ₹6 × 30` | + storage + transfer |
| SaaS | `users × ₹150` (unlimited request capacity) | + storage + transfer |
| On-premise | `S × (₹2,40,000 ÷ 36 + ₹3,000)` where `S = max(1, ceil(peak ÷ (400 × 0.70)))` | none (local disk and LAN) |
| All ABES Cloud options | | storage = `storageGB × ₹2`; transfer = `dataOutGB × ₹5` |
| Daily cost | `monthly ÷ 30` | |

**Suitability rules**
- `needsOsControl = true` → PaaS and SaaS are marked **not suitable** (they hide the OS). IaaS and on-premise stay suitable.
- `dataOnCampus = true` → on-demand IaaS, reserved IaaS, PaaS and SaaS are marked **not suitable** (public cloud). On-premise stays suitable. The mixed plan is also marked not suitable.
- **Cheapest suitable** = lowest monthly total among suitable options only. **Cheapest overall** is reported separately and is badged "Not suitable — fails a requirement" when it differs from the cheapest suitable option.

**Worked example (flat 70 req/s, 100 users, 100 GB storage, 50 GB out)**
- On-demand IaaS Small: `ceil(70 ÷ (100 × 0.70)) = 1` instance every hour → `1 × 24 × 30 × ₹4 = ₹2,880` compute + ₹200 storage + ₹250 transfer = **₹3,330** (₹111/day).
- Reserved IaaS: `1 × 720 × ₹4 × 0.6 = ₹1,728` + ₹450 = **₹2,178** → cheapest suitable.
- PaaS: `ceil(70 ÷ 105) = 1` per hour → `720 × ₹6 = ₹4,320` + ₹450 = **₹4,770**.
- SaaS: `100 × ₹150 = ₹15,000` + ₹450 = **₹15,450**.
- On-premise: `max(1, ceil(70 ÷ 280)) = 1` server → `₹2,40,000 ÷ 36 + ₹3,000 = ₹9,666.67`.
- Mixed plan: 1 reserved Small, no on-demand → ₹2,178 (same as reserved), saving ₹1,152 (34.59%) against on-demand.
- Break-even: on-premise upkeep (₹3,000 + ₹6,666.67 amortised) is above ₹2,178, so on-premise never breaks even → `breakEvenMonth: null`.

**Bonus: mixed plan.** For every VM size, the engine tries every reserved count `k` from 0 to the peak instances: `cost(k) = k × 720 × R × 0.6 + (Σ needed(h) − Σ min(needed(h), k)) × R`. It keeps the cheapest `k` and size, then adds storage and transfer. This is exhaustive search over at most 1001 values per size, so it is exact and instant.

**Bonus: break-even.** Using the cheapest **suitable** cloud option (monthly `M_c`) and on-premise (one-time `T`, upkeep `U` per month):
```
breakEvenMonth = ceil( T / (M_c − U) )   if M_c > U, otherwise null
```
`withinTerm` is true when `breakEvenMonth ≤ 36`. The chart plots cumulative cost from month 0 to `min(120, max(36, breakEvenMonth))`. Example: flat 500 req/s → 2 servers needed, so `T = 2 × ₹2,40,000 = ₹4,80,000`, `U = 2 × ₹3,000 = ₹6,000` per month, and the cheapest suitable cloud option is reserved IaaS at `M_c = ₹13,824` → `ceil(4,80,000 ÷ (13,824 − 6,000)) = ceil(61.35) = 62`. On-premise becomes cheaper from month 62; the test asserts `breakEvenMonth = 62` and a series from month 0 to 62.

### 6.5 Auto-scaling algorithm

Implemented in `server/services/scalingEngine.js` (`simulateScaling`). It is deterministic: no random numbers and no clock reads, so identical inputs always give identical results.

1. **Validate and start.** `running = initialInstances` (must be within `[minInstances, maxInstances]`). Fixed-for-peak provisioning is `P = max over all hours of needed(h)` and is paid for all 24 hours.
2. **For each hour `h = 0 … 23`:**
   1. `needed = max(minInstances, ceil(rps ÷ (capacity × 0.70)))`.
   2. **Scale-in (same hour):** if `running > needed`, remove `min(running − needed, scaleInLimit, step limits)` idle instances immediately. Removed instances stop serving and cost nothing this hour.
   3. **Scale-out (next hour):** if `running < needed`, launch `min(needed − running, maxInstances − running, step limits)` instances. They are billed from launch but **serve traffic only from the next hour** (official 1-hour delay; the last hour's launches have no next hour).
   4. **Policy limits:** `scaleOutStep` / `scaleInStep` cap changes per hour (0 = no extra limit; PaaS is always capped at 1 per hour). `cooldownHours > 0` blocks any new event for that many full hours after a previous event.
   5. **Measure:** `cpuUtilisation% = rps ÷ (running × capacity) × 100`. If `running < needed`, the hour is an **SLA breach hour** with cause `scale-up-delay` (includes step/cooldown limits) or `max-instances-cap` (when the cap prevented enough instances from running).
   6. **Bill:** `cost = running × hourlyRate`; fixed plan pays `P × hourlyRate` this hour.
   7. Carry running instances and launches into the next hour.
3. **Summarise:** `totalSimulatedCost`, `fixedCostDaily`, `moneySavedDaily = fixed − scaled` (can be negative), `moneySavedPct`, `overProvisioningWastePct = (fixedInstanceHours − neededInstanceHours) ÷ fixedInstanceHours × 100`, breach count, event counts, peak/average instances, plain-language findings and notes.

Worked examples asserted by tests: flat 100 req/s on Small starting with 2 → no events, ₹192; starting with 1 → ₹188, one breach at hour 0, one scale-out effective hour 1, saving ₹4 (2.08%), waste 0%. A one-hour spike to 500 req/s at hour 1 → ₹96 against ₹768 fixed, saving ₹672 (87.5%), waste 83.85%. PaaS at 1000 req/s grows and shrinks by one instance per hour.

### 6.6 Testing

```bash
cd server
npm test        # 20 engine + 23 API + 2 MongoDB tests = 45 passed, 0 failed
cd ../client
npm run build   # production build check
```

- `server/tests/engines.test.js` — official config values, hand-calculated rate-card totals, zero values, suitability, scaling edge cases, determinism, advisors, parser.
- `server/tests/api.test.js` — `/health`, rates, templates, rules, every POST endpoint, validation errors, reports CRUD, PDF/CSV export, CORS, 404.
- `server/tests/db.test.js` — real MongoDB through `mongodb-memory-server`: persistence and Mongoose schema validation.

Full results and limitations: [`docs/test-report.md`](docs/test-report.md).

### 6.7 Deployment (free tier, no card)

**Step 1 — MongoDB Atlas (free M0)**
1. Create an account at MongoDB Atlas and create a free **M0** cluster (shared, free forever tier, no card).
2. Database Access → add a database user with a strong password (role: read and write to any database).
3. Network Access → allow access from anywhere `0.0.0.0/0` (Render's free service has no fixed outbound IP). You can restrict this later.
4. Connect → Drivers → copy the connection string and insert the password. Add the database name: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/cloudwise`.

**Step 2 — Render (free Web Service)**
1. Push the project to a public GitHub repository.
2. Render Dashboard → New → **Blueprint** → select the repository. Render reads [`render.yaml`](render.yaml): root directory `server`, build `npm ci`, start `npm start`, health check `/health`, plan free.
3. Enter the environment variables when prompted (or add them later in Settings → Environment):
   - `MONGODB_URI` = your Atlas string
   - `CORS_ORIGIN` = `https://<your-app>.vercel.app` (you can add it after Step 3; comma-separate if you have preview URLs)
   - `ROLL_NO` = your university roll number
   - `NODE_ENV` = `production` (already in `render.yaml`)
   - Leave `COMMIT_SHA` blank: Render sets `RENDER_GIT_COMMIT`, which `/health` uses automatically.
4. Deploy and open `https://<your-api>.onrender.com/health`. Expected: `"roll_no": "<your roll number>"`, `"problem": 2`, `"commit": "<7-char hash>"`, `"database": "mongodb-connected"`.

**Manual alternative:** New → Web Service → repository → Root Directory `server` → Build Command `npm ci` → Start Command `npm start` → Instance Type Free → add the same env vars → health check path `/health`.

**Step 3 — Vercel (Hobby)**
1. Vercel Dashboard → Add New → Project → import the same GitHub repository.
2. Set **Root Directory** to `client`. Framework preset: Vite (Build Command `npm run build`, Output Directory `dist`).
3. Environment Variable: `VITE_API_URL` = `https://<your-api>.onrender.com` (no trailing slash).
4. Deploy. Vercel serves `client/dist` and uses [`client/vercel.json`](client/vercel.json) so every route such as `/scenario/<id>` loads the app on refresh.
5. Go back to Render → set `CORS_ORIGIN` to your Vercel URL → save (Render redeploys automatically).

**Step 4 — Post-deploy checklist**
- [ ] `GET https://<your-api>.onrender.com/health` returns your roll number, `problem: 2`, commit and `database: "mongodb-connected"`.
- [ ] Live frontend shows **API online** in the top bar (if the free API was asleep, wait up to a minute; the banner explains it).
- [ ] Cloud Advisor and Deployment Advisor return recommendations.
- [ ] Cost Calculator shows 5 options for the default College ERP template.
- [ ] Save a scenario → open the `/scenario/<id>` URL in a new tab → reload → it still loads.
- [ ] Reports lists it; PDF and CSV downloads work.
- [ ] Simulator runs and shows charts; save a simulation; Compare shows both scenarios.
- [ ] Delete a test scenario; the share URL returns "Scenario not found".
- [ ] Atlas → Collections → `cloudwise.scenarios` shows your saved documents.
- [ ] Vercel, Render and Atlas billing pages show ₹0 / $0.

**Free-tier behaviour and troubleshooting**

| Symptom | Cause | Fix |
| --- | --- | --- |
| `/health` shows `"roll_no": "ROLL_NO_NOT_SET"` | `ROLL_NO` not set on Render | Add it in Render → Environment → save (redeploy) |
| `/health` shows `"database": "memory-fallback"` | `MONGODB_URI` blank, wrong password, or Atlas network access not opened | Check the Atlas user password and Network Access `0.0.0.0/0`; re-save the env var |
| Browser console shows 403 and a CORS message | Vercel URL not in `CORS_ORIGIN` | Set `CORS_ORIGIN=https://<your-app>.vercel.app` on Render (no trailing slash) |
| First request takes 30–60 s, top bar shows "Waking API…" | Render free service sleeps after 15 minutes idle | Normal; the request retries once automatically. Open the site a minute before evaluation |
| Frontend shows "Cannot reach the CloudWise API" | Wrong `VITE_API_URL`, API asleep too long, or API crashed | Open `<api-url>/health` directly; check Render logs; fix `VITE_API_URL` and redeploy on Vercel |
| Page shows "Request failed with status 429" | More than 600 API requests in 15 minutes from one IP | Wait a few minutes |
| Refresh on `/scenario/<id>` gives a 404 | SPA rewrite missing | Ensure `client/vercel.json` is deployed and Root Directory is `client` |
| Build fails on Render: `Cannot find module` | Root directory or install command wrong | Root Directory `server`, Build `npm ci`, Start `npm start` |
| PDF download fails | Font files missing from deploy | Confirm `server/assets/fonts/NotoSans-Regular.ttf` and `NotoSans-Bold.ttf` are committed |

---

## Screenshots

Screenshots of the local run (Vite dev server + Express API on the in-memory store). Re-take them from the deployed site if you like.

| Dashboard | Cloud Service Advisor |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Service Model Advisor](docs/screenshots/service-advisor.png) |

| Deployment Model Advisor | Cost Calculator |
| --- | --- |
| ![Deployment Model Advisor](docs/screenshots/deployment-advisor.png) | ![Cost Calculator](docs/screenshots/calculator.png) |

| 24-Hour Auto-Scaling Simulator | Compare Scenarios |
| --- | --- |
| ![Scaling Simulator](docs/screenshots/simulator.png) | ![Compare Scenarios](docs/screenshots/compare.png) |

| How we decide | Reports and History |
| --- | --- |
| ![How we decide](docs/screenshots/how-we-decide.png) | ![Reports and History](docs/screenshots/reports.png) |

---

## 7. Important Links

| Link | URL |
| --- | --- |
| Live application (Vercel) | `[ADD YOUR VERCEL URL]` |
| Health endpoint (Render) | `[ADD YOUR RENDER URL]/health` |
| GitHub repository (public) | `[ADD YOUR GITHUB REPOSITORY URL]` |
| Demo video (2–3 minutes) | `[ADD YOUR VIDEO LINK]` |
| Architecture diagram | [`docs/architecture-diagram.png`](docs/architecture-diagram.png) |
| Architecture document | [`docs/architecture.md`](docs/architecture.md) |
| API documentation | [`docs/api-documentation.md`](docs/api-documentation.md) |
| Test report | [`docs/test-report.md`](docs/test-report.md) |
| Demo video script | [`docs/demo-script.md`](docs/demo-script.md) |
| Viva questions and answers (38) | [`docs/viva-questions.md`](docs/viva-questions.md) |
| Requirement checklist | [`docs/requirements-checklist.md`](docs/requirements-checklist.md) |
| Server environment example | [`server/.env.example`](server/.env.example) |
| Client environment example | [`client/.env.example`](client/.env.example) |
| Render Blueprint | [`render.yaml`](render.yaml) |

**Test login for evaluators:** Email `evaluator@abes.ac.in` · Password `cloudwise2026` (one-click evaluator sign-in is also available on `/login`; shareable `/scenario/:id` URLs open directly).

---

## 8. Declaration

**Individual work declaration**

I, **[YOUR FULL NAME]**, Roll Number **[YOUR ROLL NUMBER]**, declare that this project, CloudWise, is my individual work submitted for the ABES Cloud Computing CIA Hackathon 2026 (Problem Statement 2). I built the frontend, backend, calculation engines, database integration, tests and documentation during the hackathon period. All official values (system parameters, ABES Cloud rate card, traffic templates and `/health` format) are taken from the official problem statement PDF. The ABES Cloud provider is fictional and all costs and simulations in this application are simulated; nothing in the app creates a real bill. The project uses only free-tier services and no payment details were entered.

**AI tools declaration**

An AI coding assistant (Freebuff) was used to help generate, debug and document the code. The assistant did not have access to any paid service or deployment account. Every result reported in the README and test report comes from runs performed on this project (45 automated backend tests, a production frontend build and local browser checks). Live deployment on Vercel, Render and MongoDB Atlas, and the demo video, must be completed and verified by me before submission; the README clearly marks those items as pending.

**Signature:** [YOUR FULL NAME] · **Date:** [DATE OF SUBMISSION]
