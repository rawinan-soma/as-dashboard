---
name: verify
description: Drive the as-dashboard SvelteKit web app (arsenic map dashboard, sign-in and its admin pages) in a real headless Chromium through Playwright, and capture screenshots, a trace and asserted facts as proof. Use to prove a change to the map, sign-in or the session guard, the admin import, users, setup-link or audit pages, the admin guard or the first-admin server command works for a user, not only in unit tests, or that a change survives a server restart.
---

# Verify as-dashboard

as-dashboard is one SvelteKit app. Its user surface is the web UI: the sign-in page at `/login`, the map dashboard at `/`, the admin pages under `/admin` (import, users, audit), and the password setup page at `/setup/<token>`. This skill starts the app's own dev server, drives it with Playwright scripts, and keeps the evidence.

All commands run from the repository root. Scripts live in `.claude/skills/verify/scripts/`, journeys in `.claude/skills/verify/journeys/`, and the feature map in `.claude/skills/verify/features/`. Read [features/README.md](features/README.md) before driving a feature.

## Facts that shape every run

- Every page needs a session (#27). `database.mjs create` gives two seed users the made-up passwords in `scripts/accounts.mjs`: the admin `admin@dev.local` and the viewer `pimchanok.s@sso-mcr.example`. `drive.mjs` signs in through `/login` as the journey's `role` (`admin` or `viewer`) once per launch and saves the browser state to `.verify/run/<port>/<role>.json`; a journey with `role = 'none'` runs without a session. One instance serves every role.
- Imports, the audit log, the users and their setup links live in PostgreSQL. Each launch gets its own database, `as_dashboard_verify_<port>`, on the development PostgreSQL from `compose.dev.yaml`: `launch.sh` creates it fresh, runs the real migration (`pnpm db:migrate`) and seed (`pnpm db:seed`) commands on it, and starts the server with `DATABASE_URL` pointing at it. `stop.sh` drops it. So a fresh launch starts from the made-up seed data (the district and the 10 users) and an empty audit log, and relaunching is the reset. `restart.sh` restarts the server on the same database, which is how a journey proves a change survives a restart. Sessions live in that database too, so a saved sign-in survives a restart. `scripts/database.mjs` does the database work and refuses any server that is not on this machine. Never point a run at a shared database.
- The development PostgreSQL must be up first: `docker compose -f compose.dev.yaml up -d --wait`, with `.env` copied from `.env.example`.
- Every request carries a made-up client IP in `cf-connecting-ip` (`drive.mjs` sets it on every context, the sign-in context too). The dev server ignores the header and sees `127.0.0.1`. `launch.sh <port> --built` runs the built app (adapter-node) with `ADDRESS_HEADER=cf-connecting-ip` instead, as production does, so the throttle (FR-04) counts per header IP. A journey that needs that exports `launch = 'built'`, and `drive.mjs` refuses to run it on a dev instance.
- The throttle's counts live in the server's memory (TD-08). A restart or a relaunch resets them.
- Vite 8 allows one dev server per checkout. One instance serves every role; use a second git worktree for a second instance.
- The browser viewport is 1280 by 800, the narrowest screen the app supports (NFR-13).
- Map tiles come from openstreetmap.org. The driver aborts those requests, so a run never calls an outside service. The map shows markers on a grey background.
- Playwright (`playwright` devDependency) needs its headless Chromium once per machine: `pnpm exec playwright install chromium-headless-shell`. It goes to `~/.cache/ms-playwright`.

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

`--no-users` deletes every user after the seed, as on a fresh install, so the `first-admin` journey can create the first admin with the server command. Only that journey runs on it, and it runs only there (`drive.mjs` checks `.verify/run/<port>/users`). It combines with `--built`.

`--built` runs `pnpm build` (output in `build/`, log in `.verify/run/<port>/build-log`) and starts `node build` with `PORT`, `HOST=127.0.0.1`, `ORIGIN=http://127.0.0.1:<port>` and `ADDRESS_HEADER=cf-connecting-ip`. It does not reload source: relaunch after a change. Every journey runs on it. It refuses when this checkout already runs an instance or the port belongs to someone else. Run state goes to `.verify/run/<port>/` (pid, log, database URL, the HEAD it started from, and the saved sign-ins).

## Restart

```sh
.claude/skills/verify/scripts/restart.sh 5301
```

It kills the server session `launch.sh` started, waits for the port to close, and runs `launch.sh <port> --keep-database`, which starts the server again on the launch's existing database instead of a fresh one, in the mode it was launched with. It prints the new `READY` line with a new session id.

## Doctor

```sh
.claude/skills/verify/scripts/doctor.sh 5301
```

Read-only. It checks that the session is alive, that the server's `DATABASE_URL` names this launch's own database, that a built server has `ADDRESS_HEADER=cf-connecting-ip`, that the port's listener is in our session, that `/login` renders, and that `GET /admin/users` without a session answers 303 to `/login`. It warns when HEAD moved since launch. Run it first whenever anything looks off. It ends with `HEALTHY` or a `FAIL` line naming the broken check.

## Drive

```sh
node .claude/skills/verify/scripts/drive.mjs 5301 <journey> [--headed]
```

Journeys (each signs in as its role; `none` has no session):

| Journey       | Role   | Proves                                                                              |
| ------------- | ------ | ----------------------------------------------------------------------------------- |
| `sign-in`     | none   | no session: a page goes to `/login` and an admin action and endpoint answer 401; a wrong password and an unknown email get one refusal; the right password lands on the map; a tampered cookie goes back to `/login` |
| `map`         | viewer | the map shows markers and a layer checkbox removes that kind's markers              |
| `admin-guard` | viewer | every admin page, a form action and an endpoint answer 403, also through `/%61dmin` |
| `users`       | admin  | add a user, read the setup link, set a password through it, the link is used up     |
| `import`      | admin  | upload a valid xlsx, confirm, the stored file equals the upload, the map changes    |
| `audit`       | admin  | a role change appears as the newest audit entry and the earlier entries stay        |
| `users-changes` | admin | add a user, issue a link, remove a user, change a role, edit a name and agency (fresh launch) |
| `users-kept`  | admin  | after `users-changes` and `restart.sh`: every change is still there, with one audit entry each and none for the edit |
| `first-admin` | none   | (`--no-users` only) the server command creates the first admin and prints a link on stdout only, refuses a second new email, prints a new link for that admin that replaces the first; the admin sets a password through it, signs in, sees one user on the Users page and an empty audit log |
| `throttle`    | none   | (`--built` only) the 5th wrong password from IP A gives the throttled refusal with 15 minutes; the right password from A is still refused; from IP B the same account gets the usual refusal and signs in; the log holds nothing typed |

A journey is a module in `journeys/` that exports `role` (`admin`, `viewer` or `none`) and `run({ page, context, base, evidence, run, open, step, note })`, where `run` is the launch's `.verify/run/<port>` folder (its `log` is the server log). Optionally it exports `expectedConsole`, a RegExp for browser errors its path causes on purpose, and `launch = 'built'` when it needs the built server. To act from another client IP, call `context.setExtraHTTPHeaders({ 'cf-connecting-ip': '<made-up IP>' })`. Use `open(path)` instead of `page.goto`: it waits for the dev server to finish sending modules, because a click before hydration does nothing. Use `step(label)` to screenshot an action's result and `note(key, value)` to record an observed fact. Assert with `expect` from `playwright/test`. Any uncaught browser error fails the run. To cover a new feature, add a journey and a feature file.

Handles to prefer: ARIA roles with Thai accessible names (`getByRole('button', { name: 'เพิ่มผู้ใช้' })`), element ids the page already has (`#add-email`, `#file`, `#password`), and `section[aria-labelledby="<id>-heading"]`. Map markers are `.place-marker`.

`node .claude/skills/verify/scripts/make-workbook.mjs <out.xlsx>` writes the valid import file the unit tests use (`validSheets()` in `src/lib/server/import/test-workbook.ts`). Node runs that TypeScript file directly through type stripping.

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

It kills only the session `launch.sh` started, by session id, drops that launch's database, and removes `.verify/run/5301`. It never touches `.verify/evidence`. Run it after every run, failed ones included. Delete old evidence by hand when it is no longer needed. `.verify/` is git-ignored.

## Typical run

```sh
S=.claude/skills/verify/scripts
$S/launch.sh 5301 && $S/doctor.sh 5301 && node $S/drive.mjs 5301 sign-in && node $S/drive.mjs 5301 map && node $S/drive.mjs 5301 admin-guard; $S/stop.sh 5301
$S/launch.sh 5301 && node $S/drive.mjs 5301 users && node $S/drive.mjs 5301 import; $S/stop.sh 5301
$S/launch.sh 5301 && node $S/drive.mjs 5301 users-changes && $S/restart.sh 5301 && node $S/drive.mjs 5301 users-kept; $S/stop.sh 5301
$S/launch.sh 5301 --built && $S/doctor.sh 5301 && node $S/drive.mjs 5301 throttle; $S/stop.sh 5301
$S/launch.sh 5301 --no-users && node $S/drive.mjs 5301 first-admin; $S/stop.sh 5301
```

The throttle journey blocks the viewer from its two IPs for 15 minutes, so relaunch before you run it again. The other journeys sign in from `192.0.2.10` and are not affected.

## When the app changes

Tickets #30 to #32 change how the app starts and how it is deployed. Change this skill in the same pull request as the ticket, and update the feature map with it.

- **#30, the Compose project.** Add a `--compose` mode to `launch.sh`. It runs the production Compose file under its own project name, `as-dashboard-verify-<port>`, without `cloudflared`. An override file publishes the app on `127.0.0.1:<port>`. The production file keeps no `ports:` (NFR-03). Ready means `docker compose -p <project> up -d --wait` returned with the app healthy. Then seed made-up data, and create the first admin with `docker compose -p <project> exec app node src/lib/server/db/cli/create-admin.ts <email>` (#29), or whatever path the image gives that file. `stop.sh` runs `docker compose -p <project> down -v`, which removes only that project and its volume. `doctor.sh` checks the project's health and that the port belongs to its app container. The app container needs `ADDRESS_HEADER=cf-connecting-ip` as in production, so `throttle` runs there too. To drive a published image from #31, set the app service's `image:` to `ghcr.io/rawinan-soma/as-dashboard:sha-<short commit>` in the override. The journeys do not change, because they only know a base URL.
- **#31, CI.** This skill does not run in CI. It lets an agent prove one change on demand and keep the evidence. CI's browser tests are #32's suite.
- **#32, the Playwright flows.** #32 keeps its own `@playwright/test` suite, and does not reuse `drive.mjs`. That suite is a test runner's job: browser projects (Chromium and Firefox), retries, a CI reporter, timing budgets (NFR-14, NFR-15), and the built app with PostgreSQL. This skill needs what a runner does not give: a dev server it starts and stops per checkout, one journey at a time, and an evidence folder an agent reads. Share these instead:
  - **One Playwright version.** #32 adds `@playwright/test` at the version of `playwright` here. In the same change, switch `drive.mjs` and the journeys to import from `@playwright/test`, which exports `chromium` and `expect`, and remove the `playwright` devDependency. Then there is one browser download and one version to update.
  - **The 1280 px viewport** (NFR-13).
  - **The handles in the feature map.** #32's sign-in, import and viewer-refused flows can copy their steps from the `admin-guard` and `import` journeys.

`/maintain-verification-skill` audits the map against the app.
