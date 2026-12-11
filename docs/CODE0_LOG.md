# Code0 usage log

Five real Code0 sessions from building PulseOps (10-11 Dec 2026). Each entry has: the task, how Code0 helped, what I verified myself, and the outcome.

I also used a separate chat assistant (Claude) to plan and to review Code0's output. Where a bug was found that way, the entry says so.

---

## 1. Review and tighten the architecture plan

**Task:** I wrote `ARCHITECTURE.md` (workflows, schemas, API, monitoring logic, SSRF design, test list). I asked Code0 to read it and list risks before any code was written.

**How Code0 helped:** It listed about 11 risks and gaps. I accepted these into the plan: a `.gitignore` for `.env`, a separate `/health` route, explicit error mappings (duplicate key, bad id, malformed JSON), lint/format configs, and a concrete test list.

**What I verified:** I read each suggestion against the architecture and only kept the ones that matched the assessment requirements (validation, error handling, testing, known limitations). I also set a rule that the tool must never open or create a real `.env` file.

**Outcome:** The plan became the contract for the later phases. Every later Code0 task started with "read ARCHITECTURE.md first".

---

## 2. Phase 1: backend skeleton and service API

**Task:** Build the Express + Mongoose backend: models, Zod validation, central error handler, service CRUD, SSRF check at registration. Plan first, wait for my approval.

**How Code0 helped:** It produced the folder structure, models (including the partial unique index for one open incident per service), routes, controllers, validators and middleware in one pass.

**Where Code0 was wrong:** Its summary said the dotfiles (`.gitignore`, `.env.example`, lint configs) were created. They had not been: the tool had blocked those writes because the folder was not yet a recognised repo. A review of the code also found real bugs: both `app.js` and `server.js` called `listen()`, async controller errors were not forwarded to the error handler, the validation middleware was never attached to the routes, the SSRF validator was never called, `192.168.x.x` was not blocked, a missing import, error handlers registered in the wrong order, and a duplicate index.

**What I verified:** I checked the files on disk instead of trusting the summary, which is how the missing dotfiles showed up. The chat assistant ran a set of automated request checks against the fixed code, and `npm run lint` passed. I then ran the PowerShell test myself against the real Atlas database. All 11 checks gave the expected result: health 200, create 201, duplicate 409, bad URL 400, `localhost` 400, bad id 400, delete 204, get-after-delete 404. I also confirmed `.env` was ignored by git before the first push.

**Outcome:** Working API, pushed to GitHub. The bugs above were found by review and testing. The chat assistant (Claude) edited my files to fix them, not Code0, and I re-ran the checks myself afterwards.

---

## 3. Phase 2: checker, incident state machine, scheduler

**Task:** Add the monitoring core: an SSRF-safe HTTP checker with an injectable client, incident open/resolve logic, a scheduler, and the incidents and dashboard endpoints.

**How Code0 helped:** It wrote `checker.js`, `incidentService.js`, `scheduler.js`, the new controllers and routes, and the new config values. Its plan stayed within the approved commands.

**Where Code0 was wrong:** Its first lint run failed, and its DNS-lookup hook for SSRF crashed the whole server on Node 22 with `TypeError: ip.toLowerCase is not a function`, because Node 22 passes an array of addresses to a custom `lookup`. The code had been written for the single-address form.

**What I verified:** The chat assistant tested the checker against blocked targets (`localhost`, `127.0.0.1`, the cloud metadata address `169.254.169.254`), a 200, a 500, a redirect (not followed), a refused connection, and a hanging server (timed out at about 5 s). That is how the crash was found. After the fix I ran a live demo myself on the real database: a fake site went from up, to down with exactly one open incident, back to up with the incident resolved and `durationMs: 90081`. I then set `ALLOW_PRIVATE_TARGETS` back to `false`.

**Outcome:** Failure threshold, single incident, and recovery all work end to end. The Node 22 crash was fixed before the merge (by the chat assistant editing my files, not by Code0).

---

## 4. Phase 4: React dashboard

**Task:** Build the client with React + Vite and plain CSS: summary cards, service table, add-service form, service detail page, loading / empty / error states, 15 s auto-refresh, responsive layout. Do not touch `server/`.

**How Code0 helped:** It created the whole `client/` app: API layer with shared error handling, pages, reusable components, styles and lint config. It asked for permission before running `npm install`.

**What I verified:** I ran `npm run build` and `npm run lint` (both passed), checked `git status` to confirm nothing under `server/` changed, then opened the app in the browser against the real API. I added a service through the form (Google), watched it go from unknown to up, and opened the detail page to check the check history and the incident list.

**Outcome:** Working dashboard, merged. It also showed the SSRF protection live: the old localhost demo service turned "Down" with the reason "Blocked private or loopback address".

---

## 5. Phase 3: automated tests

**Task:** Write Jest + Supertest tests using an in-memory MongoDB and the injectable HTTP client, covering registration, SSRF, the checker, incidents, uptime and routes. Only add files under `server/tests` and `server/package.json`.

**How Code0 helped:** It wrote 6 test suites (68 tests at that point) and a fake HTTP client helper. It also reported three weaknesses in the source code and deliberately did not change them.

**Where Code0 was wrong:** Its own end-of-task check failed because it ran `npm test` from the wrong folder (the repo root has no `package.json`), so the task was flagged as not committed. The tests themselves were fine. Its first lint run also flagged two Prettier formatting problems, which it fixed.

**What I verified:** I ran `npm test` and `npm run lint` in `server/` myself and got 6 of 6 suites and 68 of 68 tests passing, with lint clean. `git status` showed only `server/package.json` and `server/tests/` changed, with nothing in `server/src`.

**Outcome:** Merged to `main`. Afterwards I had two of the three weaknesses Code0 reported fixed (the full `fe80::/10` range, and a clean `id` in the checks response) and added tests for them, which brought the suite to 71 tests. The third (a bracketed IPv6 address such as `[::1]` skips the checker's up-front private-IP check) is listed under Known Limitations in the README.
