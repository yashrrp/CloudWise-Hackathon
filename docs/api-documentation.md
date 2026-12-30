# CloudWise REST API Documentation

The CloudWise API is a REST/JSON service built with Node.js and Express. It holds every calculation (advisors, cost engine, scaling simulator, parser) and is the only component that talks to MongoDB.

- **Local base URL:** `http://localhost:5000` (the Vite dev server proxies `/api` and `/health` to it)
- **Production base URL:** your Render URL, for example `https://cloudwise-api.onrender.com`
- **Content type:** `application/json` for every request and response body, except the PDF and CSV exports.
- **Authentication:** none. The hackathon problem statement does not ask for login, so the evaluator can use every feature directly. Destructive routes (`DELETE`) ask for confirmation in the UI and are covered by the rate limiter.
- **Interactive check:** `GET /health` is the required health endpoint. All endpoints below are also listed in the README.

## Conventions

### Success responses

Endpoints return the resource directly as JSON with status `200`, except `POST /api/reports` which returns `201 Created`. File exports return `application/pdf` or `text/csv`.

### Error responses

Every error uses one JSON shape:

```json
{
  "success": false,
  "error": "ValidationError",
  "message": "Provide traffic as 24 hourly requests-per-second values, or a template: college-erp or food-delivery.",
  "details": [
    { "field": "traffic", "message": "Provide traffic as 24 hourly requests-per-second values, or a template: college-erp or food-delivery." }
  ]
}
```

`details` is present for validation errors and lists every failing field.

| Status | `error` value | When |
| --- | --- | --- |
| 400 | `ValidationError` | Missing, wrong-type, out-of-range or unknown-enum input; also `InvalidJson` for malformed JSON bodies |
| 403 | `ApiError` | The browser `Origin` is not in `CORS_ORIGIN` |
| 404 | `NotFound` | Unknown route, unknown scenario ID, or malformed scenario ID |
| 413 | `PayloadTooLarge` | JSON body larger than 100 kB |
| 429 | `TooManyRequests` | More than 600 requests per 15 minutes from one IP (not active when `NODE_ENV=test`) |
| 500 | `InternalError` | Unexpected server error. The response never includes a stack trace or credentials. |

### Middleware applied to every request

`helmet` security headers, CORS allowlist, JSON parser (100 kB), rate limiter on `/api` (600 requests / 15 minutes / IP), central 404 handler and central error handler.

### CORS

Set `CORS_ORIGIN` on the server to a comma-separated list of allowed frontend origins, for example `https://cloudwise.vercel.app`. Requests without an `Origin` header (curl, health checks) are always allowed. A blank value allows every origin, which is handy for local development.

---

## 1. `GET /health` (also `GET /api/health`)

Required by the problem statement. Returns the roll number, problem number and commit hash, plus safe diagnostics.

```bash
curl http://localhost:5000/health
```

```json
{
  "roll_no": "ROLL_NO_NOT_SET",
  "problem": 2,
  "commit": "b2be9da",
  "status": "ok",
  "service": "cloudwise-api",
  "database": "memory-fallback",
  "timestamp": "2026-12-28T12:36:42.437Z",
  "uptimeSeconds": 4
}
```

| Field | Meaning |
| --- | --- |
| `roll_no` | `process.env.ROLL_NO`; shows `ROLL_NO_NOT_SET` until you set it on Render |
| `problem` | Always `2` (Problem 2: CloudWise) |
| `commit` | Short commit hash: `COMMIT_SHA` → `RENDER_GIT_COMMIT` → `VERCEL_GIT_COMMIT_SHA` → local `git HEAD` → `unknown` |
| `database` | `mongodb-connected` or `memory-fallback` (see README troubleshooting) |

---

## 2. `GET /api/rates`

Returns the official ABES Cloud rate card, the system parameters and the API limits. Everything comes from `server/config/cloudwise.config.js`.

```json
{
  "provider": "ABES Cloud",
  "fictional": true,
  "version": "ABES-Cloud-2026",
  "currency": "INR",
  "currencySymbol": "₹",
  "rateCard": {
    "compute": {
      "iaas": [
        { "id": "iaas-small", "label": "IaaS VM Small", "specs": "2 vCPU, 4 GB", "hourlyRate": 4, "capacityRps": 100 },
        { "id": "iaas-medium", "label": "IaaS VM Medium", "specs": "4 vCPU, 8 GB", "hourlyRate": 8, "capacityRps": 200 },
        { "id": "iaas-large", "label": "IaaS VM Large", "specs": "8 vCPU, 16 GB", "hourlyRate": 16, "capacityRps": 400 }
      ],
      "reservedIaas": { "discount": 0.4, "chargedHoursPerMonth": 720 },
      "paas": { "id": "paas", "label": "PaaS app instance", "hourlyRate": 6, "capacityRps": 150, "scalesOneAtATime": true },
      "saas": { "id": "saas", "label": "SaaS subscription", "perUserPerMonth": 150, "capacity": "Unlimited" },
      "onPremise": { "oneTimeCost": 240000, "termMonths": 36, "monthlyUpkeep": 3000, "capacityRps": 400 }
    },
    "storagePerGBMonth": 2,
    "dataTransferPerGB": 5
  },
  "systemParameters": {
    "targetUtilisation": 0.7,
    "minInstances": 1,
    "scaleUpDelayHours": 1,
    "hoursPerDay": 24,
    "daysPerMonth": 30,
    "hoursPerMonth": 720,
    "onPremiseTermMonths": 36
  },
  "simulationDefaults": { "instanceType": "iaas-small", "minInstances": 1, "maxInstances": 12, "scaleOutStep": 0, "scaleInStep": 0, "cooldownHours": 0 },
  "scalableInstanceTypes": ["…iaas-small, iaas-medium, iaas-large, paas…"],
  "limits": { "trafficHours": 24, "maxUsers": 10000000, "maxStorageGB": 1000000, "maxDataOutGB": 1000000, "minInstances": 1, "maxInstances": 1000, "maxScenarioNameLength": 80 }
}
```

---

## 3. `GET /api/templates`

The two official 24-hour traffic templates (requests per second for 00:00–23:00) with suggested workload fields.

```json
{
  "templates": [
    {
      "id": "college-erp",
      "name": "College ERP",
      "description": "Campus ERP for about 800 students and staff: quiet at night, busy from 09:00 to 17:00.",
      "curve": [12, 8, 6, 5, 6, 10, 30, 90, 220, 340, 380, 400, 360, 330, 390, 410, 370, 290, 160, 80, 45, 28, 20, 15],
      "suggestedWorkload": { "users": 800, "storageGB": 100, "dataOutGB": 50 }
    },
    {
      "id": "food-delivery",
      "name": "Food delivery",
      "description": "Order-heavy app: lunch spike near 13:00 and a bigger dinner spike from 19:00 to 21:00.",
      "curve": [70, 45, 25, 12, 8, 10, 18, 40, 85, 115, 150, 230, 360, 400, 250, 150, 130, 180, 320, 470, 500, 380, 210, 110],
      "suggestedWorkload": { "users": 2500, "storageGB": 250, "dataOutGB": 150 }
    }
  ]
}
```

Templates are the values from the problem statement and `server/config/trafficTemplates.js`. They are editable; the simulator and calculator let users change any of the 24 values.

---

## 4. `GET /api/advisor/rules`

Returns every rule the backend runs, used by the **How we decide** page. Nothing is hidden or duplicated.

Response shape:

| Key | Contents |
| --- | --- |
| `serviceModel` | `summary`, `tieBreakOrder` (`PaaS → IaaS → SaaS`), `inputs`, `rules[]` with `{ id, input, when, effects }` (28 rules) |
| `deploymentModel` | `summary`, `tieBreakOrder` (`Hybrid → Public → Private → Community`), `inputs`, `rules[]` (16 rules) |
| `costEngine` | `formula`, `systemParameters`, `ratingRules[]` (11 plain-language rules), `assumptions[]` |
| `scalingEngine` | `formula`, `rules[]` (11 rules), `definitions{ slaBreachHour, overProvisioningWastePct, moneySavedByScaling, scaleUpDelay, scaleIn }`, `scaleOutStep`, `scaleInStep`, `cooldownHours` |
| `generatedFrom`, `rateCardVersion` | Source files and `ABES-Cloud-2026` |

---

## 5. `POST /api/advisor/service-model`

Scores IaaS, PaaS and SaaS from eight answers and the optional OS-control flag. Each matching rule adds the listed points; the highest score wins; ties follow PaaS → IaaS → SaaS.

**Request body** (all eight fields are required; `needsOsControl` is optional, default `false`):

| Field | Allowed values |
| --- | --- |
| `appType` | `web-app`, `mobile-backend`, `erp-crm`, `internal-tool`, `data-analytics`, `ml-ai`, `website`, `custom-legacy`, `other` |
| `control` | `low`, `medium`, `high` (`high` = OS-level / root control) |
| `expertise` | `low`, `medium`, `high` |
| `budget` | `low`, `medium`, `high` |
| `maintenance` | `provider`, `shared`, `customer` |
| `scalability` | `low`, `medium`, `high` |
| `customization` | `low`, `medium`, `high` |
| `infraPreference` | `servers`, `code`, `ready-app`, `no-preference` |
| `needsOsControl` | `true` / `false` (optional) |

```bash
curl -X POST http://localhost:5000/api/advisor/service-model \
  -H "Content-Type: application/json" \
  -d '{"appType":"web-app","control":"medium","expertise":"medium","budget":"low","maintenance":"shared","scalability":"high","customization":"medium","infraPreference":"code"}'
```

**Response `200`:**

```json
{
  "recommended": "PaaS",
  "recommendedName": "Platform as a Service",
  "scores": { "IaaS": 12, "PaaS": 99, "SaaS": 8 },
  "ranking": [
    { "id": "PaaS", "name": "Platform as a Service", "score": 99 },
    { "id": "IaaS", "name": "Infrastructure as a Service", "score": 12 },
    { "id": "SaaS", "name": "Software as a Service", "score": 8 }
  ],
  "runnerUp": { "id": "IaaS", "score": 12 },
  "margin": 87,
  "reasons": ["The team wants to focus on code only (+22 points for PaaS).", "…"],
  "supportingFacts": ["…"],
  "appliedRules": [{ "id": "app-web-app", "input": "appType", "when": "Application type is a web app the team builds", "effects": { "PaaS": 12, "IaaS": 4 }, "effectOnWinner": 12 }],
  "tieBreakOrder": ["PaaS", "IaaS", "SaaS"],
  "inputs": { "…": "echo of the validated input" },
  "details": {
    "id": "PaaS", "name": "Platform as a Service", "abbreviation": "PaaS", "tagline": "…", "description": "…",
    "controlLevel": "…", "flexibility": "…", "maintenance": "…", "scalability": "…", "costConsiderations": "…",
    "abesCloudRate": "Rs 6 per instance-hour, scales one instance at a time.",
    "customerManages": ["…"], "providerManages": ["…"], "advantages": ["…"], "disadvantages": ["…"],
    "examples": ["…"], "typicalUseCases": ["…"]
  },
  "comparison": [{ "id": "IaaS", "…": "same detail fields", "score": 12, "recommended": false }, "…"]
}
```

Errors: `400 ValidationError` listing every missing or invalid enum field.

---

## 6. `POST /api/advisor/deployment-model`

Scores Public, Private, Hybrid and Community cloud. Tie-break: Hybrid → Public → Private → Community.

**Request body** (seven required fields, `dataOnCampus` optional default `false`):

| Field | Allowed values |
| --- | --- |
| `security` | `low`, `medium`, `high` |
| `budget` | `low`, `medium`, `high` |
| `dataSensitivity` | `low`, `medium`, `high` |
| `infraControl` | `low`, `medium`, `high` |
| `scalability` | `low`, `medium`, `high` |
| `compliance` | `none`, `standard`, `strict` |
| `orgRequirement` | `single-org`, `shared-similar-orgs`, `campus-only`, `public-reach` |
| `dataOnCampus` | `true` / `false` (optional) |

```bash
curl -X POST http://localhost:5000/api/advisor/deployment-model \
  -H "Content-Type: application/json" \
  -d '{"security":"medium","budget":"medium","dataSensitivity":"medium","infraControl":"medium","scalability":"medium","compliance":"standard","orgRequirement":"single-org"}'
```

**Response `200`** (example recommendation: Hybrid, score 8):

```json
{
  "recommended": "Hybrid",
  "recommendedName": "Hybrid Cloud",
  "scores": { "Public": 0, "Private": 4, "Hybrid": 8, "Community": 0 },
  "ranking": ["…"],
  "runnerUp": { "id": "Private", "score": 4 },
  "margin": 4,
  "reasons": ["Security requirement is medium (+4 points for Hybrid cloud).", "…"],
  "appliedRules": [{ "id": "security-medium", "input": "security", "when": "Security requirement is medium", "effects": { "Hybrid": 4 }, "effectOnWinner": 4 }],
  "tieBreakOrder": ["Hybrid", "Public", "Private", "Community"],
  "inputs": { "…": "echo of the validated input" },
  "details": {
    "id": "Hybrid", "name": "Hybrid Cloud", "tagline": "…", "description": "…", "ownership": "…",
    "costImplications": "…", "security": "…", "scalability": "…", "bestFor": "…",
    "benefits": ["…"], "limitations": ["…"], "useCases": ["…"], "examples": ["…"]
  },
  "comparison": [{ "id": "Public", "…": "detail fields", "score": 0, "recommended": false }, "…"]
}
```

---

## 7. `POST /api/estimate` (alias: `POST /api/cost/calculate`)

The main cost endpoint required by the problem statement. Returns the full monthly comparison for a 30-day month with compute, storage and transfer separated.

**Request body:**

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `traffic` | number[24] | — | Requests per second for 00:00–23:00, each `0 … 1,000,000`. Aliases: `trafficCurve`, `curve`, `hourlyTraffic`, `requestsPerSecond`, `rps` |
| `template` | string | — | `college-erp` or `food-delivery`. Used when `traffic` is absent. Alias: `trafficTemplate`, `templateId` |
| `users` | integer | `0` | `0 … 10,000,000`; drives the SaaS price |
| `storageGB` | number | `0` | `0 … 1,000,000`; alias `storage` |
| `dataOutGB` | number | `0` | `0 … 1,000,000`; aliases `dataOut`, `transferGB`, `egressGB` |
| `needsOsControl` | boolean | `false` | `true` marks PaaS and SaaS not suitable. Alias `osControl` |
| `dataOnCampus` | boolean | `false` | `true` marks every public cloud option not suitable. Alias `onCampus` |

At least one of `traffic` or `template` is required, otherwise `400 ValidationError`.

```bash
curl -X POST http://localhost:5000/api/estimate \
  -H "Content-Type: application/json" \
  -d '{"users":100,"traffic":[70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70],"storageGB":100,"dataOutGB":50}'
```

**Response `200`** (key fields for the example above):

```json
{
  "currency": "INR",
  "currencySymbol": "₹",
  "rateCardProvider": "ABES Cloud",
  "rateCardVersion": "ABES-Cloud-2026",
  "workload": { "users": 100, "traffic": ["24 numbers"], "template": "custom", "storageGB": 100, "dataOutGB": 50, "needsOsControl": false, "dataOnCampus": false },
  "parameters": { "targetUtilisation": 0.7, "minInstances": 1, "hoursPerDay": 24, "daysPerMonth": 30, "hoursPerMonth": 720, "onPremiseTermMonths": 36 },
  "requirements": { "needsOsControl": false, "dataOnCampus": false, "applied": [] },
  "options": [
    {
      "id": "iaas-ondemand", "name": "On-demand IaaS", "serviceModel": "IaaS",
      "detail": "IaaS VM Small (2 vCPU, 4 GB) - cheapest IaaS size for this workload",
      "pricing": "Rs 4/hour per instance, billed only for the instances needed each hour",
      "suitable": true, "suitabilityReasons": ["…"],
      "computeMonthly": 2880, "storageMonthly": 200, "transferMonthly": 250,
      "totalMonthly": 3330, "dailyCost": 111,
      "breakdown": { "vmSizeId": "iaas-small", "vmSize": "IaaS VM Small", "specs": "2 vCPU, 4 GB", "…": "…" }
    },
    { "id": "iaas-reserved", "name": "Reserved IaaS", "totalMonthly": 2178, "dailyCost": 72.6, "…": "…" },
    { "id": "paas", "name": "PaaS", "totalMonthly": 4770, "dailyCost": 159, "…": "…" },
    { "id": "saas", "name": "SaaS", "totalMonthly": 15450, "dailyCost": 515, "…": "…" },
    { "id": "on-premise", "name": "On-premise", "totalMonthly": 9666.67, "dailyCost": 322.22, "storageMonthly": 0, "transferMonthly": 0, "…": "…" }
  ],
  "iaasSizes": [
    { "id": "iaas-small", "label": "IaaS VM Small", "specs": "2 vCPU, 4 GB", "hourlyRate": 4, "capacityRps": 100, "effectiveCapacityRps": 70,
      "hourlyInstances": ["24 numbers"], "peakInstances": 1, "dailyInstanceHours": 24, "monthlyInstanceHours": 720,
      "onDemandComputeMonthly": 2880, "onDemandTotalMonthly": 3330, "reservedInstances": 1, "reservedComputeMonthly": 1728, "reservedTotalMonthly": 2178 }
  ],
  "summary": {
    "cheapestOverall": { "id": "iaas-reserved", "name": "Reserved IaaS", "serviceModel": "IaaS", "detail": "…", "totalMonthly": 2178, "dailyCost": 72.6, "suitable": true },
    "cheapestSuitable": { "id": "iaas-reserved", "name": "Reserved IaaS", "…": "…", "totalMonthly": 2178, "dailyCost": 72.6, "suitable": true },
    "mostExpensive": { "id": "saas", "name": "SaaS", "totalMonthly": 15450, "…": "…" },
    "note": "…"
  },
  "bonus": {
    "mixedPlan": {
      "suitable": true, "suitabilityReasons": [], "vmSizeId": "iaas-small", "vmSize": "IaaS VM Small", "specs": "2 vCPU, 4 GB",
      "hourlyRate": 4, "reservedHourlyRate": 2.4, "capacityRps": 100, "peakInstances": 1,
      "reservedInstances": 1, "onDemandExtraAtPeak": 0, "reservedMonthly": 1728, "onDemandMonthly": 0,
      "onDemandInstanceHoursMonthly": 0, "computeMonthly": 1728, "storageMonthly": 200, "transferMonthly": 250,
      "totalMonthly": 2178, "dailyCost": 72.6, "savingVsOnDemandMonthly": 1152, "savingVsOnDemandPct": 34.59, "explanation": "…"
    },
    "breakEven": {
      "cloudOptionId": "iaas-reserved", "cloudOptionName": "Reserved IaaS", "cloudMonthly": 2178,
      "onPremiseServers": 1, "onPremiseOneTimeTotal": 240000, "onPremiseUpkeepMonthly": 3000, "onPremiseMonthly": 9666.67,
      "breakEvenMonth": null, "withinTerm": false, "horizonMonths": 36,
      "note": "On-premise never becomes cheaper: its monthly power and upkeep alone is not lower than Reserved IaaS.",
      "series": [{ "month": 0, "onPremiseCumulative": 240000, "cloudCumulative": 0 }, "…"]
    }
  },
  "assumptions": ["…"]
}
```

Notes:

- `options` always has five entries in this order: `iaas-ondemand`, `iaas-reserved`, `paas`, `saas`, `on-premise`. All values are numbers (rupees, rounded to 2 decimals).
- `cheapestSuitable` is the cheapest option **among suitable ones**; it is `null` when no listed option is suitable. `cheapestOverall` is the cheapest option regardless of requirements and must not be presented as suitable when `suitable` is false.
- Requirements: `needsOsControl: true` → PaaS and SaaS suitable = false with reasons; `dataOnCampus: true` → on-demand IaaS, reserved IaaS, PaaS and SaaS suitable = false, on-premise stays suitable. The mixed plan is suitable only when `dataOnCampus` is false.
- `breakEven.breakEvenMonth` is `null` when on-premise monthly upkeep is not below the cloud monthly cost. `withinTerm` is `breakEvenMonth <= 36`. `series` runs from month 0 to `min(120, max(36, breakEvenMonth))`.
- Zero values are valid: `users: 0, storageGB: 0, dataOutGB: 0` with any valid curve returns non-negative costs.

---

## 8. `POST /api/scaling/simulate`

Runs the deterministic 24-hour auto-scaling simulation.

**Request body:**

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `traffic` / `template` | number[24] / string | — | Same rules and aliases as `/api/estimate`; one is required |
| `instanceType` | string | `iaas-small` | `iaas-small`, `iaas-medium`, `iaas-large`, `paas`; aliases `small`, `medium`, `large` |
| `initialInstances` | integer | `minInstances` | Must be within `[minInstances, maxInstances]`; alias `initial` |
| `minInstances` | integer | `1` | `1 … 1000`; alias `min` |
| `maxInstances` | integer | `max(12, minInstances)` | `≤ 1000` and `≥ minInstances`; alias `max` |
| `policy.scaleOutStep` | integer | `0` | `0 … 1000` new instances per hour; `0` = no extra limit. PaaS is always capped at 1/hour |
| `policy.scaleInStep` | integer | `0` | `0 … 1000` instances removed per hour; `0` = no extra limit |
| `policy.cooldownHours` | integer | `0` | `0 … 12` full hours to wait after a scaling event before the next one |

Policy fields are read from `policy.{field}` first and from the top level as a fallback. Validation errors: non-integer values, `minInstances < 1`, `maxInstances > 1000`, `initialInstances` outside `[min, max]`, `maxInstances < minInstances`, steps outside `0…1000`, cooldown outside `0…12`.

```bash
curl -X POST http://localhost:5000/api/scaling/simulate \
  -H "Content-Type: application/json" \
  -d '{"template":"college-erp","instanceType":"iaas-small","initialInstances":1,"minInstances":1,"maxInstances":12}'
```

**Response `200`** (example summary):

```json
{
  "deterministic": true,
  "simulated": true,
  "workload": { "traffic": [12, 8, "… 24 values"], "template": "college-erp" },
  "instanceType": { "id": "iaas-small", "label": "IaaS VM Small (2 vCPU, 4 GB)", "shortLabel": "IaaS Small", "hourlyRate": 4, "capacityRps": 100, "effectiveCapacityRps": 70, "maxStepPerHour": null },
  "policy": {
    "scaleOutStep": 0, "scaleInStep": 0, "cooldownHours": 0,
    "effectiveScaleOutStepPerHour": null, "effectiveScaleInStepPerHour": null, "typeStepLimitPerHour": null,
    "note": "Step value 0 or null means no extra limit beyond the official rules. PaaS is always limited to one instance per hour by the rate card."
  },
  "summary": {
    "fixedProvisioningInstances": 6, "peakNeededInstances": 6, "peakRps": 410, "peakHour": 15, "peakHourLabel": "15:00",
    "initialInstances": 1, "minInstances": 1, "maxInstances": 12,
    "targetUtilisation": 0.7, "scaleUpDelayHours": 1,
    "autoInstanceHours": 67, "neededInstanceHours": 73, "fixedInstanceHours": 144,
    "totalSimulatedCost": 268, "fixedCostDaily": 576, "moneySavedDaily": 308, "moneySavedPct": 53.47,
    "overProvisioningWastePct": 49.31, "slaBreachCount": 5, "scaleOutEventCount": 5, "scaleInEventCount": 5,
    "finalInstances": 1, "peakRunningInstances": 6, "minRunningInstances": 1, "averageRunningInstances": 2.79
  },
  "timeline": [
    {
      "hour": 0, "label": "00:00", "requestsPerSecond": 12, "neededInstances": 1, "desiredInstances": 1,
      "runningInstances": 1, "launchedThisHour": 0, "onlineForNextHour": 1,
      "capacityRps": 100, "targetServeCapacityRps": 70, "cpuUtilisationPct": 12, "targetUtilisationPct": 70,
      "slaBreach": false, "breachCause": null, "scaledOut": false, "scaledIn": false, "scaledInCount": 0,
      "cost": 4, "fixedInstances": 6, "fixedCost": 24
    }
  ],
  "events": [
    { "hour": 7, "hourLabel": "07:00", "type": "scale-out", "fromInstances": 1, "toInstances": 2, "delta": 1,
      "effectiveHour": 8, "effectiveHourLabel": "08:00",
      "reason": "2 instance(s) are needed for 90 req/s, so 1 new instance(s) are launched. They serve traffic only from the next hour (1-hour scale-up delay)." }
  ],
  "slaBreachHours": [
    { "hour": 7, "hourLabel": "07:00", "requestsPerSecond": 90, "neededInstances": 2, "runningInstances": 1,
      "cpuUtilisationPct": 90, "cause": "scale-up-delay",
      "explanation": "2 instance(s) are needed but only 1 are running; new instances serve only from the next hour." }
  ],
  "findings": ["…plain-language observations about this run…"],
  "notes": ["…official rules and limits applied to every run…"]
}
```

Field definitions:

- `timeline` always has 24 entries, hours `0…23` (`label` `"00:00" … "23:00"`). `cpuUtilisationPct = requestsPerSecond ÷ (runningInstances × capacityRps) × 100`.
- `cost = runningInstances × hourlyRate` for that hour; `fixedCost = fixedInstances × hourlyRate`.
- `neededInstances = max(minInstances, ceil(rps ÷ (capacityRps × 0.70)))`, capped by `maxInstances` for running decisions.
- `events[].type` is `"scale-out"` or `"scale-in"`. Scale-out events carry `effectiveHour = hour + 1` (1-hour delay), except when the next hour does not exist. Scale-in takes effect in the same hour.
- `slaBreachHours[].cause` is `"scale-up-delay"` (includes step and cooldown limits) or `"max-instances-cap"`. In `timeline`, the same value is stored as `breachCause`.
- `summary.moneySavedDaily = fixedCostDaily − totalSimulatedCost` (can be negative). `overProvisioningWastePct = (fixedInstanceHours − neededInstanceHours) ÷ fixedInstanceHours × 100`. `moneySavedPct = moneySavedDaily ÷ fixedCostDaily × 100`.

---

## 9. `POST /api/workload/parse`

Rule-based plain-English parser (no AI service, no API key). Fills the workload form; the user reviews the values.

**Request:** `{ "text": "College ERP for 800 students, 100 GB storage, 50 GB data out, needs OS-level control" }` — `text` (alias `description`) is required, 1–2000 characters.

**Response `200`:**

```json
{
  "fields": { "users": 800, "template": "college-erp", "storageGB": 100, "dataOutGB": 50, "needsOsControl": true, "dataOnCampus": null },
  "matched": [
    { "field": "users", "value": 800, "evidence": "800 students" },
    { "field": "storageGB", "value": 100, "evidence": "100 GB storage" },
    { "field": "dataOutGB", "value": 50, "evidence": "50 GB data out" },
    { "field": "needsOsControl", "value": true, "evidence": "OS-level control" },
    { "field": "template", "value": "college-erp", "evidence": "College" }
  ],
  "notes": ["5 field(s) filled from your description. Review and adjust them before you calculate."],
  "text": "College ERP for 800 students, 100 GB storage, 50 GB data out, needs OS-level control"
}
```

Fields that were not recognised are `null` and are left unchanged in the form. Errors: `400` when `text` is empty or too long.

---

## 10. `GET /api/reports?limit=&search=`

Lists saved scenarios, newest first, as summaries.

| Query | Rules |
| --- | --- |
| `limit` | Whole number `1 … 100`, default `50` |
| `search` | String up to 100 characters; case-insensitive match on name or notes |

**Response `200`:**

```json
{
  "total": 2,
  "count": 2,
  "reports": [
    {
      "id": "82c7e112abeede0001ea3993",
      "name": "E2E Food delivery peak capped",
      "notes": "",
      "createdAt": "2026-12-28T07:38:12.000Z",
      "updatedAt": "2026-12-28T07:38:12.000Z",
      "workload": { "users": 2500, "template": "food-delivery", "peakRps": 500, "storageGB": 0, "dataOutGB": 0, "needsOsControl": false, "dataOnCampus": false },
      "cheapestSuitable": { "id": "iaas-ondemand", "name": "On-demand IaaS", "serviceModel": "IaaS", "detail": "…", "totalMonthly": 8880, "dailyCost": 296, "suitable": true },
      "cheapestOverall": { "id": "iaas-ondemand", "name": "On-demand IaaS", "totalMonthly": 8880, "…": "…" },
      "simulation": {
        "instanceType": "iaas-small", "instanceTypeLabel": "IaaS VM Small (2 vCPU, 4 GB)",
        "totalSimulatedCost": 268, "moneySavedDaily": 308, "overProvisioningWastePct": 49.31,
        "slaBreachCount": 5, "scaleOutEventCount": 5, "scaleInEventCount": 5
      }
    }
  ]
}
```

`total` is the count of all matching scenarios; `count` is how many are in this response. `simulation` is `null` for scenarios saved without a simulation.

---

## 11. `POST /api/reports`

Saves a scenario. The server **recomputes** `estimate` (and `simulation` when `simulationInput` is given) from `workload`; any `estimate` or `simulation` sent by the client is ignored.

**Request body:**

| Field | Rules |
| --- | --- |
| `name` | Required string, trimmed, 1–80 characters |
| `notes` | Optional string, trimmed, ≤ 500 characters |
| `workload` | Required object with the same fields as `POST /api/estimate` (`traffic` or `template` required) |
| `simulationInput` | Optional object (`instanceType`, `initialInstances`, `minInstances`, `maxInstances`, `policy`). The traffic of the saved workload is used for the simulation |

```bash
curl -X POST http://localhost:5000/api/reports \
  -H "Content-Type: application/json" \
  -d '{"name":"College ERP baseline","notes":"800 users","workload":{"users":800,"template":"college-erp","storageGB":100,"dataOutGB":50}}'
```

**Response `201`:**

```json
{
  "id": "9bdec8492f998293d9cecd8d",
  "sharePath": "/scenario/9bdec8492f998293d9cecd8d",
  "scenario": {
    "id": "9bdec8492f998293d9cecd8d",
    "name": "College ERP baseline",
    "notes": "800 users",
    "workload": { "users": 800, "traffic": ["…24 numbers…"], "template": "college-erp", "storageGB": 100, "dataOutGB": 50, "needsOsControl": false, "dataOnCampus": false },
    "estimate": { "…the full estimate object from POST /api/estimate…": true },
    "simulation": null,
    "simulationInput": null,
    "createdAt": "2026-12-28T07:35:10.000Z",
    "updatedAt": "2026-12-28T07:35:10.000Z"
  }
}
```

The frontend builds the share URL as `window.location.origin + sharePath`, for example `https://cloudwise.vercel.app/scenario/9bdec8492f998293d9cecd8d`.

---

## 12. `GET /api/reports/:id`

Returns the full stored scenario (same `scenario` object as above, without the wrapper). `:id` must be 24 hex characters.

- `200` with the scenario.
- `404 { "success": false, "error": "NotFound", "message": "Scenario not found." }` for a malformed or unknown ID, or a deleted scenario.

---

## 13. `DELETE /api/reports/:id`

Deletes a scenario. The share link stops working immediately.

```json
{ "success": true, "deleted": true, "id": "9bdec8492f998293d9cecd8d" }
```

`404 NotFound` when the scenario does not exist.

---

## 14. `GET /api/reports/:id/export?format=pdf|csv`

Streams a downloadable report for one saved scenario. `format` defaults to `pdf`; any other value returns `400 ValidationError`.

| Format | Response |
| --- | --- |
| `pdf` | `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="cloudwise-scenario-<id>.pdf"`. Built with PDFKit and Noto Sans (₹ glyph supported): scenario details, cost breakdown, bonus features, assumptions, and the 24-hour timeline with events and SLA breaches when a simulation exists |
| `csv` | `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="cloudwise-scenario-<id>.csv"`, UTF-8 BOM (`\uFEFF`) so Excel shows ₹ correctly |

```bash
curl -o scenario.pdf "http://localhost:5000/api/reports/9bdec8492f998293d9cecd8d/export?format=pdf"
curl -o scenario.csv "http://localhost:5000/api/reports/9bdec8492f998293d9cecd8d/export?format=csv"
```

`404 NotFound` when the scenario does not exist.

---

## 15. `GET /api/reports/export?format=csv`

Downloads a single CSV summary of every saved scenario (up to 100, newest first). Only `format=csv` is supported; any other value returns `400 ValidationError`.

---

## Quick self-test with curl

Run these after starting the server (`cd server && npm start`):

```bash
# 1. Health: expect roll_no, problem 2, commit
curl -s http://localhost:5000/health

# 2. Official rate card
curl -s http://localhost:5000/api/rates

# 3. Advisor: PaaS wins for a web app built by a small team that wants to focus on code
curl -s -X POST http://localhost:5000/api/advisor/service-model -H "Content-Type: application/json" \
  -d '{"appType":"web-app","control":"medium","expertise":"medium","budget":"low","maintenance":"shared","scalability":"high","customization":"medium","infraPreference":"code"}'

# 4. Cost: flat 70 req/s -> on-demand IaaS 3330, reserved IaaS 2178, PaaS 4770, SaaS 15450, on-premise 9666.67
curl -s -X POST http://localhost:5000/api/estimate -H "Content-Type: application/json" \
  -d '{"users":100,"traffic":[70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70,70],"storageGB":100,"dataOutGB":50}'

# 5. Simulation: College ERP, Small VM, start at 1 instance -> cost 268, saved 308, 5 breach hours
curl -s -X POST http://localhost:5000/api/scaling/simulate -H "Content-Type: application/json" \
  -d '{"template":"college-erp","instanceType":"iaas-small","initialInstances":1,"minInstances":1,"maxInstances":12}'

# 6. Validation error: expect 400 with details
curl -s -X POST http://localhost:5000/api/estimate -H "Content-Type: application/json" -d '{"users":10}'

# 7. Invalid JSON: expect 400 InvalidJson
curl -s -X POST http://localhost:5000/api/estimate -H "Content-Type: application/json" -d '{bad json'
```
