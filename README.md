# PulseOps — Service Health & Incident Tracker

PulseOps is a MERN app that watches your web services. You register a service (name, URL, check interval). A background scheduler checks it, and after repeated failures PulseOps opens an **incident**. When the service recovers the incident is closed and its duration is recorded. A React dashboard shows what is up, what is down, uptime and incident history.

Built for the Frigga Cloud Labs Software Developer Intern assessment.

## Screenshots

| Dashboard | Service detail + incidents | Tests |
| --- | --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Detail](docs/screenshots/detail.png) | ![Tests](docs/screenshots/tests.png) |

## Features

- Register, list, view and delete monitored services (with validation).
- Scheduler checks each service on its own interval (30 s to 1 h), with a 5 s timeout and a 1 MB response cap.
- Incident logic: after N consecutive failures (default 2) **one** incident opens. It resolves on recovery and stores `durationMs`. A database partial unique index guarantees at most one open incident per service.
- Dashboard: summary cards (total, up, down, open incidents), service table, 24 h uptime, last response time, add-service form, auto-refresh every 15 s.
- Service detail page: recent checks plus open and resolved incidents.
- SSRF protection (see below).
- Consistent error format: `{ "error": { "message": "...", "details": [...] } }`.

## Tech stack

- **Database:** MongoDB Atlas, Mongoose 8
- **Backend:** Node 22, Express 4, Zod (validation), dotenv
- **Frontend:** React 18, Vite 5, react-router-dom, plain CSS
- **Tests:** Jest, Supertest, mongodb-memory-server
- **Quality:** ESLint + Prettier on both server and client

## Architecture

```mermaid
flowchart LR
  UI[React dashboard] -->|/api proxy| API[Express API]
  API --> Routes --> Validators[Zod validators] --> Controllers --> Models[(MongoDB)]
  Scheduler[Scheduler every 15s] --> Checker[Checker: SSRF-safe HTTP check]
  Checker --> Incidents[incidentService: open / resolve]
  Incidents --> Models
  Scheduler --> Models
```

The server is layered: `routes → validators/middleware → controllers → services → models`.

- `app.js` only builds the Express app (so tests can import it without starting a server). `server.js` connects to the database, starts the scheduler and listens.
- Central error handler maps malformed JSON, duplicate keys (409), bad ids and validation errors to clean responses. `asyncHandler` forwards async errors.
- The HTTP client used by the checker is injectable, so tests never touch the network.

More detail: [ARCHITECTURE.md](ARCHITECTURE.md).

### API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness check |
| POST | `/api/services` | Register a service |
| GET | `/api/services` | List services (with `uptime24h`) |
| GET | `/api/services/:id` | One service |
| DELETE | `/api/services/:id` | Delete a service and its checks and incidents |
| GET | `/api/services/:id/checks?limit=50` | Recent checks |
| GET | `/api/incidents?status=open\|resolved` | Incidents |
| GET | `/api/dashboard/summary` | Counts for the dashboard |

### SSRF protection

A monitoring tool makes requests to user-supplied URLs, so it must not be usable to probe internal networks.

- At registration: only `http`/`https`, no credentials in the URL, and `localhost` / private / loopback / link-local addresses are rejected.
- At check time: a custom DNS lookup validates the **resolved** IP, which defends against a public hostname that points to a private address.
- Redirects are not followed.
- `ALLOW_PRIVATE_TARGETS=true` is a dev-only switch for local demos. It defaults to `false`.

## Setup and run

Requirements: Node 22, a MongoDB connection string (a free MongoDB Atlas M0 cluster works).

```bash
git clone https://github.com/Amarnadh-ind/pulseops.git
cd pulseops

# server
cd server
npm install
cp .env.example .env      # then put your own MONGODB_URI in .env (never commit it)
npm run dev               # API on http://localhost:5000

# client (second terminal)
cd client
npm install
npm run dev               # dashboard on http://localhost:5173
```

On Windows PowerShell use `copy .env.example .env` instead of `cp`.

### Environment variables (server/.env)

| Name | Default | Meaning |
| --- | --- | --- |
| `PORT` | 5000 | API port |
| `MONGODB_URI` | — | MongoDB connection string (required) |
| `ALLOW_PRIVATE_TARGETS` | false | Dev only: allow localhost/private targets |
| `FAILURE_THRESHOLD` | 2 | Consecutive failures before an incident opens |
| `CHECK_TICK_SECONDS` | 15 | How often the scheduler looks for due checks |

### Tests

```bash
cd server
npm test        # 71 tests, uses an in-memory MongoDB, no real database or network needed
npm run lint
```

The first `npm test` downloads a small MongoDB binary for the in-memory database.

Test coverage: service registration and validation, duplicate handling, SSRF rejection and `isPrivateIp`, checker outcomes (success, 500, timeout, connection refused, redirect not followed), incident open / no-duplicate / recovery, uptime and dashboard summary, bad and unknown ids, cascade delete.

## AI development experience

I used AI tools for this project and I want to be clear about how:

- **Code0 (VS Code extension)** was the main coding tool. I gave it phased, plan-first tasks: backend skeleton, monitoring core (checker, incidents, scheduler), the React dashboard, and the test suite. I approved each plan before it wrote code. Five of these sessions are documented honestly in [docs/CODE0_LOG.md](docs/CODE0_LOG.md), including where it was wrong.
- **Claude (chat assistant)** was used for planning (the architecture document), for reviewing Code0's output, and for debugging. Bugs it found in review were fixed by Claude editing my files directly, and I re-ran the checks and tests myself.
- Every phase was checked by running it myself: PowerShell requests against the real database, a live down-and-recovery demo, the browser dashboard, and the automated tests.

## Code0 tasks (summary)

Full detail (task, how Code0 helped, what I verified, outcome) is in [docs/CODE0_LOG.md](docs/CODE0_LOG.md).

1. Review and tighten the architecture plan.
2. Phase 1: backend skeleton and service API.
3. Phase 2: checker, incident state machine, scheduler.
4. Phase 4: React dashboard.
5. Phase 3: automated test suite.

## Known limitations

- The scheduler runs inside the API process (single instance). Running several API instances would duplicate checks; a real deployment would need a job queue or a lock.
- Checks are stored forever. There is no retention or cleanup job (a MongoDB TTL index would fix this).
- No authentication or multi-user support: every visitor sees every service.
- Only HTTP/HTTPS checks, with no custom headers, expected status codes or body assertions.
- No alert notifications (email, Slack); incidents are only visible on the dashboard.
- The checker's up-front private-IP check does not handle bracketed IPv6 addresses such as `[::1]`. Registration already rejects those URLs, so it only matters if a record is inserted directly into the database. The fix is to strip the brackets before the check.
- The dashboard refreshes by polling every 15 s, not by live push.
- Not deployed; run locally with your own MongoDB.
