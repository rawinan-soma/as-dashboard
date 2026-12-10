# Sign-in throttling

Failed sign-ins are counted in the server's memory (FR-04, TD-08). Five failures in 15 minutes for one (lower-cased email, IP) pair block that pair for 15 minutes, and 20 failures in 15 minutes from one IP block that IP for 15 minutes. Only failures count. A blocked sign-in is refused before the password is checked, so the right password is refused too, with `เข้าระบบไม่สำเร็จหลายครั้งเกินไป รอ <n> นาทีแล้วลองใหม่` in the same refusal line as a wrong password. The email and password fields are not marked as wrong. The same account from another IP has its own count, so no stranger can lock an owner out. Every IPv6 address in one /64 counts as one IP, and an IPv4-mapped IPv6 address (`::ffff:a.b.c.d`) as its IPv4 address (#46).

## Sub-features

- `throttle-pair` blocks the pair at the 5th failure and shows the minutes left.
- `throttle-right-password` refuses the right password from a blocked pair.
- `throttle-other-ip` leaves the same account from another IP unblocked.
- `throttle-ipv6-net` counts every address in one IPv6 /64, however it is spelled, as one IP, and keeps the next /64 apart (#46).
- `throttle-no-log` writes nothing typed into a refused or throttled form to the server log.
- `throttle-queue` turns away attempts from one IP beyond the 10 that wait behind the one in progress, with the throttled refusal and 1 minute, and counts no failure for them (#45). An attempt that waits 30 seconds for its turn gets the same refusal.

## How to get to it (user POV)

- Open `/login` and type a wrong password for one account five times.

## Driving it with Playwright

Preconditions:

- A running instance from `launch.sh <port> --built` or `--compose`, launched fresh: the counts reset only with the server. The journey runs with no session (`role = 'none'`).

- **Block the pair.** Run `drive.mjs <port> throttle`. From IP `198.51.100.28` it types the viewer's email with a wrong password four times (`#refusal` reads `อีเมลหรือรหัสผ่านไม่ถูกต้อง`, screenshot `01`), then a fifth time: `#refusal` reads the throttled message with 15 minutes and neither field has `aria-invalid` (fact `fifthFailureFromA`, screenshot `02`).
- **Right password while blocked.** The right password from the same IP stays on `/login` with the throttled message (fact `rightPasswordFromA`, screenshot `03`).
- **Another IP.** From `203.0.113.28`, a wrong password gets the usual refusal (fact `wrongPasswordFromB`, screenshot `04`) and the right password lands on the map (fact `rightPasswordFromB`, screenshot `05`).
- **One IPv6 /64.** Run `drive.mjs <port> throttle-ipv6`. It picks a fresh /64 in `2001:db8::/32` each run and types the viewer's email with a wrong password from five addresses in it, spelled five ways (compressed, upper case, full with leading zeros, `ffff::` in the host part, all eight groups; fact `addressesInOneNet`). The first four get the usual refusal (screenshot `01`); the fifth gets the throttled message with 15 minutes (fact `fifthFailureInTheNet`, screenshot `02`). The right password from a sixth address in that /64 stays on `/login` with the throttled message (fact `rightPasswordFromTheNet`, screenshot `03`). From the next /64, a wrong password gets the usual refusal (fact `wrongPasswordFromOtherNet`) and the right password lands on the map (fact `rightPasswordFromOtherNet`, screenshot `04`). No server log line holds the wrong password.
- **A full queue.** Run `drive.mjs <port> throttle-queue`. It posts 18 wrong passwords for 18 made-up accounts at once from a fresh IP in `198.18.0.0/15` each run, the way a script floods the form. Each answer is 400 or 429 (fact `floodStatuses`); some are 429 with `รอ 1 นาที`, and at least 11 (the first and the 10 behind it) are checked. It then posts wrong passwords one at a time: each is a plain 400 until the 20th checked failure from that IP, which is 429 with 15 minutes (facts `statusesUntilTheIpLimit`, `twentiethFailure`). That proves the turned-away attempts counted nothing. From `203.0.113.45` the viewer signs in through the form (fact `signedInFromB`, screenshot `01`), and the server log holds no line with the flood's emails or password (fact `logLinesWithTypedText`).
- **The log.** The lines of the server log (`serverLog()`: `.verify/run/<port>/log`, or the app container's log on `--compose`) that hold the viewer's email or the wrong password are exactly one `sign-in:` line (fact `logLinesWithTheEmail`).

## Gotchas

- The dev server ignores `cf-connecting-ip` and sees every request as `127.0.0.1`, so `drive.mjs` refuses this journey on a dev instance.
- The block lasts 15 minutes of the real clock. This journey proves the block and its message, not the moment it lifts. `src/routes/(auth)/login/sign-in-flow.test.ts` proves the lift at exactly 15 minutes with a faked clock, and the `store-schedules` skill proves the counts under concurrent attempts.
- The per-IP block (20 failures across accounts) is driven only as the end of `throttle-queue`; the flow test covers it too.
- How many of the flood the queue turns away depends on how fast argon2 runs against how fast the 18 requests arrive, so `throttle-queue` asserts at least one, not a number. The 30-second wait cannot be driven here without a password check that hangs; `src/lib/server/sign-in-throttle.test.ts` covers it with a faked clock and the `store-schedules` skill under every order.
- The browser logs each refusal's 400 or 429 as a console error. The journey declares that with `expectedConsole`.
