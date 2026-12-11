# PulseOps: Architecture

A small MERN app that monitors websites/APIs, detects downtime, opens and closes incidents automatically, and shows uptime on a dashboard.

Scope: MVP built in about 20 hours. Anything marked COULD is skipped unless time is left.

---

## 1. What the app does (user workflows)

1. **Register a service**: user enters a name, URL and check interval.
2. **Automatic checks**: the server checks every registered service on schedule and stores the result.
3. **Dashboard**: shows total, up, down services, uptime %, last response time.
4. **Failure to recovery**: service goes down, an incident opens once, service comes back, the incident resolves with its duration.
5. **Details**: user opens a service to see its recent checks and incidents.

## 2. Tech stack

| Layer | Tech | Why |
|---|---|---|
| Database | MongoDB Atlas + Mongoose | Free tier, no local install |
| Backend | Node 22 + Express | Required by the task |
| Validation | Zod | Short, readable request validation |
| Frontend | React + Vite | Required by the task, fast setup |
| Tests | Jest + Supertest + mongodb-memory-server | API tests with a throwaway database |
| Quality | ESLint + Prettier | Consistent code |
| Scheduler | `setInterval` tick (no extra library) | Fewer dependencies, easy to explain |

Not in v1: login/auth, TypeScript, Redis, queues, email alerts, charts.

## 3. System overview

```mermaid
flowchart LR
  UI[React dashboard] -->|REST /api| API[Express API]
  API --> DB[(MongoDB)]
  SCH[Scheduler tick every 15s] --> CHK[Checker]
  CHK -->|HTTP request, SSRF-safe| TARGET[Monitored website]
  CHK --> INC[Incident logic]
  INC --> DB
  CHK --> DB
```

## 4. Folder structure

```
pulseops/
├── ARCHITECTURE.md
├── README.md
├── docs/
│   └── CODE0_LOG.md          # filled in by me, after each real Code0 session
├── server/
│   ├── package.json
│   ├── .env.example
│   ├── src/
│   │   ├── server.js         # connects DB, starts scheduler, listens on a port
│   │   ├── app.js            # builds the Express app (no listen, so tests can import it)
│   │   ├── config/           # env.js (reads .env), db.js (Mongo connection)
│   │   ├── models/           # Service.js, Check.js, Incident.js
│   │   ├── routes/           # URL paths only, no logic
│   │   ├── controllers/      # read request, call services, send response
│   │   ├── services/         # business logic: checker, incident, scheduler, uptime
│   │   ├── validators/       # Zod schemas
│   │   ├── middleware/       # validate.js, notFound.js, errorHandler.js
│   │   └── utils/            # ssrf.js, AppError.js
│   └── tests/
└── client/
    └── src/
        ├── api/              # all fetch calls live here
        ├── components/       # SummaryCards, ServiceTable, ServiceForm, StatusBadge,
        │                     # IncidentList, Loading, ErrorMessage
        ├── pages/            # Dashboard.jsx, ServiceDetail.jsx
        └── App.jsx
```

One-line rule: **routes** say where, **controllers** handle the request, **services** hold the logic, **models** talk to the database.

## 5. Database models

**Service**

| Field | Type | Notes |
|---|---|---|
| name | String | required, 1 to 60 chars |
| url | String | required, **unique**, http/https only |
| intervalSeconds | Number | default 60, min 30, max 3600 |
| status | String | `unknown` / `up` / `down`, default `unknown` |
| consecutiveFailures | Number | default 0 |
| lastCheckedAt | Date | null until first check |
| lastResponseTimeMs | Number | |
| createdAt, updatedAt | Date | Mongoose timestamps |

**Check** (one row per health check)

| Field | Type | Notes |
|---|---|---|
| serviceId | ObjectId | ref Service |
| ok | Boolean | |
| statusCode | Number or null | null on timeout/network error |
| responseTimeMs | Number or null | |
| error | String or null | e.g. `timeout`, `ECONNREFUSED` |
| checkedAt | Date | |

Index: `{ serviceId: 1, checkedAt: -1 }`

**Incident**

| Field | Type | Notes |
|---|---|---|
| serviceId | ObjectId | ref Service |
| status | String | `open` / `resolved` |
| startedAt | Date | |
| resolvedAt | Date or null | |
| durationMs | Number or null | set on resolve |
| reason | String | last error or status code |

Index: **partial unique index** on `{ serviceId: 1 }` with `partialFilterExpression: { status: 'open' }`.
This lets the database itself refuse a second open incident for the same service, even if the code has a bug.

## 6. API

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/health` | 200 `{ status: "ok" }` | |
| POST | `/api/services` | 201 service | 400 validation or blocked URL, 409 duplicate URL |
| GET | `/api/services` | 200 list with `status`, `uptime24h`, `lastResponseTimeMs` | |
| GET | `/api/services/:id` | 200 service | 400 bad id, 404 |
| DELETE | `/api/services/:id` | 204 (also deletes its checks and incidents) | 400, 404 |
| GET | `/api/services/:id/checks?limit=50` | 200 list | 400, 404 |
| GET | `/api/incidents?status=open` | 200 list | 400 |
| GET | `/api/dashboard/summary` | 200 `{ total, up, down, unknown, openIncidents }` | |

Every error uses one JSON shape: `{ "error": { "message": "...", "details": [...] } }`.
COULD: `PUT /api/services/:id` (edit).

## 7. Monitoring logic

**Scheduler.** Every 15 seconds one tick runs. It finds services that are due (`lastCheckedAt` is empty, or `lastCheckedAt + intervalSeconds` is in the past) and checks them. A simple `isRunning` flag stops a slow tick from overlapping the next one.

**What counts as a failed check.** A check passes if the response status is below 400. It fails on 4xx, 5xx, timeout (5 seconds) or a network error.

**Incident state machine** (runs after every check):

```
check failed:
  consecutiveFailures += 1
  if consecutiveFailures >= FAILURE_THRESHOLD (default 2) and no open incident:
      create Incident(status=open); service.status = down
      (if the database says duplicate, ignore it: another tick already opened it)

check passed:
  consecutiveFailures = 0
  if an open incident exists:
      status = resolved; resolvedAt = now; durationMs = resolvedAt - startedAt
  service.status = up
```

Requiring 2 failures in a row avoids opening an incident for one random blip.

**Uptime %** = passed checks / total checks in the last 24 hours, rounded to 1 decimal. Services with no checks show "n/a".

## 8. Security: SSRF protection

The server makes requests to URLs that users type in, so a user could try to make it call internal addresses (`localhost`, `192.168.x.x`, `169.254.169.254` cloud metadata). Defences:

1. **On registration:** only `http`/`https`, no username/password in the URL, reject obvious `localhost`.
2. **At check time:** the HTTP request uses a custom DNS `lookup` function that rejects private, loopback, link-local and metadata IP addresses. This checks the **real IP being connected to**, which also blocks tricks where a domain name points to a private IP.
3. **Redirects are not followed.** A redirect is treated as a normal response (3xx = ok).
4. **Timeout of 5 seconds** and a cap on response size read.
5. **Dev flag:** `ALLOW_PRIVATE_TARGETS=false` by default. Set it to `true` only on my own machine so I can run a tiny local server for the demo.

## 9. Frontend

- **Dashboard page:** summary cards (total, up, down, open incidents), service table (name, status badge, uptime %, response time, delete button), "Add service" form, auto-refresh every 15 seconds.
- **Service detail page:** recent checks and the incident list for one service.
- Every page handles **loading, empty and error** states. All API calls live in `client/src/api/`.

## 10. Tests

The checker is passed in as a parameter, so tests use a fake one and never touch the internet.

1. Register a valid service returns 201 and the document exists in the database.
2. Invalid URL returns 400.
3. Private/localhost URL returns 400 when the dev flag is off.
4. Duplicate URL returns 409.
5. One failed check does **not** open an incident.
6. Two failed checks in a row open exactly **one** incident.
7. A further failed check does **not** create a second incident.
8. Recovery resolves the incident and stores `durationMs`.
9. Uptime percentage is calculated correctly.

Plus a manual test checklist for the full demo (see section 12).

## 11. Build order (about 20 hours)

| # | Phase | Done when | Commit message |
|---|---|---|---|
| 1 | Backend skeleton: config, models, validation, error handler, `/health`, service CRUD | A service saves in Atlas and bad input gives clean errors | `feat: backend skeleton and service API` |
| 2 | Monitoring core: SSRF-safe checker, scheduler, incident logic, checks/incidents/summary endpoints | A down service opens one incident, recovery closes it | `feat: monitoring and incident lifecycle` |
| 3 | Tests (section 10) | `npm test` passes | `test: api and incident tests` |
| 4 | React dashboard | The full lifecycle is visible in the browser | `feat: react dashboard` |
| 5 | README, screenshots, Code0 log, known limitations | A friend can follow the README from scratch | `docs: readme and code0 log` |
| 6 | Only if time is left: Dockerfile, GitHub Actions (lint + test) | CI is green | `chore: docker and ci` |

If time runs short, cut in this order: Docker/CI, service detail page, delete button. Never cut incident logic or tests.

## 12. Manual demo checklist (the failure-to-recovery lifecycle)

1. Run a tiny local server on port 4000 (`ALLOW_PRIVATE_TARGETS=true`).
2. Register `http://localhost:4000` in PulseOps. Status becomes **up**.
3. Stop the local server. After about 2 checks the status becomes **down** and **one** incident opens.
4. Wait for more checks. Confirm still only one open incident.
5. Start the server again. Status returns to **up**, the incident resolves, duration is shown.

## 13. Known limitations (fill in honestly at the end)

- No authentication: anyone with access can add or delete services.
- Single server instance only: running two copies would run duplicate checks.
- No alerts (email, Slack).
- Redirects are not followed.
- (Add real bugs and gaps I find while testing.)
