---
name: store-schedules
description: Concurrency check of as-dashboard's user store and sign-in in PostgreSQL (authorized users, password setup links and sessions). It runs the real store code against a real database with every start order of up to three concurrent admin requests, setup-link uses or sign-ins, holds each at its audit insert so they overlap, and compares each run with the same requests one at a time. Use when a change touches src/lib/server/user-store.ts or src/lib/server/session.ts, their locks or transactions, the audit writer in audit-log.ts, or the schema of authorized_users, password_setup_links or sessions, or when asked whether concurrent admin actions can lose a change, show an unaudited one, remove the last admin, or leave a session alive after a password change or a removal.
---

# Store schedules

## What it promises

The user store keeps authorized users and their setup links in PostgreSQL (#26). Each admin action and its audit entry are one transaction (OQ-26, FR-24). The rows a change decides on are locked first, always in ascending user id: removing or demoting locks the user and every admin row with `SELECT … FOR UPDATE` and reads them again once it holds them (FR-07, FR-08); issuing a link or editing locks the user's row; using a link locks the user's row, then deletes the link by its token hash (FR-02). Adding a user lets a concurrent add of the same email win and refuses the second as a duplicate (FR-05).

Sessions (#27): using a link also deletes every session of the user in its transaction (FR-02), and removing a user deletes them through the foreign key's cascade (FR-07). A sign-in verifies the password with argon2 before it takes any lock, then holds the user's row `FOR SHARE` and inserts the session only if the password hash is still the one it verified.

Imports run one after another through `pg_advisory_xact_lock`. `src/lib/server/data-store.test.ts` covers them against a real database: two concurrent imports of the same sites, a constraint failure and a forced audit insert failure.

The harm if that breaks: two admins acting at once both pass the last-admin check and no admin remains, a check reads a stale admin list and refuses a change it should allow, two links issued at once collide or both survive, a duplicate email surfaces as a server error, a change shows before its audit entry commits, or a sign-in racing a new password keeps a session the password change should have ended.

## What the check proves

For each scenario below, for every start order of its requests, the real code against PostgreSQL satisfies all of these:

1. **Every request finishes.** No request deadlocks or waits forever. A request that throws counts as an answer and must match.
2. **Same answers as one at a time.** Each request returns what it returns when the requests run one after another in that start order. This rules out lost updates, stale reads, and a duplicate email or a second link turning into an error.
3. **Same end state.** The users table (as the Users page reads it), the number of sessions each user has, and the run's audit entries equal that one-at-a-time run. Audit entries are compared without ids and times, because two inserts released together may take ids in either order.
4. **Nothing shows before its audit.** While the requests are held at their audit inserts, a reader sees exactly the state the requests that already finished leave when run one at a time: no held change shows, and no audit entry yet.
5. **An admin always remains.** Both while held and at the end.
6. **No session outlives a password set through a link.** User 3 signs in only with his seeded password. Whenever he has a session, that password still signs him in: held, at the end, and in the one-at-a-time run. This one does not compare with a one-at-a-time run, so it also catches a break that the one-at-a-time run shares.
7. **The requests overlap.** In at least one order of each scenario, two or more requests are held at once. Otherwise the scenario would test nothing concurrent.

## Run it

```sh
pnpm vitest --run src/lib/server/schedules --reporter=verbose
```

It is part of `pnpm test` too, and like the rest of the suite it needs the development PostgreSQL (`docker compose -f compose.dev.yaml up -d --wait` and a `.env` copied from `.env.example`). It takes about ten seconds. Each scenario prints how many orders it ran and how many requests were held at once, for example `the two admins demote and remove each other: 6 orders, up to 3 requests held at once`.

To show the check can still fail, run the mutants after any change to the check or to the covered code:

```sh
node .claude/skills/store-schedules/scripts/mutants.mjs
```

It breaks the real code one way at a time, runs the check, and restores the file. The eight mutants are: the last-admin check takes no row locks, it reads the admins only once, issuing a link takes no lock on the user, adding a user ignores a concurrent add of the same email, a new user commits before its audit insert, setting a password through a link leaves the sessions, sign-in does not check the password is unchanged under the lock, and sign-in takes no lock on the user. Every line must read `KILLED`, which the script prints only when the check failed on the property that mutant breaks. The other results:

- `WRONG` means the check failed for another reason.
- `SURVIVED` means the check no longer catches that break.
- `ERROR` means the check did not run at all.
- `MISSING` means the code no longer has the line the mutant edits. Update the mutant to the new code.

The script refuses to start when a covered file has uncommitted changes. It restores the file on Ctrl-C or SIGTERM. At the end it fails if a covered file still differs from HEAD. Only a SIGKILL can leave a mutant behind; `git diff src/lib/server` shows it.

The first mutant (no row locks) fails on property 2, not 5: each scenario's third request keeps an admin, so the end state still has one. The case with no admin left is `src/lib/server/user-store.test.ts` ("refuses exactly one of two admins removing or demoting each other at once"), which fails with `[true, true]` under the same mutant.

## How it works

The check runs the real store against a real database. The ordering it controls is when each request starts and when the held audit inserts may go on.

- `holdAuditInserts` in `src/lib/server/db/test-database.ts` takes `audit_log` in EXCLUSIVE mode on a connection of its own. A request then stops at its audit insert with its row locks held, and a request that needs one of those rows waits for that lock. SELECT still reads the audit log, so readers are not held.
- `src/lib/server/schedules/users.schedules.test.ts` starts the requests in one order. After each start it polls `pg_locks` until every request that has not finished waits for a lock, so the next request starts against a known state. It then reads the users and the audit log (property 4), releases the hold, and awaits every request.
- For the same order it runs the requests one at a time on a fresh seed, and the finished-before-release subset one at a time, and compares (properties 2 to 4).
- `reset` reseeds the users with `TRUNCATE … RESTART IDENTITY` as the owner (sessions included), so ids are 1 to 10 again, and gives user 3 a link with a known token and a known password. The audit log is append-only even for tests, so `reset` notes its last id and a run reads only the entries after it.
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

`src/lib/server/schedules/explore.ts` is the in-memory explorer the user store used before #26. No store goes through it now. `explore.test.ts` keeps its two self-checks (an ungated timer and a diverged replay are refused) until #28 uses it.

## Bounds and what it does not cover

- Up to three requests per scenario, only the four scenarios above, and only start orders. A bug that needs four requests, another mix of actions, or an interleaving inside one request's queries before its first lock is not covered.
- A request is held only at its audit insert or at a lock. Two requests that touch no common row and are not audited run to the end without overlapping. That is correct, and property 6 makes sure each scenario still overlaps somewhere.
- A failing audit insert is not a scenario here. `src/lib/server/user-store-audit.test.ts` makes every audit insert fail inside PostgreSQL and checks that each audited action leaves the users as they were.
- One server process with one pool. Two app processes behave the same at the database, but nothing here runs two.
- Times are fixed by the scenario. Setup-link and session tokens are random and are compared as `<token>`; sessions are compared as a count per user.
- A sign-in spends most of its time in argon2, outside the database, where nothing holds it. The scenarios hold it at its `FOR SHARE` lock behind an audited change of the same user (setting user 3 to admin, removing user 3). A sign-in that finishes before the next request starts is covered only as a one-at-a-time step.
- The session guard's per-request check (`validateSession`) and the expired-session cleanup are not scenarios here. `src/session-flow.test.ts` covers them with a faked clock.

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
| `src/lib/server/session.ts`       | `signIn`: the share lock on the user and the unchanged-hash check before the session insert                              |
| `src/lib/server/audit-log.ts`     | `appendAudit` inside the caller's transaction                                                                           |
| `src/lib/server/db/schema.ts`     | the unique email and one-link-per-user indexes the store relies on, and the sessions' cascade on user removal          |

Synced at commit `6ec660d32157246d0b8c8b6f93fba33e35ffcff8`: the check describes the covered code as it is at that commit.

To see whether the check needs another look:

```sh
git log --oneline 6ec660d32157246d0b8c8b6f93fba33e35ffcff8..HEAD -- src/lib/server/user-store.ts src/lib/server/session.ts src/lib/server/audit-log.ts src/lib/server/db/schema.ts
```

Move the sync commit forward only after you read those commits, confirm the scenarios still match the code, and see both the check pass and every mutant killed at the new commit. `/maintain-formal-verification-skill` walks through that.

## Extending it

- **A new store action.** Add it to a scenario with the actions it can conflict with: the same user, or the admins for anything that can change the admin count. Add a mutant that removes the lock or the transaction it relies on.
- **A new table a request changes.** Read it in `observe`, so properties 3 and 4 cover it, and reset it in `reset`.
- **A new await outside the database** (a mail, a file) inside a change. This check holds requests only at database locks. Hold the new call too, or test its ordering elsewhere, and say so here.

### When tickets #28 to #31 land

Change this skill in the same pull request as the ticket. Never leave it passing against code that no longer runs.

- **#28, throttling.** The counters are in memory (TD-08). A sign-in awaits password verification between reading the counters and recording a failure, which is the kind of interleaving `explore.ts` checks. Write `src/lib/server/schedules/throttle.schedules.test.ts` on `explore.ts`, as `stores.schedules.test.ts` did for the in-memory user store before #26 (`git show b1d0cb8:src/lib/server/schedules/stores.schedules.test.ts`). Add:
  - **A `throttle` store** in its `Seen`. Observe each (lower-cased email, IP) pair's and each IP's failures and the time its block ends, through what #28 exports. Reset it in `reset`.
  - **Gates on the sign-in's awaited outside calls**, through `vi.mock` as for `appendAudit`: the user lookup, the argon2 verification and the session insert.
  - **Ops**: sign-in attempts, each with a fixed `now`, email, password and IP.
  - **Scenarios**: three concurrent wrong passwords for one pair that already has two failures. The fifth failure blocks the pair and no failure is lost. The same email from another IP is not blocked. One IP with 18 earlier failures across accounts, and three attempts that cross 20, blocks the IP. The right password while blocked is refused. For the clock, give one attempt `now` at the block's start plus 15 minutes and one at just under, so the scenario shows the block lifting at exactly 15 minutes.
  - **Properties**: the counters and answers equal one attempt at a time in call order, and an attempt refused for a block does not reach password verification, if #28 decides that.
  - **Mutants**: record the failure before verification ends, and skip the per-IP counter.
- **#29, the first-admin command.** It runs in its own process, but its store function can run here as a request. Add a scenario of two first-admin commands at once and one racing an admin action, so exactly one first admin is created.
- **#31, CI.** The schedule test is part of `pnpm test`, so CI's Vitest step runs it, with the PostgreSQL service the rest of the suite needs. The hold reads `pg_locks` and `pg_stat_activity`, which every role may read. `mutants.mjs` does not run in CI. It edits source files and runs the check five times. Run it on your machine when the check or the covered code changes, and give its result in the pull request.
