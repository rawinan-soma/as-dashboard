# as-dashboard verification map

This directory is the maintained source for verifying what users of as-dashboard can see and do. Read this index first, then use the matching feature file as the recipe. Each feature has a journey in `../journeys/` with the same name, except backup, restore and upgrade: `../scripts/restore-check.sh` runs before the `sign-in` and `map` journeys, and `../scripts/upgrade-check.sh` drives the `upgrade-before` and `upgrade-after` journeys itself.

## Baseline preconditions

- Start the development PostgreSQL (`docker compose -f compose.dev.yaml up -d --wait`), then the dev server with `.claude/skills/verify/scripts/launch.sh <port>`. A fresh launch has its own freshly migrated and seeded database, so it holds only the seed data: 15 villages and the made-up sampling sites, no import, 10 seed users (2 admins), and an empty audit log, all in that launch's PostgreSQL database. The admin `admin@dev.local` and the viewer `pimchanok.s@sso-mcr.example` have the made-up passwords in `../scripts/accounts.mjs`; no other seed user can sign in.
- The `first-admin` journey needs `launch.sh <port> --no-users`, which deletes every seed user after the seed, as on a fresh install. No other journey runs there.
- The `throttle`, `throttle-ipv6`, `throttle-queue` and `big-upload` journeys need `launch.sh <port> --built` or `--compose`, which read the client IP from `cf-connecting-ip` and set the body size limit as production does. Every other journey runs on any mode.
- `launch.sh <port> --compose` runs the production Compose project (`compose.yaml`) from an image built from the checkout, with its own database instead of the development PostgreSQL. With `--no-users` that database holds no data and no user, as on a fresh install.
- Run `.claude/skills/verify/scripts/doctor.sh <port>` and require `HEALTHY`.
- Drive only an instance this run started. One instance per checkout.

## Driving conventions

- Run each journey with `node .claude/skills/verify/scripts/drive.mjs <port> <journey>`. The journey's `role` decides who it is: `admin` or `viewer` signs in through `/login` as that account (once per launch; the browser state is saved in `.verify/run/<port>/<role>.json`), and `none` drives without a session. One instance serves every role.
- Prefer ARIA roles with their Thai accessible names, then existing element ids. Never use coordinates.
- Open pages with `open(path)`, so clicks land after hydration.
- Journeys that change state pick their own fresh input (a timestamped email) or flip state, so they pass on a reused instance too. For a seed-exact baseline, stop and relaunch. `users-changes` and `throttle` are the exceptions: `users-changes` changes named seed users, and `throttle` blocks the viewer from two fixed IPs for 15 minutes and expects exactly one viewer sign-in in the log, so each needs a fresh launch.
- To prove a change survives a restart, run `restart.sh <port>` between the journey that makes it and the one that checks it.

## Proof and skip reporting

- A run is proved only by a `PASS` line and its evidence folder with screenshots, `trace.zip` and `summary.json`.
- Proof of a change includes a second view of the stored result (another page, a download, the audit log).
- Report a journey that could not run with the command, its output and the unmet precondition. Do not report a feature as verified through a different entry point.

## Feature entry contract

Each feature file starts with an H1 title and a paragraph on the user-visible behavior, then four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with Playwright`, `Gotchas`.

## Features

- [Sign-in and the session guard](./sign-in.md) covers signing in, the one refusal for a wrong password or an unknown email, and what a visitor without a session gets.
- [Sign-in throttling](./throttle.md) covers the block after repeated wrong passwords per (account, IP) and per IP, its message, and the per-IP queue that turns a flood away.
- [Map dashboard](./map.md) covers the markers, the layer checkboxes and the place list for any visitor.
- [Admin guard](./admin-guard.md) covers how a viewer is refused every admin page, form action and endpoint.
- [Users and setup links](./users.md) covers adding a user, the one-time setup link, setting a password, and every user change surviving a restart.
- [Data import](./import.md) covers uploading an xlsx, the check, the confirm, the stored file and the map after it.
- [Audit log](./audit.md) covers the append-only record of admin actions.
- [Full-size upload](./big-upload.md) covers a 10 MB file reaching the import actions through the production body size limit.
- [Backup, restore and upgrade](./backup-restore.md) covers the operator's nightly dump, its restore into a fresh database, sign-in and the map on the restored app, and the upgrade to a new version and back.
- [First admin by server command](./first-admin.md) covers the operator's command that creates the first admin or a new admin link, and that admin setting a password and signing in.

## Not mapped yet

- The time-range brush, place history panel and import refusals (a file with errors) have no journey yet.
