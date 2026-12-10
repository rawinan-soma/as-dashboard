# Sign-in and the session guard

A person signs in with email and password on `/login` and lands on the map. A wrong password and an unknown email get the same message, `อีเมลหรือรหัสผ่านไม่ถูกต้อง`. Every request checks the session. A visitor without one reaches only `/login` and `/setup/<token>`: any other page goes to `/login`, and admin form actions and endpoints answer 401.

## Sub-features

- `signin-ok` signs in with the right password, in any letter case of the email, and lands on `/`.
- `signin-refused` shows one refusal for a wrong password and for an unknown email.
- `signin-cookie` sets the `session` cookie `httpOnly`, `sameSite=Lax`, path `/`.
- `guard-no-session` sends a page to `/login` and refuses an admin form action and the template download with 401.
- `guard-tampered` sends a page to `/login` when the cookie holds a token the server never issued.

## How to get to it (user POV)

- Open any page of the app without a session; it lands on `/login`.

## Driving it with Playwright

Preconditions:

- A running instance (`launch.sh <port>`). The journey runs with no session (`role = 'none'`).

- **Visit without a session.** Run `drive.mjs <port> sign-in`. `/admin/users` lands on `/login` (fact `pageWithoutSession`). `GET /admin/import/template` and a POST to `/admin/users?/add` with a same-origin `origin` header answer 401 (fact `refusedWithoutSession`).
- **Refusals.** It fills `#email` and `#password` and chooses `เข้าระบบ`: the admin's email with a wrong password, then `nobody@verify.example` with the admin's password. `#refusal` reads `อีเมลหรือรหัสผ่านไม่ถูกต้อง` both times (screenshots `02`, `03`).
- **Sign in.** The admin's email in capitals with the right password lands on `/` with the map (fact `signedInAs`, screenshot `04`). The `session` cookie is `httpOnly`, `Lax` and path `/` (fact `sessionCookie`).
- **Tampered cookie.** It replaces the cookie's value and opens `/`, which lands on `/login` (fact `tamperedCookie`).

## Gotchas

- The browser logs each refused sign-in's 400 as a console error. The journey declares that with `expectedConsole`.
- The idle limit (8 hours) and the maximum age (7 days) need a faked clock. `src/session-flow.test.ts` proves them; this journey does not wait for them.
- Wrong passwords count toward the throttle ([throttle.md](./throttle.md)). Each run of this journey is one failure for the admin from one IP (`127.0.0.1` on a dev instance, `192.0.2.10` on a built one, the IP `drive.mjs` signs in from). The fifth run on one launch blocks the admin there for 15 minutes, and a fresh admin sign-in fails with it. Relaunch before then.
- Signing in is not logged in the audit log, only in the server log (a `sign-in:` line in `.verify/run/<port>/log`). A refused sign-in writes no line, so nothing typed into the form reaches the log.
