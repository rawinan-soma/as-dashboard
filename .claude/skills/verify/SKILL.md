---
name: verify
description: Drive the as-dashboard SvelteKit web app (arsenic map dashboard, sign-in and its admin pages) in a real headless Chromium through Playwright, and capture screenshots, a trace and asserted facts as proof. Use to prove a change to the map, sign-in or the session guard, the admin import, users, setup-link or audit pages, the admin guard or the first-admin server command works for a user, not only in unit tests, that a change survives a server restart, or that the production image and Compose project (compose.yaml) start, migrate and serve the app as on the server.
---

# Verify as-dashboard

as-dashboard is one SvelteKit app. Its user surface is the web UI: the sign-in page at `/login`, the map dashboard at `/`, the admin pages under `/admin` (import, users, audit), and the password setup page at `/setup/<token>`. This skill starts the app's own dev server, the built server, or the production Compose project, drives it with Playwright scripts, and keeps the evidence.

All commands run from the repository root. Scripts live in `.claude/skills/verify/scripts/`, journeys in `.claude/skills/verify/journeys/`, and the feature map in `.claude/skills/verify/features/`. Read [features/README.md](features/README.md) before driving a feature.

## Facts that shape every run

- Every page needs a session (#27). `database.mjs create` gives two seed users the made-up passwords in `scripts/accounts.mjs`: the admin `admin@dev.local` and the viewer `pimchanok.s@sso-mcr.example`. `drive.mjs` signs in through `/login` as the journey's `role` (`admin` or `viewer`) once per launch and saves the browser state to `.verify/run/<port>/<role>.json`; a journey with `role = 'none'` runs without a session. One instance serves every role.
- Imports, the audit log, the users and their setup links live in PostgreSQL. Each launch gets its own database, `as_dashboard_verify_<port>`, on the development PostgreSQL from `compose.dev.yaml`: `launch.sh` creates it fresh, runs the real migration (`pnpm db:migrate`) and seed (`pnpm db:seed`) commands on it, and starts the server with `DATABASE_URL` pointing at it. `stop.sh` drops it. So a fresh launch starts from the made-up seed data (the district and the 10 users) and an empty audit log, and relaunching is the reset. `restart.sh` restarts the server on the same database, which is how a journey proves a change survives a restart. Sessions live in that database too, so a saved sign-in survives a restart. `scripts/database.mjs` does the database work and refuses any server that is not on this machine. Never point a run at a shared database.
- The development PostgreSQL must be up first: `docker compose -f compose.dev.yaml up -d --wait`, with `.env` copied from `.env.example`. A `--compose` launch needs only `.env`, because it brings its own database.
- Every request carries a made-up client IP in `cf-connecting-ip` (`drive.mjs` sets it on every context, the sign-in context too). The dev server ignores the header and sees `127.0.0.1`. `launch.sh <port> --built` runs the built app (adapter-node) with `ADDRESS_HEADER=cf-connecting-ip` instead, and `BODY_SIZE_LIMIT=12M` instead, as production does, so the throttle (FR-04) counts per header IP. `--compose` runs the production image with the same settings from `compose.yaml`. A journey that needs them exports `launch = ['built', 'compose']`, and `drive.mjs` refuses to run it on a dev instance.
- The throttle's counts live in the server's memory (TD-08). A restart or a relaunch resets them.
- Vite 8 allows one dev server per checkout. One instance serves every role; use a second git worktree for a second instance.
- The browser viewport is 1280 by 800, the narrowest screen the app supports (NFR-13).
- Map tiles come from openstreetmap.org. The driver aborts those requests, so a run never calls an outside service. The map shows markers on a grey background.
- Playwright (the `@playwright/test` devDependency, which the CI suite in `tests/e2e/` uses too) needs its headless Chromium once per machine: `pnpm exec playwright install chromium-headless-shell`. It goes to `~/.cache/ms-playwright`.

## Launch

```sh
pnpm install
.claude/skills/verify/scripts/launch.sh 5301
```

It creates the launch's database, starts `pnpm exec vite dev --port 5301 --strictPort --host 127.0.0.1` in its own session and waits until `GET /login` renders the sign-in page. Ready prints `READY http://127.0.0.1:5301 mode=dev pid=<session id> log=.verify/run/5301/log`.

```sh
.claude/skills/verify/scripts/launch.sh 5301 --built
```

```sh
.claude/skills/verify/scripts/launch.sh 5301 --no-users
```

```sh
.claude/skills/verify/scripts/launch.sh 5301 --compose
```

`--no-users` deletes every user after the seed, as on a fresh install, so the `first-admin` journey can create the first admin with the server command. Only that journey runs on it, and it runs only there (`drive.mjs` checks `.verify/run/<port>/users`). It combines with `--built` and `--compose`.

`--built` runs `pnpm build` (output in `build/`, log in `.verify/run/<port>/build-log`) and starts `node build` with `PORT`, `HOST=127.0.0.1`, `ORIGIN=http://127.0.0.1:<port>` and `ADDRESS_HEADER=cf-connecting-ip`. It does not reload source: relaunch after a change. Every journey runs on it. It refuses when this checkout already runs an instance or the port belongs to someone else. Run state goes to `.verify/run/<port>/` (pid, log, database URL, the HEAD it started from, and the saved sign-ins).

`--compose` runs the production Compose file, `compose.yaml`, under its own project name, `as-dashboard-verify-<port>`, with [`compose.verify.yaml`](compose.verify.yaml) laid over it. That override builds the image from the checkout, where production pulls the GHCR tag `compose.yaml` names, and publishes the app on `127.0.0.1:<port>` and the database on a free `127.0.0.1` port; `compose.yaml` itself publishes nothing (NFR-03). It writes made-up passwords and `ORIGIN=http://127.0.0.1:<port>` to `.verify/run/<port>/compose.env`, runs `docker compose up -d --build --wait app`, which builds the image `as-dashboard:verify-<port>` from the checkout (it stays on this machine and is never pushed) and starts db, migrate and app but not cloudflared, and is ready when that returns with the app healthy. It then runs the seed (`database.mjs seed`) against the project's database through its published port. With `--no-users` it skips the seed, so the database is exactly what migrate left: a fresh install with no data and no user. The image holds the HEAD it was built from: relaunch after a change. Every journey runs on it. `.verify/run/<port>/log` holds the `docker compose up` output; `drive.mjs` gives journeys the app container's log through `serverLog()`.

## Restart

```sh
.claude/skills/verify/scripts/restart.sh 5301
```

It kills the server session `launch.sh` started (on a `--compose` launch, it stops the app container), waits for the port to close, and runs `launch.sh <port> --keep-database`, which starts the server again on the launch's existing database instead of a fresh one, in the mode it was launched with. It prints the new `READY` line with a new session id.

## Doctor

```sh
.claude/skills/verify/scripts/doctor.sh 5301
```

Read-only. It checks that the session is alive, that the server's `DATABASE_URL` names this launch's own database, that a built server has `ADDRESS_HEADER=cf-connecting-ip`, that the port's listener is in our session, that `/login` renders, and that `GET /admin/users` without a session answers 303 to `/login`. On a `--compose` launch it checks instead that db is healthy, migrate exited 0, the app container is healthy with `ADDRESS_HEADER=cf-connecting-ip`, the port is that container's published port on 127.0.0.1, `compose.yaml` publishes no port, and the same two requests. It warns when HEAD moved since launch. Run it first whenever anything looks off. It ends with `HEALTHY` or a `FAIL` line naming the broken check.

## Drive

```sh
node .claude/skills/verify/scripts/drive.mjs 5301 <journey> [--headed]
```

Journeys (each signs in as its role; `none` has no session):

| Journey       | Role   | Proves                                                                              |
| ------------- | ------ | ----------------------------------------------------------------------------------- |
| `sign-in`     | none   | no session: a page goes to `/login` and an admin action and endpoint answer 401; a wrong password and an unknown email get one refusal; the right password lands on the map; a tampered cookie goes back to `/login` |
| `map`         | viewer | the map shows markers and a layer checkbox removes that kind's markers; the ระบบประปา, น้ำดื่ม and ผลิตผลทางการเกษตร layers each show alone, and one place of each opens with its history and threshold source |
| `admin-guard` | viewer | every admin page, a form action and an endpoint answer 403, also through `/%61dmin` |
| `users`       | admin  | add a user, read the setup link, set a password through it, the link is used up     |
| `import`      | admin  | upload a valid xlsx, confirm, the stored file equals the upload, the map changes; one total result of 0.25 mg/kg gets its status by produce group; the audit entry shows a long file name and all seven kinds |
| `audit`       | admin  | a role change appears as the newest audit entry and the earlier entries stay        |
| `users-changes` | admin | add a user, issue a link, remove a user, change a role, edit a name and agency (fresh launch) |
| `users-kept`  | admin  | after `users-changes` and `restart.sh`: every change is still there, with one audit entry each and none for the edit |
| `first-admin` | none   | (`--no-users` only) the server command creates the first admin and prints a link on stdout only, refuses a second new email, prints a new link for that admin that replaces the first; the admin sets a password through it, signs in, sees one user on the Users page and an empty audit log |
| `upgrade-before` | admin | (`upgrade-check.sh` only) on the old version: import the file made by the old version's code |
| `upgrade-after` | none  | (`upgrade-check.sh` only) on the upgraded app: a session and a password from before still work; the kinds the old version lacked import and show on the map; the original stored before is byte-identical, imports again, and leaves the new kinds as they were |
| `big-upload`  | admin  | (`--built` or `--compose`) a valid 10 MB file passes the check and is imported, and the stored file is the 10 MB upload |
| `throttle`    | none   | (`--built` or `--compose`) the 5th wrong password from IP A gives the throttled refusal with 15 minutes; the right password from A is still refused; from IP B the same account gets the usual refusal and signs in; the log holds nothing typed |
| `throttle-ipv6` | none   | (`--built` or `--compose`) wrong passwords from five addresses in one fresh IPv6 /64, each spelled differently: the 5th gives the throttled refusal with 15 minutes; the right password from a sixth address in that /64 is still refused; from the next /64 the same account gets the usual refusal and signs in; the log holds nothing typed |
| `throttle-queue` | none | (`--built` or `--compose`) 18 wrong passwords posted at once from one IP: the queue turns some away with the throttled refusal and 1 minute, and those count no failure, so that IP is blocked only at its 20th checked failure; another IP signs in; the log holds nothing typed |

A journey is a module in `journeys/` that exports `role` (`admin`, `viewer` or `none`) and `run({ page, context, base, evidence, run, open, step, note })`, where `run` is the launch's `.verify/run/<port>` folder (its `log` is the server log). Optionally it exports `expectedConsole`, a RegExp for browser errors its path causes on purpose, and `launch`, the modes it needs, such as `['built', 'compose']`. `run` also gets `mode` (`dev`, `built` or `compose`) and `serverLog()`, which returns the server's log so far. To act from another client IP, call `context.setExtraHTTPHeaders({ 'cf-connecting-ip': '<made-up IP>' })`. Use `open(path)` instead of `page.goto`: it waits for the dev server to finish sending modules, because a click before hydration does nothing. Use `step(label)` to screenshot an action's result and `note(key, value)` to record an observed fact. Assert with `expect` from `@playwright/test`. Any uncaught browser error fails the run. To cover a new feature, add a journey and a feature file.

Handles to prefer: ARIA roles with Thai accessible names (`getByRole('button', { name: 'เพิ่มผู้ใช้' })`), element ids the page already has (`#add-email`, `#file`, `#password`), and `section[aria-labelledby="<id>-heading"]`. Map markers are `.place-marker`.

`node .claude/skills/verify/scripts/make-workbook.mjs <out.xlsx> [--rows=limit] [--bytes=<n>]` writes the valid import file the unit tests use (`validSheets()` in `src/lib/server/import/test-workbook.ts`). `--rows=limit` writes the 50,000-row file of 800 places the CI suite imports instead (`limitSheets()`). `--bytes` pads it to exactly that size with a picture of random bytes, which the importer ignores (`padWorkbook()`). Node runs that TypeScript file directly through type stripping.

## Compose checks

```sh
.claude/skills/verify/scripts/compose-checks.sh 5301
```

It needs a seeded `--compose` launch on that port and proves what no browser journey can (#30). On the launched app: signing in sets the `session` cookie with `HttpOnly`, `Secure` and `SameSite=Lax`; a form post whose `Origin` is not `ORIGIN` gets 403; a 13 MB post gets 413 from `BODY_SIZE_LIMIT`. On its image: it runs as `node`, its own environment holds no secret, and `scan-image.sh` unpacks every layer (it fails when it unpacks none or finds no `/app`, so an unknown `docker save` layout cannot pass) and finds no `.env` file, key, data file, database data folder, run state or database password (NFR-04). Then two throwaway projects, `as-dashboard-verify-<port>-full` and `-broken`, which it always takes down with their volumes: `docker compose up -d` with `compose.yaml`, where only the app image is swapped for the launch's image, on a clean volume whose init step is made 10 s slower, and no tunnel token gives a healthy app and no published port while cloudflared stays down (NFR-03); the slow init step proves db turns healthy only once the real server takes TCP, not while the entrypoint's temporary server runs; and a migration that fails leaves migrate exited 1 and the app created but never started (NFR-09). It ends with `COMPOSE CHECKS PASSED` or a `FAIL` line. The project and image names, the throwaway `.env` and the service state helper live once in `scripts/compose-lib.sh`, which the `--compose` scripts source.

## Restore check

```sh
.claude/skills/verify/scripts/restore-check.sh 5301
```

It needs a seeded `--compose` launch on which the `import` journey has run, so the database holds an original import file, and a free `127.0.0.1:3000`. It proves the backup restores the way `docs/runbook.md` tells the operator to (#33, NFR-08). It runs `ops/backup.sh` against the launch's project, copies the dump out of the `dumps` volume, takes the project down with its volumes, runs `ops/restore.sh` into a fresh database, and brings the project up again with `compose.restore-test.yaml` laid on top, as in the restore test's temporary LXC: no cloudflared, the app also on `127.0.0.1:3000`, and the client address from the connection. Every table's row count and every original file's md5 must equal what they were before, migrate must exit 0, and a second restore must be refused. It ends with `RESTORE CHECK PASSED` or a `FAIL` line. Then drive `sign-in` and `map` on the same port to prove sign-in and the map on the restored database. The restored app ignores `cf-connecting-ip`, so relaunch before any other journey.

## Upgrade check

```sh
.claude/skills/verify/scripts/upgrade-check.sh 5301 ghcr.io/rawinan-soma/as-dashboard:sha-47e1cc9
```

Run it before each release, with the image the server runs now as the second argument. It takes about a minute and a half on a quiet machine and needs the port free, with no launch on it. It proves that a server on that image can take this checkout, and go back, as `docs/runbook.md` section 4 tells the operator to (#60, NFR-09). It reads the old commit from the image's label and works in its own project folder, `.verify/run/<port>/server`, with the production `compose.yaml` and the image tag written in it.

On the old image it runs the old version's own seed, the `upgrade-before` journey (a 50,000-row import) and the `audit` journey. Then it runs `ops/backup.sh`, writes the new tag and starts again. Before anything uses the upgraded app, it compares the row count and an order-independent hash of every table, over the columns the old version had. The `upgrade-after` journey then uses the app. Last comes the runbook's rollback: `ops/restore.sh` on the dump and the old tag, with the same comparison. It ends with `UPGRADE CHECK PASSED` or a `FAIL` line, and leaves the old version running. `stop.sh <port>` removes it.

## Evidence

Each drive writes `.verify/evidence/<UTC stamp>-<journey>/`: numbered screenshots per step, `trace.zip` (open with `pnpm exec playwright show-trace <path>`), `failure.png` on failure, and `summary.json` with `ok`, the steps, the noted facts and the error. The last line of output is `PASS` or `FAIL` with that path, and the exit code matches.

Proof standards:

- Drive the user's path: the page, the form, the button. Never call a store function or a test-only reset.
- Capture the action and the state it produced, not only the last screen.
- Check side effects through a second view: the stored file downloaded again, the users table after the setup page, the audit page after an admin action, the map after an import.
- Mock nothing. The only request the driver blocks is map tiles.

## Cleanup

```sh
.claude/skills/verify/scripts/stop.sh 5301
```

It kills only the session `launch.sh` started, by session id, drops that launch's database, and removes `.verify/run/5301`. On a `--compose` launch it runs `docker compose -p as-dashboard-verify-5301 down -v`, which removes only that project's containers, network and volumes (`db` and `dumps`), and removes the image `as-dashboard:verify-5301`. It never touches `.verify/evidence`. Run it after every run, failed ones included. Delete old evidence by hand when it is no longer needed. `.verify/` is git-ignored.

## Typical run

```sh
S=.claude/skills/verify/scripts
$S/launch.sh 5301 && $S/doctor.sh 5301 && node $S/drive.mjs 5301 sign-in && node $S/drive.mjs 5301 map && node $S/drive.mjs 5301 admin-guard; $S/stop.sh 5301
$S/launch.sh 5301 && node $S/drive.mjs 5301 users && node $S/drive.mjs 5301 import; $S/stop.sh 5301
$S/launch.sh 5301 && node $S/drive.mjs 5301 users-changes && $S/restart.sh 5301 && node $S/drive.mjs 5301 users-kept; $S/stop.sh 5301
$S/launch.sh 5301 --built && $S/doctor.sh 5301 && node $S/drive.mjs 5301 throttle && node $S/drive.mjs 5301 throttle-ipv6 && node $S/drive.mjs 5301 throttle-queue; $S/stop.sh 5301
$S/launch.sh 5301 --no-users && node $S/drive.mjs 5301 first-admin; $S/stop.sh 5301
$S/launch.sh 5301 --compose && $S/doctor.sh 5301 && node $S/drive.mjs 5301 throttle && node $S/drive.mjs 5301 big-upload && $S/compose-checks.sh 5301; $S/stop.sh 5301
$S/launch.sh 5301 --compose --no-users && node $S/drive.mjs 5301 first-admin; $S/stop.sh 5301
$S/launch.sh 5301 --compose && node $S/drive.mjs 5301 import && $S/restore-check.sh 5301 && node $S/drive.mjs 5301 sign-in && node $S/drive.mjs 5301 map; $S/stop.sh 5301
$S/upgrade-check.sh 5301 ghcr.io/rawinan-soma/as-dashboard:sha-47e1cc9; $S/stop.sh 5301
```

The throttle journey blocks the viewer from its two IPs for 15 minutes, so relaunch before you run it again. It also expects the only viewer sign-in in the log, and `throttle-ipv6` signs the viewer in, so run `throttle` first on a launch. `throttle-queue` floods from a fresh IP each run and `throttle-ipv6` uses a fresh /64 each run, so each blocks only its own and can run again on the same launch. The other journeys sign in from `192.0.2.10` and are not affected.

## When the app changes

When a ticket changes how the app is tested or run, change this skill in the same pull request, and update the feature map with it.

- **#30, the Compose project.** Done: `--compose`, `compose.verify.yaml` and `compose-checks.sh`.
- **#31, CI and the GHCR image.** Done: `compose.yaml` names the published tag literally (`ghcr.io/rawinan-soma/as-dashboard:sha-<short commit>`), and `compose.verify.yaml` replaces it with `as-dashboard:verify-<port>` built from the checkout. To drive a published image instead, run `docker pull ghcr.io/rawinan-soma/as-dashboard:sha-<short commit>`, tag it `as-dashboard:verify-<port>`, and drop `--build` from `launch.sh`. The journeys do not change, because they only know a base URL. This skill does not run in CI. It lets an agent prove one change on demand and keep the evidence. CI's browser tests are #32's suite.
- **#32, the Playwright flows.** Done. The CI suite lives in `tests/e2e/` with `playwright.config.ts` and runs with `pnpm test:e2e`: the sign-in, admin import and viewer-refused flows and the timing targets (NFR-14, NFR-15), on the built app and a database of its own (`as_dashboard_e2e`), in Chromium and Firefox, at 1280 px. It does not use `drive.mjs`, because a test runner gives it browser projects, a CI reporter and timing assertions. The two share one Playwright version (`@playwright/test`), the import file generator in `test-workbook.ts`, and the database helpers in `src/lib/server/db/local.ts` (`createDatabase`, `seedDatabase`, `dropDatabase`), which `database.mjs` calls. A change to the sign-in form, the import page or the map's markers can break both: run the journey here and `pnpm test:e2e`.
- **#33, the nightly backup and the runbook.** Done: `ops/backup.sh`, `ops/restore.sh` and `compose.restore-test.yaml`, proved by `restore-check.sh`. The cron job and the Proxmox snapshots run only on the server and are not driven here.

`/maintain-verification-skill` audits the map against the app.
