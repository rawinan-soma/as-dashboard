---
name: verify
description: Drive the as-dashboard SvelteKit web app (arsenic map dashboard and its admin pages) in a real headless Chromium through Playwright, and capture screenshots, a trace and asserted facts as proof. Use to prove a change to the map, the admin import, users, setup-link or audit pages, or the admin guard works for a user, not only in unit tests.
---

# Verify as-dashboard

as-dashboard is one SvelteKit app. Its user surface is the web UI: the map dashboard at `/`, the admin pages under `/admin` (import, users, audit), and the password setup page at `/setup/<token>`. This skill starts the app's own dev server, drives it with Playwright scripts, and keeps the evidence.

All commands run from the repository root. Scripts live in `.claude/skills/verify/scripts/`, journeys in `.claude/skills/verify/journeys/`, and the feature map in `.claude/skills/verify/features/`. Read [features/README.md](features/README.md) before driving a feature.

## Facts that shape every run

- There is no sign-in yet. In dev mode the role comes from `DEV_ROLE`: `admin` opens the admin pages, anything else is a viewer. The admin's email is `admin@dev.local`. A production build (`pnpm build`) always serves a viewer, so admin paths can only be driven on the dev server.
- Every store (data, users, audit log) lives in the server's memory. A fresh launch starts from the made-up seed data, and a stop throws all changes away. Restarting is the reset.
- Vite 8 allows one dev server per checkout. Drive one role at a time, or use a second git worktree for a second instance.
- Map tiles come from openstreetmap.org. The driver aborts those requests, so a run never calls an outside service. The map shows markers on a grey background.
- Playwright (`playwright` devDependency) needs its headless Chromium once per machine: `pnpm exec playwright install chromium-headless-shell`. It goes to `~/.cache/ms-playwright`.

## Launch

```sh
pnpm install
.claude/skills/verify/scripts/launch.sh 5301 admin     # or: viewer
```

It starts `pnpm exec vite dev --port 5301 --strictPort --host 127.0.0.1` in its own session and waits until `GET /` renders the dashboard. Ready prints `READY http://127.0.0.1:5301 role=admin pid=<session id> log=.verify/run/5301/log`. It refuses when this checkout already runs an instance or the port belongs to someone else. Run state goes to `.verify/run/<port>/` (pid, role, log, the HEAD it started from).

## Doctor

```sh
.claude/skills/verify/scripts/doctor.sh 5301
```

Read-only. It checks that the session is alive, that the port's listener is in our session, that `/` renders, and that `GET /admin/users` answers 200 for admin or 403 for viewer. It warns when HEAD moved since launch. Run it first whenever anything looks off. It ends with `HEALTHY` or a `FAIL` line naming the broken check.

## Drive

```sh
node .claude/skills/verify/scripts/drive.mjs 5301 <journey> [--headed]
```

Journeys (each refuses an instance of the wrong role):

| Journey       | Role   | Proves                                                                                  |
| ------------- | ------ | --------------------------------------------------------------------------------------- |
| `map`         | viewer | the map shows markers and a layer checkbox removes that kind's markers                  |
| `admin-guard` | viewer | every admin page, a form action and an endpoint answer 403, also through `/%61dmin`     |
| `users`       | admin  | add a user, read the setup link, set a password through it, the link is used up         |
| `import`      | admin  | upload a valid xlsx, confirm, the stored file equals the upload, the map changes         |
| `audit`       | admin  | a role change appears as the newest audit entry and the earlier entries stay             |

A journey is a module in `journeys/` that exports `role` and `run({ page, context, base, evidence, open, step, note })`. Optionally it exports `expectedConsole`, a RegExp for browser errors its path causes on purpose. Use `open(path)` instead of `page.goto`: it waits for the dev server to finish sending modules, because a click before hydration does nothing. Use `step(label)` to screenshot an action's result and `note(key, value)` to record an observed fact. Assert with `expect` from `playwright/test`. Any uncaught browser error fails the run. To cover a new feature, add a journey and a feature file.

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

It kills only the session `launch.sh` started, by session id, and removes `.verify/run/5301`. It never touches `.verify/evidence`. Run it after every run, failed ones included. Delete old evidence by hand when it is no longer needed. `.verify/` is git-ignored.

## Typical run

```sh
S=.claude/skills/verify/scripts
$S/launch.sh 5301 viewer && $S/doctor.sh 5301 && node $S/drive.mjs 5301 map; $S/stop.sh 5301
$S/launch.sh 5301 admin && node $S/drive.mjs 5301 users && node $S/drive.mjs 5301 import; $S/stop.sh 5301
```

## When the app changes

Sign-in sessions, PostgreSQL stores and a Compose deployment are planned. When sign-in lands, `DEV_ROLE` goes away: change `launch.sh` to seed and sign in an admin or viewer, and give `drive.mjs` a signed-in browser context. When the stores move to PostgreSQL, a restart no longer resets state: give `launch.sh` a throwaway database per run and drop it in `stop.sh`. Update the feature map in the same change. `/maintain-verification-skill` audits the map against the app.
