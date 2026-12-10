# First admin by server command

The operator creates the first admin from a shell, with the command `node src/lib/server/db/cli/create-admin.ts <email>` (`pnpm admin:create <email>` in a checkout). On a database with no admin it creates that email as an admin with no real name or agency and prints a setup link built from `ORIGIN`. For an email that is already an admin it prints a new link, and the earlier link stops working. It refuses a viewer's email and a new email once an admin exists. The link is on stdout only; the other lines go to stderr. It writes no audit entry (FR-09, OQ-07).

## Sub-features

- `first-admin-create` creates the first admin on a database with no user and prints a link.
- `first-admin-refuse` refuses a second new email once an admin exists, with exit code 1 and nothing on stdout.
- `first-admin-reissue` prints a new link for the same admin; the first link shows `ลิงก์นี้ใช้ไม่ได้แล้ว`.
- `first-admin-sign-in` sets a password through the new link and signs in as that admin.
- `first-admin-no-audit` shows an empty audit log afterwards.

## How to get to it (user POV)

- The operator runs the command in a shell, with `ORIGIN` and `DATABASE_URL` set. It is not a page of the app.
- The new admin opens the printed link, `/setup/<token>`, then signs in at `/login`.

## Driving it with Playwright

Preconditions:

- A fresh launch with no user: `launch.sh <port> --no-users`, or `launch.sh <port> --compose --no-users` for the production project's empty database. `drive.mjs` refuses `first-admin` on any other launch, and refuses every other journey on this one.

- **Run it.** `drive.mjs <port> first-admin`. On a `--compose` launch the journey runs `docker compose -p <project> exec -T app node src/lib/server/db/cli/create-admin.ts <email>`, in the app container with its own `ORIGIN` and `DATABASE_URL`. Otherwise it runs the same command the way the container does (plain `node`, `ORIGIN` set to the instance's base URL, `DATABASE_URL` from `.verify/run/<port>/database`) for `first.admin@verify.example`, then for `second.admin@verify.example`, then for the first email again.
- **Proof of the command.** The facts `created` and `reissued` hold the masked stdout (`<base>/setup/<token>`) and the stderr line; `secondEmailRefused` holds the refusal. The journey asserts stderr never holds the token.
- **Proof in the app.** Screenshot `01` shows the first link refused. `02` and `03` set the password through the second link and sign in. `04` shows the Users page with that one admin and `ตั้งรหัสผ่านแล้ว`. `05` shows the audit page's `ยังไม่มีการกระทำของผู้ดูแล`.

## Gotchas

- The command prints the link once. The journey keeps it in memory only and notes it masked.
- The journey changes the launch's users for good. Relaunch with `--no-users` to run it again.
- A viewer's email is refused too, but a `--no-users` launch has no viewer. `src/lib/server/first-admin.test.ts` covers that case against the real command.
