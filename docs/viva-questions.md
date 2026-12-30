# CloudWise Viva Questions and Answers (36)

Answers are written for spoken viva use: short, concrete and tied to this project's actual code. File paths are from the repository root.

---

## A. Cloud computing fundamentals

**1. What is cloud computing?**
Cloud computing is the on-demand delivery of computing resources (servers, storage, networks, applications) over the internet, with pay-as-you-go pricing. In CloudWise, the two advisors, the cost calculator and the simulator show how a team chooses IaaS/PaaS/SaaS and a deployment model, then compares costs and elasticity.

**2. What are the five essential characteristics of cloud computing?**
On-demand self-service, broad network access, resource pooling, rapid elasticity and measured service. CloudWise demonstrates each one in working code. For example, self-service is the advisor and calculator forms; rapid elasticity is the 24-hour scaling simulator; measured service is the hourly cost engine. The full mapping is on the **About Cloud Computing** page (`client/src/pages/Concepts.jsx`).

**3. What is virtualization?**
Virtualization uses a hypervisor to split one physical server into several isolated virtual machines. The VM is the unit CloudWise prices: Small (2 vCPU, 4 GB, 100 req/s, ₹4/h), Medium (4 vCPU, 8 GB, 200 req/s, ₹8/h) and Large (8 vCPU, 16 GB, 400 req/s, ₹16/h). The on-premise server is treated as one VM Large so the comparison stays fair.

**4. What is resource pooling?**
The provider serves many customers from a shared pool of resources; customers do not know or care which physical machine serves them. In CloudWise, one rate card defines one shared pool of VMs and PaaS instances, and every calculation draws from it. The app's own single Express API and single MongoDB collection also serve every visitor from one shared pool.

**5. What is elasticity? Why does it matter?**
Elasticity is the ability to add or remove resources quickly as demand changes. It matters because a fixed plan must buy capacity for the peak hour and pay for it all day. The simulator for the College ERP template shows scaling costing ₹268 for 24 hours against ₹576 for fixed provisioning: ₹308 saved (53.47%), with 49.31% over-provisioning waste avoided.

**6. What is measured service?**
The provider measures usage and bills only what is used. CloudWise's cost engine meters each hour separately (`hourlyInstances × hourly rate`), sums 24 hours and multiplies by 30 days for the month. Storage is measured per GB-month and transfer per GB. The simulator also reports the cost of every simulated hour.

**7. What is cloud economics?**
It is the study of cloud cost trade-offs: capital cost versus operating cost, economies of scale, pay-per-use, and when owning hardware is cheaper. In CloudWise: on-premise has a one-time ₹2,40,000 per server over 36 months plus ₹3,000 monthly upkeep, reserved IaaS gives 40% off but bills all 720 hours, and the break-even bonus finds the month when on-premise cumulative cost becomes lower than the cloud option.

**8. Why is the ABES Cloud rate card fictional, and what is really being charged?**
The problem statement defines ABES Cloud as a fictional provider with fixed practice rates. CloudWise only simulates those prices; no real payment happens. The project's real services (Vercel, Render, MongoDB Atlas) stay on free tiers, so the hackathon bill is ₹0. Every screen labels costs as simulated.

**9. What is multi-tenancy?**
One application instance and shared infrastructure serve several customers with logical isolation. CloudWise's Atlas M0 database is multi-tenant: all scenarios live in one `scenarios` collection and each is reached by its own 24-character ID. On ABES Cloud, tenants share the VM pool, which is why on-demand VMs are cheap.

---

## B. Service and deployment models

**10. Difference between IaaS, PaaS and SaaS?**
IaaS gives virtual machines: the provider runs the hardware and virtualization, the customer manages OS, runtime, app and data. PaaS gives a managed platform: the provider also runs the OS and runtime, the customer manages code, data and configuration. SaaS is finished software: the provider runs everything, the customer only uses it. Control falls from IaaS to SaaS; convenience rises.

**11. Difference between Public, Private, Hybrid and Community cloud?**
Public cloud is shared provider infrastructure open to anyone (lowest cost, most elastic). Private cloud is dedicated to one organisation (highest control and security, highest cost). Hybrid joins private and public clouds so data can stay private while peaks burst to public cloud. Community cloud is shared by several organisations with common needs, like a group of colleges sharing an exam portal.

**12. How does the Service Model Advisor recommend IaaS, PaaS or SaaS?**
By weighted scoring in `server/services/serviceModelAdvisor.js`. Each of the 28 rules that matches an answer adds points to IaaS, PaaS or SaaS, and the highest score wins. For example, "maintenance = shared" adds +18 to PaaS, "control = high" adds +30 to IaaS, "appType = erp-crm" adds +25 to SaaS. Ties are broken PaaS → IaaS → SaaS. The API returns scores, reasons, applied rules and full model details.

**13. How does the Deployment Model Advisor work?**
Same approach with 16 rules in `server/services/deploymentModelAdvisor.js`. Answers like security, budget, data sensitivity, control, scalability, compliance and organisational requirement add or remove points for Public, Private, Hybrid and Community. For example, "data must stay on campus" gives Private +30, Hybrid +22 and Public −45. Ties go Hybrid → Public → Private → Community.

**14. Are the recommendations hard-coded?**
No. The engines execute rule lists against the inputs each time. The tests submit three different profiles to the service advisor and get PaaS, IaaS and SaaS as winners for the matching profiles; the deployment tests get all four models. `GET /api/advisor/rules` returns the same rule objects the engine runs, so the "How we decide" page shows the exact logic.

---

## C. Stack, architecture and code

**15. Why did you choose this technology stack?**
React with Vite gives a fast single-page dashboard with ready-made charts (Recharts) and icons (Lucide). Express is a small, well-understood framework for a REST API with validation and middleware. MongoDB stores each scenario as one JSON-like document, which matches the nested estimate and simulation results. Vercel, Render and Atlas all have free tiers without a card, which the hackathon requires.

**16. Explain the architecture in one minute.**
It is a stateless three-tier app. The React frontend on Vercel talks only to the Express REST API on Render. The API runs four pure business-logic engines (two advisors, the cost engine, the scaling engine) plus a parser and CSV/PDF builders, and it alone talks to MongoDB Atlas, where saved scenarios live. The diagram in `docs/architecture-diagram.png` and `docs/architecture.md` shows this.

**17. What is a REST API?**
An interface over HTTP where resources are identified by URLs and actions use HTTP methods: `GET` reads, `POST` creates or triggers, `DELETE` removes. Requests and responses are JSON. CloudWise exposes, for example, `POST /api/estimate` for a cost calculation, `POST /api/reports` to save a scenario and `DELETE /api/reports/:id` to remove it.

**18. What is stateless architecture? Why does it matter here?**
The server keeps no session data between requests; each request carries everything needed. CloudWise stores saved scenarios in MongoDB and keeps no in-process session state for users. Statelessness makes the API easy to scale horizontally and lets the free Render service restart without losing data.

**19. Why is the calculation engine on the server and not in React?**
The problem statement asks for reusable backend functions, and hidden tests call the API directly. Keeping one implementation on the server means the UI, the saved reports and any external caller get identical numbers. The frontend only formats and displays what the API returns.

**20. How does your application use MongoDB?**
MongoDB Atlas stores one collection, `scenarios`, through Mongoose (`server/models/Scenario.model.js`). A document holds the name, notes, the workload (24-value traffic curve, users, storage, transfer, two flags), the full recomputed `estimate` and an optional `simulation` with its input. The repository (`scenarioRepository.js`) handles create, list, find and delete. The browser never connects to MongoDB.

**21. Why only one collection instead of separate calculations, simulations and reports?**
A saved scenario is one consistent unit: workload + cost + optional simulation. Embedding them in one document makes save, fetch, compare, export and delete atomic and simple, and there is no risk of a report pointing at a deleted calculation. If the app grew multi-user, adding a `userId` field or a users collection would be straightforward.

**22. What happens if MongoDB is not connected?**
The repository falls back to an in-memory store with the same API and the same 24-hex IDs, so local demos and tests work without credentials. The limitation is never hidden: `GET /health` reports `database: "memory-fallback"`, the server logs a warning and the Settings page shows it. In that mode saved scenarios are lost when the server restarts.

**23. How is your frontend sure the backend is awake?**
Render's free service sleeps after 15 minutes idle. The top bar polls `GET /health` every 60 seconds through `useBackendHealth`. If a request fails with a network error, timeout or 502/503/504, the Axios interceptor retries it once after 2.5 seconds and emits events so the layout shows a "Waking API…" pill and a banner explaining that it can take up to a minute. The delay is explained, not hidden.

**24. How is CORS configured and why?**
CORS is a browser rule that blocks a page from one origin calling an API on another origin unless the API allows it. `CORS_ORIGIN` holds a comma-separated allowlist, for example the Vercel URL. Requests without an `Origin` header (curl, health checks) are allowed. Tests check that an allowed origin gets `Access-Control-Allow-Origin` and another origin gets 403.

**25. How do you prevent bad input and abuse?**
Every endpoint validates its body in `server/services/validation.js`: required fields, enum values, numeric ranges and limits (for example traffic must be 24 non-negative numbers up to 1,000,000; max instances up to 1000). Invalid input returns 400 with a list of fields. There is a 100 kB body limit, helmet headers, a rate limit of 600 requests per 15 minutes per IP, and the error handler never returns stack traces. The server also recomputes estimates and simulations on save, so a client cannot store fake numbers.

**26. How is `/health` built and why is the commit useful?**
`GET /health` in `server/controllers/metaController.js` returns `roll_no` from the `ROLL_NO` environment variable, `problem: 2`, and `commit`, which comes from `COMMIT_SHA`, then `RENDER_GIT_COMMIT`, then `VERCEL_GIT_COMMIT_SHA`, then local `git HEAD`. It also reports status, database mode and uptime. The commit hash proves that the deployed API is running the code from the GitHub repository.

**27. Why do the frontend and backend use environment variables?**
Secrets and per-environment settings must not be committed. The server reads `PORT`, `NODE_ENV`, `MONGODB_URI`, `CORS_ORIGIN`, `ROLL_NO` and `COMMIT_SHA`; the frontend reads `VITE_API_URL` at build time. `.env` is in `.gitignore` and only `.env.example` files are committed. On Render and Vercel the values are entered in their dashboards.

**28. Why is `POST /api/reports` recomputing the estimate instead of trusting the browser?**
Because the browser is untrusted. A user could modify the request and store a false cost. The server stores only the workload and recomputes the estimate and simulation from it. The API tests send a fake `estimate` with the request and check that the stored result matches the engine, not the fake data.

**29. How are PDF reports generated without a browser?**
On the server with PDFKit in `server/services/pdfService.js`. It registers the bundled Noto Sans Regular and Bold fonts (the SIL OFL fonts include the ₹ glyph), draws headings, tables, the cost breakdown, bonus features and simulation results, handles page breaks and adds a footer with scenario ID and page number. The test checks the `%PDF-` header and size; a browser-based export was avoided to stay light on Render's free memory.

**30. Why is the PDF/CSV export on the server and not in the browser?**
The stored scenario is the single source of truth, and exports must work from a shared URL. `GET /api/reports/:id/export?format=pdf|csv` streams the file from the stored document. The CSV starts with a UTF-8 BOM so Excel displays ₹ correctly.

**31. Why does the plain-English helper not use an AI model?**
To keep the project at zero cost with no API key or external dependency, and to stay deterministic. `server/services/workloadParser.js` is a rule-based parser: regular expressions find users, GB amounts, the template name, OS-control and campus-only phrases. The UI labels it as rule-based and asks the user to review the filled values.

**32. What testing did you do?**
45 automated backend tests with `node --test`: 20 engine tests (hand-calculated rate-card numbers, suitability rules, scaling edge cases, determinism), 23 API tests with supertest (contract, validation, reports, exports, CORS, 404) and 2 database tests using a real MongoDB from `mongodb-memory-server`. The frontend production build passes and the main flows were checked in a browser. `docs/test-report.md` lists every case and what was not tested.

---

## D. Auto-scaling and simulation

**33. How does the 24-hour auto-scaling simulator work?**
It is a deterministic loop over hours 0 to 23 in `server/services/scalingEngine.js`. For each hour it computes needed instances as `max(minInstances, ceil(rps ÷ (capacity × 0.70)))`. If idle instances exist, they are stopped in the same hour (scale-in). If more are needed, new instances are launched, but they serve traffic only from the next hour (the official 1-hour scale-up delay). After applying step limits and cooldown, if fewer instances are running than needed, the hour is an SLA breach hour. The loop records cost, CPU utilisation, events and findings.

**34. What is the difference between scale-up and scale-out?**
Scale-up (vertical) makes one instance bigger, for example Small → Medium → Large VM. Scale-out (horizontal) adds more instances. CloudWise's simulator scales out and in horizontally; the cost engine also compares all three VM sizes, showing that the price per unit of capacity is the same (₹0.04 per req/s per hour), so vertical scaling changes cost proportionally.

**35. What is an SLA breach hour in your simulation, and when does it happen?**
An hour where fewer instances are running than needed, so traffic would be served above the 70% target utilisation. It happens because of the 1-hour scale-up delay (including extra delays from step limits or cooldown) or because the maximum-instances cap is too low. For example, College ERP starting with 1 Small instance has 5 breach hours; with `maxInstances` capped at 3 and 1000 req/s it has 24 breach hours with cause `max-instances-cap`.

**36. What are the limitations of your simulation?**
It is a model, not a live load test. It assumes hourly steps (no minute-level spikes), uniform traffic inside each hour, zero cost for idle instances kept above the minimum, no failures or network effects, and identical instance capacity. It also ignores warm-up beyond the fixed 1-hour delay. Those assumptions are listed on the "How we decide" page, returned in the API response, and during the viva I would say clearly that results are simulated data.

---

## E. Deployment and project management (quick extras)

**37. What is the role of Vercel, Render and MongoDB Atlas?**
Vercel serves the static React bundle from its CDN and rewrites every route to `index.html` so `/scenario/<id>` works on refresh. Render runs the Express API as a free Node web service and health-checks `/health`. MongoDB Atlas M0 stores the scenarios. The frontend finds the API through `VITE_API_URL`; the API finds the database through `MONGODB_URI`.

**38. What would you improve next?**
Add a tiny user session/owner key so several students can keep private scenario lists, add a minute-level simulator with configurable growth rates, compare three or more scenarios at once, cache PDF exports, and load-test the API. The engines are already pure functions, so each of these builds on the current structure without rewriting it.
