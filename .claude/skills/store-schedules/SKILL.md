---
name: store-schedules
description: Concurrency check of as-dashboard's user store, sign-in and first-admin command in PostgreSQL (authorized users, password setup links and sessions) and of the in-memory sign-in throttle. It runs the real store code against a real database with every start order of up to three concurrent admin requests, setup-link uses or sign-ins, holds each at its audit insert so they overlap, and compares each run with the same requests one at a time; it runs the real throttle under every order of up to three sign-in attempts and their password checks. Use when a change touches src/lib/server/user-store.ts, src/lib/server/session.ts, src/lib/server/first-admin.ts or src/lib/server/sign-in-throttle.ts, their locks, queues or transactions, the audit writer in audit-log.ts, or the schema of authorized_users, password_setup_links or sessions, or when asked whether concurrent admin actions can lose a change, show an unaudited one, remove the last admin, create two first admins, leave a session alive after a password change or a removal, or whether a burst of guesses can get past the throttle.
---

# Store schedules

## What it promises

The user store keeps authorized users and their setup links in PostgreSQL (#26). Each admin action and its audit entry are one transaction (OQ-26, FR-24). The rows a change decides on are locked first, always in ascending user id: removing or demoting locks the user and every admin row with `SELECT … FOR UPDATE` and reads them again once it holds them (FR-07, FR-08); issuing a link or editing locks the user's row; using a link locks the user's row, then deletes the link by its token hash (FR-02). Adding a user lets a concurrent add of the same email win and refuses the second as a duplicate (FR-05).

Sessions (#27): using a link also deletes every session of the user in its transaction (FR-02), and removing a user deletes them through the foreign key's cascade (FR-07). A sign-in verifies the password with argon2 before it takes any lock, then holds the user's row `FOR SHARE` and inserts the session only if the password hash is still the one it verified.

The sign-in throttle (#28, FR-04, TD-08) counts failures in memory per (lower-cased email, IP) pair and per IP. A sign-in awaits password verification between reading the counts and recording its failure, so `SignInThrottle.attempt` runs the attempts from one IP one after another: without that, a burst of concurrent guesses would all pass the check before any failure counted. A blocked attempt never reaches verification and counts nothing; an attempt that signs in or throws counts nothing. The queue is capped (#45): at most `QUEUE_RULE.limit` (10) attempts from one IP wait behind the one in progress, and one that waits `QUEUE_RULE.waitMs` (30 seconds) for its turn leaves the queue. Either way the attempt is turned away with the throttled answer and a wait of 1 minute, never reaches verification and counts nothing, and the attempts behind it keep their order. The queue is keyed by `ipKey`, the same key as the per-IP count and the IP in the pair (#46): an IPv6 address is keyed by its /64 network however it is spelled, an IPv4-mapped IPv6 address by its IPv4 address, and anything else as it is. So "one IP" below means one `ipKey`.

The first-admin command (#29, FR-09) takes the `firstAdmin` advisory lock, so two commands run one after another and only one can find no admin. Then it locks the admins' rows and the email's row `FOR UPDATE` in ascending id, so an admin demoting or issuing a link for that admin waits for it or it waits for them. It writes no audit entry (OQ-07).

Imports run one after another through `pg_advisory_xact_lock`. `src/lib/server/data-store.test.ts` covers them against a real database: two concurrent imports of the same sites, a constraint failure and a forced audit insert failure.

The harm if that breaks: two admins acting at once both pass the last-admin check and no admin remains, a check reads a stale admin list and refuses a change it should allow, two links issued at once collide or both survive, a duplicate email surfaces as a server error, a change shows before its audit entry commits, or a sign-in racing a new password keeps a session the password change should have ended.

## What the check proves

### The user store and sign-in

For each scenario below, for every start order of its requests, the real code against PostgreSQL satisfies all of these:

1. **Every request finishes.** No request deadlocks or waits forever. A request that throws counts as an answer and must match.
2. **Same answers as one at a time.** Each request returns what it returns when the requests run one after another in that start order. This rules out lost updates, stale reads, and a duplicate email or a second link turning into an error.
3. **Same end state.** The users table (as the Users page reads it), the number of sessions each user has, and the run's audit entries equal that one-at-a-time run. Audit entries are compared without ids and times, because two inserts released together may take ids in either order.
4. **Nothing shows before its audit.** While the requests are held at their audit inserts, a reader sees exactly the state the requests that already finished leave when run one at a time: no held change shows, and no audit entry yet.
5. **An admin always remains.** Both while held and at the end. A scenario that starts with no user instead ends with **exactly one first admin**.
6. **No session outlives a password set through a link.** User 3 signs in only with his seeded password. Whenever he has a session, that password still signs him in: held, at the end, and in the one-at-a-time run. This one does not compare with a one-at-a-time run, so it also catches a break that the one-at-a-time run shares.
7. **The requests overlap.** In at least one order of each scenario, two or more requests are held at once. Otherwise the scenario would test nothing concurrent.

### The sign-in throttle

`src/lib/server/schedules/throttle.schedules.test.ts` runs the real `SignInThrottle` on `explore.ts`, the in-memory explorer. The password check is a fake (one user, a fixed password) behind a gate, so the explorer decides when each check answers and whether it throws. For each scenario, under every order of calls and check outcomes:

1. **Every attempt finishes.**
2. **Same answers, counts and checks as one at a time** in call order, leaving out the attempts the queue turns away: each attempt's answer (refused, signed in, throttled with its minutes, or the thrown error), every pair's and IP's live failures and block, and which attempts reached the password check. Leaving them out of the one-at-a-time run is what "counts nothing" means: the end state is the one the other attempts reach alone.
3. **One check at a time per IP.** At no point are two attempts from one IP held in their password check.
4. **The queue turns away exactly the attempts it must**, and each gets `throttled 1` without reaching the check. The test works them out from the schedule: an attempt called while its IP already has the queue limit of attempts waiting (called, not finished, not held in their check), and every attempt still waiting when the scenario's wait step runs out the 30 seconds. An attempt the queue should let in and turns away fails property 2; one it should turn away and lets in fails here.
5. **One wait timer per waiting attempt.** After every step, the running queue timers are exactly as many as the attempts waiting. An attempt that gets its turn or is turned away leaves no timer behind, so no old timer can later remove another attempt from the queue.
6. **The one-at-a-time run follows FR-04.** In the listed order the answers are the scenario's `inOrder`. A refused attempt reached the check. A throttled attempt either reached the check while unblocked and its failure started the block, or found a block, never reached the check and changed no count. A sign-in or an error changes no count.

Two attempts from different IPs can be held at once (scenarios 2, 5 and 8), and the explorer still tries every order of them.

The queue wait is a timer. The throttle takes its timer as a constructor argument (`StartTimer`), so the check passes a fake one whose timers run out only in the scenario's `30 seconds pass` step, which the explorer orders like any other call. A real `setTimeout` inside an op would be refused as ungated. Scenario 5 sets the queue limit to 1 through the constructor's `QueueRule`, so a full queue fits in four attempts; `src/lib/server/sign-in-throttle.test.ts` drives the real limit of 10 and the real 30-second timer under a faked clock.

## Run it

```sh
pnpm vitest --run src/lib/server/schedules --reporter=verbose
```

It is part of `pnpm test` too, and like the rest of the suite it needs the development PostgreSQL (`docker compose -f compose.dev.yaml up -d --wait` and a `.env` copied from `.env.example`). The throttle scenarios need no database. It takes about ten seconds. Each scenario prints how many orders it ran and how many requests were held at once, for example `the two admins demote and remove each other: 6 orders, up to 3 requests held at once` or `one IP crosses 20 failures across accounts: 230 schedules, up to 1 verifications held at once`.

To show the check can still fail, run the mutants after any change to the check or to the covered code:

```sh
node .claude/skills/store-schedules/scripts/mutants.mjs
```

It breaks the real code one way at a time, runs the check, and restores the file. The twenty-five mutants are: the last-admin check takes no row locks, it reads the admins only once, issuing a link takes no lock on the user, adding a user ignores a concurrent add of the same email, a new user commits before its audit insert, setting a password through a link leaves the sessions, sign-in does not check the password is unchanged under the lock, sign-in takes no lock on the user, the throttle does not queue attempts from one IP, the queue has no cap, the cap lets one more attempt wait, the cap counts the attempt in progress, the queue wait never runs out, an attempt whose wait ran out stays in the queue, an attempt that got its turn keeps its wait timer, the throttle records a failure before verification ends, it skips the per-IP count, a blocked sign-in still reaches password verification, the IP key keeps every IPv6 address apart, the IP key takes a /48 instead of a /64, the IP key keeps an IPv4-mapped address as IPv6, the pair count keys by the raw address, the queue and the per-IP count key by the raw address, the first-admin command takes no advisory lock, and it takes no row locks. Every line must read `KILLED`, which the script prints only when the check failed on the property that mutant breaks. The other results:

- `WRONG` means the check failed for another reason.
- `SURVIVED` means the check no longer catches that break.
- `ERROR` means the check did not run at all.
- `MISSING` means the code no longer has the line the mutant edits. Update the mutant to the new code.

The script refuses to start when a covered file has uncommitted changes. It restores the file on Ctrl-C or SIGTERM. At the end it fails if a covered file still differs from HEAD. Only a SIGKILL can leave a mutant behind; `git diff src/lib/server` shows it.

The first mutant (no row locks) fails on property 2, not 5: each scenario's third request keeps an admin, so the end state still has one. The case with no admin left is `src/lib/server/user-store.test.ts` ("refuses exactly one of two admins removing or demoting each other at once"), which fails with `[true, true]` under the same mutant.

## How it works

The check runs the real store against a real database. The ordering it controls is when each request starts and when the held audit inserts may go on.

- `holdAuditInserts` in `src/lib/server/db/test-database.ts` takes `audit_log` in EXCLUSIVE mode on a connection of its own. A first-admin command writes no audit entry, so the scenario that starts with no user uses `holdLinkWrites` instead, the same hold on `password_setup_links`: a command stops at its link write, after it decided and inserted the admin, with its locks held. A request then stops at its audit insert with its row locks held, and a request that needs one of those rows waits for that lock. SELECT still reads the audit log, so readers are not held.
- `src/lib/server/schedules/users.schedules.test.ts` starts the requests in one order. After each start it polls `pg_locks` until every request that has not finished waits for a lock, so the next request starts against a known state. It then reads the users and the audit log (property 4), releases the hold, and awaits every request.
- For the same order it runs the requests one at a time on a fresh seed, and the finished-before-release subset one at a time, and compares (properties 2 to 4).
- `reset` reseeds the users, or for a scenario that starts `empty`, truncates them, with `TRUNCATE … RESTART IDENTITY` as the owner (sessions included), so ids are 1 to 10 again, and gives user 3 a link with a known token and a known password. The audit log is append-only even for tests, so `reset` notes its last id and a run reads only the entries after it.
- Each scenario runs on its own database from the test harness (`useTestDatabase`).

Scenarios (seed users: 1 `admin@dev.local` and 2 `kanokwan.s@ssj-cr.example` are admins, 3 and 4 are viewers):

| Scenario                                    | Requests                                                                                      |
| ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| three admin actions on one user             | issue a link for user 3, edit user 3, set user 3 to admin                                     |
| the two admins demote and remove each other | admin@dev.local removes kanokwan, kanokwan demotes admin@dev.local, set user 4 to admin       |
| the same email added twice                  | add `malee@test.example`, add ` MALEE@test.example `, remove user 3                           |
| a link used while two admins replace it     | set a password through user 3's link, admin@dev.local issues user 3 a link, kanokwan does too |
| a password set through a link while that user signs in | set a new password through user 3's link, user 3 signs in with his old password, set user 3 to admin |
| a user removed while signing in             | remove user 3, user 3 signs in, set a new password through user 3's link                      |
| three first-admin commands on an empty database (no user, link-write hold) | the command for `first@test.example`, for `second@test.example`, for ` FIRST@test.example ` |
| a first-admin command while admins demote that admin and issue a link | the command for kanokwan, admin@dev.local sets user 2 to viewer, admin@dev.local issues user 2 a link |

Throttle scenarios (IP A `198.51.100.7`, IP B `203.0.113.9`, N0 to N3 four spellings of addresses in the IPv6 /64 `2001:db8:1:2::/64` (`2001:db8:1:2::5`, `2001:DB8:1:2:0:0:0:9`, `2001:0db8:0001:0002:ffff::1`, `2001:db8:1:2::77`), M `2001:db8:1:3::5` in the next /64, A' `::FFFF:198.51.100.7`, all at one time T unless named; `schedules` in the test is the number of complete orders, so a change in it means the explorer explores differently, and `turnedAway` the number of them in which the queue turns an attempt away):

| Scenario                                                      | Earlier failures                        | Attempts                                                      | In order                              |
| ------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------- | ------------------------------------- |
| three wrong passwords for a pair with three failures          | 3 for (malee, A)                        | 3 wrong for (malee, A)                                        | refused, throttled 15, throttled 15   |
| the fifth failure from IP A while the same account signs in from IP B | 4 for (malee, A)                | wrong (malee, A), right (MALEE, B), wrong (malee, B)          | throttled 15, signed in, refused      |
| one IP crosses 20 failures across accounts                    | 18 from A across 18 accounts            | wrong x from A, wrong y from A, right malee from A           | refused, throttled 15, throttled 15   |
| the right password just before and at the end of a block      | 5 for (malee, A) 15 minutes before T    | right 1 ms before T, right at T, wrong at T                  | throttled 1, signed in, refused       |
| a full queue on IP A while IP B signs in (queue limit 1)      | none                                    | wrong x, y and z from A, right malee from B                  | refused, refused, refused, signed in  |
| the wait runs out behind a password check on IP A             | none                                    | wrong x from A, wrong y from A, 30 seconds pass, right malee from A | refused, refused, (none), signed in |
| three wrong passwords from three addresses in one IPv6 /64 for a pair with three failures | 3 for (malee, N0) | wrong (malee, N1), (malee, N2), (malee, N3) | refused, throttled 15, throttled 15 |
| the fifth failure from one IPv6 /64 while the same account signs in from the next /64 | 4 for (malee, N0 to N3) | wrong (malee, N3), right (MALEE, M), wrong (malee, M) | throttled 15, signed in, refused |
| IP A and its IPv4-mapped spelling cross 20 failures across accounts | 18 across 18 accounts, from A and A' in turn | wrong x from A', wrong y from A, right malee from A' | refused, throttled 15, throttled 15 |

`src/lib/server/schedules/explore.ts` is the in-memory explorer the user store used before #26; the throttle check runs on it now. `explore.test.ts` keeps its two self-checks (an ungated timer and a diverged replay are refused).

## Bounds and what it does not cover

- Up to three requests per scenario, only the scenarios above, and only start orders. A bug that needs four requests, another mix of actions, or an interleaving inside one request's queries before its first lock is not covered.
- A request is held only at its audit insert or at a lock. Two requests that touch no common row and are not audited run to the end without overlapping. That is correct, and property 6 makes sure each scenario still overlaps somewhere.
- A failing audit insert is not a scenario here. `src/lib/server/user-store-audit.test.ts` makes every audit insert fail inside PostgreSQL and checks that each audited action leaves the users as they were.
- One server process with one pool. Two app processes behave the same at the database, but nothing here runs two.
- Times are fixed by the scenario. Setup-link and session tokens are random and are compared as `<token>`; sessions are compared as a count per user.
- A sign-in spends most of its time in argon2, outside the database, where nothing holds it. The scenarios hold it at its `FOR SHARE` lock behind an audited change of the same user (setting user 3 to admin, removing user 3). A sign-in that finishes before the next request starts is covered only as a one-at-a-time step.
- The session guard's per-request check (`validateSession`) and the expired-session cleanup are not scenarios here. `src/session-flow.test.ts` covers them with a faked clock.
- The throttle scenarios gate the password check as one call; the real `signIn` behind it is the store check above. The sign-in page's use of the throttle, the 429 answer and the lift at 15 minutes are in `src/routes/(auth)/login/sign-in-flow.test.ts`. One app process only (TD-01): two processes would keep two sets of counts.

## Reading a failure

The message names the property and the start order in the code's words, for example:

```
each request got the answer it gets one at a time, in: "admin@dev.local sets user 4 to admin" -> "kanokwan.s@ssj-cr.example sets user 1 to viewer" -> "admin@dev.local removes kanokwan"
```

Below it, vitest prints the expected and actual values as a diff. Read it as: started in that order and overlapped, a request got this answer; one at a time, it got that one. A `neither finished nor waits` error means a request stayed busy for five seconds without waiting for a lock: look for a hang or a lock this check does not know about.

Decide whether it is a bug or drift:

- **A bug in the code.** The order is one real requests can produce, and the property is one the code promises (the doc comments in `user-store.ts` state them). Report it with the order. Do not weaken the property or remove the scenario to make it pass.
- **Drift in the check.** An intended behavior change makes a property wrong (for example, a new audited action, or an action that may now commit before its audit). Update the property in the same change as the code, say why in the commit, rerun the check and the mutants.

## Coverage record

| Code                              | What the check covers                                                                                                   |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `src/lib/server/user-store.ts`    | `addUser`, `issueLink`, `removeUser`, `changeRole`, `editUser`, `useLink` (with the sessions it ends), the row locks, the last-admin and self checks |
| `src/lib/server/first-admin.ts`   | `createFirstAdmin`: the advisory lock, the row locks, created, reissued and refused against concurrent commands and admin actions |
| `src/lib/server/session.ts`       | `signIn`: the share lock on the user and the unchanged-hash check before the session insert                              |
| `src/lib/server/sign-in-throttle.ts` | `SignInThrottle.attempt`: the per-IP queue with its cap and wait, the block check before verification, the pair and IP counts and blocks; `ipKey` and `pairKey`: one key per IPv6 /64 and per IPv4 address, for the queue and both counts |
| `src/lib/server/audit-log.ts`     | `appendAudit` inside the caller's transaction                                                                           |
| `src/lib/server/db/schema.ts`     | the unique email and one-link-per-user indexes the store relies on, and the sessions' cascade on user removal          |

Synced at commit `ae41c359b778a10c02c0831116817fd5ce3f1ebf`: the check describes the covered code as it is at that commit.

To see whether the check needs another look:

```sh
git log --oneline ae41c359b778a10c02c0831116817fd5ce3f1ebf..HEAD -- src/lib/server/user-store.ts src/lib/server/first-admin.ts src/lib/server/session.ts src/lib/server/audit-log.ts src/lib/server/db/schema.ts src/lib/server/sign-in-throttle.ts
```

Move the sync commit forward only after you read those commits, confirm the scenarios still match the code, and see both the check pass and every mutant killed at the new commit. `/maintain-formal-verification-skill` walks through that.

## Extending it

- **A new store action.** Add it to a scenario with the actions it can conflict with: the same user, or the admins for anything that can change the admin count. Add a mutant that removes the lock or the transaction it relies on.
- **A new table a request changes.** Read it in `observe`, so properties 3 and 4 cover it, and reset it in `reset`.
- **A new await inside a throttled attempt** besides the password check. Gate it in `throttle.schedules.test.ts`, or the explorer refuses the run as ungated. A new timer goes through the constructor's `StartTimer`, and a scenario step fires it.
- **A new await outside the database** (a mail, a file) inside a change. This check holds requests only at database locks. Hold the new call too, or test its ordering elsewhere, and say so here.

### When tickets #29 to #31 land

Change this skill in the same pull request as the ticket. Never leave it passing against code that no longer runs.

- **#29, the first-admin command.** Done: `createFirstAdmin` runs here as a request in the last two scenarios. The command's own process, its output and its exit codes are in `src/lib/server/first-admin.test.ts`.
- **#31, CI.** The schedule test is part of `pnpm test`, so CI's Vitest step runs it, with the PostgreSQL service the rest of the suite needs. The hold reads `pg_locks` and `pg_stat_activity`, which every role may read. `mutants.mjs` does not run in CI. It edits source files and runs the check once per mutant. Run it on your machine when the check or the covered code changes, and give its result in the pull request.
