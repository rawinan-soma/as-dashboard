# Sign-in throttling

Failed sign-ins are counted in the server's memory (FR-04, TD-08). Five failures in 15 minutes for one (lower-cased email, IP) pair block that pair for 15 minutes, and 20 failures in 15 minutes from one IP block that IP for 15 minutes. Only failures count. A blocked sign-in is refused before the password is checked, so the right password is refused too, with `เข้าระบบไม่สำเร็จหลายครั้งเกินไป รอ <n> นาทีแล้วลองใหม่` in the same refusal line as a wrong password. The email and password fields are not marked as wrong. The same account from another IP has its own count, so no stranger can lock an owner out.

## Sub-features

- `throttle-pair` blocks the pair at the 5th failure and shows the minutes left.
- `throttle-right-password` refuses the right password from a blocked pair.
- `throttle-other-ip` leaves the same account from another IP unblocked.
- `throttle-no-log` writes nothing typed into a refused or throttled form to the server log.

## How to get to it (user POV)

- Open `/login` and type a wrong password for one account five times.

## Driving it with Playwright

Preconditions:

- A running instance from `launch.sh <port> --built` or `--compose`, launched fresh: the counts reset only with the server. The journey runs with no session (`role = 'none'`).

- **Block the pair.** Run `drive.mjs <port> throttle`. From IP `198.51.100.28` it types the viewer's email with a wrong password four times (`#refusal` reads `อีเมลหรือรหัสผ่านไม่ถูกต้อง`, screenshot `01`), then a fifth time: `#refusal` reads the throttled message with 15 minutes and neither field has `aria-invalid` (fact `fifthFailureFromA`, screenshot `02`).
- **Right password while blocked.** The right password from the same IP stays on `/login` with the throttled message (fact `rightPasswordFromA`, screenshot `03`).
- **Another IP.** From `203.0.113.28`, a wrong password gets the usual refusal (fact `wrongPasswordFromB`, screenshot `04`) and the right password lands on the map (fact `rightPasswordFromB`, screenshot `05`).
- **The log.** The lines of the server log (`serverLog()`: `.verify/run/<port>/log`, or the app container's log on `--compose`) that hold the viewer's email or the wrong password are exactly one `sign-in:` line (fact `logLinesWithTheEmail`).

## Gotchas

- The dev server ignores `cf-connecting-ip` and sees every request as `127.0.0.1`, so `drive.mjs` refuses this journey on a dev instance.
- The block lasts 15 minutes of the real clock. This journey proves the block and its message, not the moment it lifts. `src/routes/(auth)/login/sign-in-flow.test.ts` proves the lift at exactly 15 minutes with a faked clock, and the `store-schedules` skill proves the counts under concurrent attempts.
- The per-IP block (20 failures across accounts) is not driven here; the flow test covers it.
- The browser logs each refusal's 400 or 429 as a console error. The journey declares that with `expectedConsole`.
