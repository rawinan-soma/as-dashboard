---
name: store-schedules
description: Exhaustive schedule check of as-dashboard's in-memory user store and its one-at-a-time queue, whose audit entries go to PostgreSQL. It runs the real store code under every order of concurrent admin requests and every audit-append success or failure, up to three requests. Use when a change touches src/lib/server/one-at-a-time.ts, user-store.ts or the audit writer in audit-log.ts, adds a store change or an await inside one, or when asked whether concurrent admin actions can lose a change or show an unaudited one.
---

# Store schedules

## What it promises

The in-memory user store changes state one request at a time, in call order. A change reads the state, awaits its audit insert into PostgreSQL, then swaps the state in one assignment (OQ-26, FR-24).

Imports and the audit log live in PostgreSQL since #25. An import is one transaction that takes `pg_advisory_xact_lock`, so imports run one after another inside the database, which this in-process explorer cannot see. `src/lib/server/data-store.test.ts` covers them against a real database: two concurrent imports of the same sites, a constraint failure and a forced audit insert failure.

The harm if that breaks: two admins acting at once lose one admin's change while both audit entries stay, an admin sees a change whose audit append then fails, or the last admin is removed.

## What the check proves

For each scenario below, for every schedule up to its bound, the real code satisfies all of these:

1. **Every request finishes.** No request is left waiting, and a failed append refuses only its own request, never a later one.
2. **Same answers as one at a time.** Each request returns what it returns when the requests run one after another in call order, with the same append outcomes. This rules out lost updates and stale reads.
3. **Same end state.** The users and the run's audit entries equal that one-at-a-time run. Audit ids, counted from the run's start, go up from 1 with no gap.
4. **One change at a time.** At no point are two audit appends in flight.
5. **Nothing shows before its audit.** While a change's audit append is in flight, readers see the state from before that change.
6. **A failed append changes nothing.** In the one-at-a-time run, a request whose append fails rejects and leaves the users and the audit log as they were.
7. **Audited changes write one entry.** A change by an audited action (`add_user`, `remove_user`, `issue_link`, `change_role`) writes exactly one entry of that action. A request that changes nothing, or `editUser`, writes none.
8. **An admin always remains.** Every state a reader can see has at least one admin.

## Run it

```sh
pnpm vitest --run src/lib/server/schedules --reporter=verbose
```

It is part of `pnpm test` too, and like the rest of the suite it needs the development PostgreSQL (`docker compose -f compose.dev.yaml up -d --wait` and a `.env` copied from `.env.example`). It takes about seven seconds. Each scenario prints how many schedules it covered, for example `the two admins demote and remove each other: 192 schedules, 40 call orders and outcomes`, and the test asserts that exact count. A different count means the explorer or a store's awaits changed. Find out why before you update the number.

To show the check can still fail, run the mutants after any change to the check or to the covered code:

```sh
node .claude/skills/store-schedules/scripts/mutants.mjs
```

It breaks the real code one way at a time, runs the check, and restores the file. The four mutants are: the user store skips the queue, swaps before its audit append, or awaits a timer outside the gate, and a rejected change blocks the queue. Every line must read `KILLED`, which the script prints only when the check failed on the property that mutant breaks. The other results:

- `WRONG` means the check failed for another reason.
- `SURVIVED` means the check no longer catches that break.
- `ERROR` means the check did not run at all.
- `MISSING` means the code no longer has the line the mutant edits. Update the mutant to the new code.

The script refuses to start when a covered file has uncommitted changes. It restores the file on Ctrl-C or SIGTERM. At the end it fails if a covered file still differs from HEAD. Only a SIGKILL can leave a mutant behind; `git diff src/lib/server` shows it.

## How it works

The check is a stateless model checker over the real code, not a model of it. JavaScript runs one thing at a time, so the only freedom in ordering is when each request calls a store and when each awaited outside call finishes and whether it fails. The only outside call is the audit append, which inserts into PostgreSQL.

- `src/lib/server/schedules/explore.ts` holds each `appendAudit` call until the explorer settles it (`Gates.gate`), tags each call with its request through `AsyncLocalStorage`, and walks every schedule depth first. It replays each schedule on fresh stores and runs it to the end, so no store queue is left waiting on a held call. `Gates.settle` releases a held call, and throws `replay diverged` when a replay asks for a call that is not held. Between two events, `Gates.quiet` waits for released calls to finish, their database round trip included, and then for all promise work (`setImmediate`). A released call's own socket I/O is part of that call, so it is not counted as ungated.
- An `async_hooks` hook refuses any run in which a request starts async work outside a gate, such as a timer, a socket or file I/O. Such work could finish in an order the explorer never chose, so a pass would skip schedules. The error names the request and the resource type: `ungated async work: "<request>" (Timeout). Wrap that outside call in gates.gate.` A synchronous `randomBytes` call is allowed. Its async form is refused.
- `src/lib/server/schedules/stores.schedules.test.ts` mocks `appendAudit` through the gate, defines the scenarios, and checks properties 1 to 8. Two more tests show the explorer refusing an ungated timer and a diverged replay.
- Each scenario runs on its own database from the test harness (`useTestDatabase` in `src/lib/server/db/test-database.ts`). The audit log is append-only even for tests, so `reset` cannot empty it. It records the last audit id instead, and `observe` reads only the entries after it, numbered from 1.
- A failed append throws `AppendFailed` (`append failed`) where the real insert would throw, without reaching the database, so no identity value is used up.

Scenarios (seed users: 1 `admin@dev.local` and 2 `kanokwan.s@ssj-cr.example` are admins, 3 and 4 are viewers):

| Scenario                                       | Requests                                                                                |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| three admin actions on one user                | issue a link for user 3, edit user 3, set user 3 to admin                               |
| the two admins demote and remove each other    | admin@dev.local removes kanokwan, kanokwan demotes admin@dev.local, set user 4 to admin |
| the same email added twice                     | add `malee@test.example`, add `MALEE@test.example`, remove user 3                       |

#25 removed the two scenarios that held an import: an import no longer runs through the in-memory queue.

## Bounds and what it does not cover

- Up to three requests per scenario, only the five scenarios above. A bug that needs four requests or another mix of actions is not covered.
- It covers one server process. Two processes, or concurrency inside the database, are a different system. Imports are such a case: see "What it promises".
- `useLink` (setting a password through a setup link) and the readers (`userRows`, `auditPage`) take part only as observers, not as requests.
- The audit append is the only awaited outside call. If a change adds another await on outside work (a database call, a file write), the check refuses the run until you gate that call too.
- Ids and dates are fixed by the scenario input. Setup-link tokens are random and are compared as `<token>`.

## Reading a failure

The message names the property and the schedule as steps in the code's words, for example:

```
"issue a link for user 3" invisible until its audit append ends after step 1 of: call "issue a link for user 3" -> call "edit user 3" -> ... -> audit append of "issue a link for user 3" succeeds
```

Below it, vitest prints the expected and actual state as a diff. Read it as: after those steps, a reader saw this; one at a time, they would have seen that.

Decide whether it is a bug or drift:

- **A bug in the code.** The schedule is one real requests can produce, and the property is one the code promises (the doc comments in `one-at-a-time.ts`, `user-store.ts` and `data-store.ts` state them). Report it with the schedule. Do not weaken the property or remove the scenario to make it pass.
- **Drift in the check.** An intended behavior change makes a property wrong (for example, a new action that is audited, or a new outside call). Update the property or the gate in the same change as the code, say why in the commit, rerun the check and the mutants.

## Coverage record

| Code                              | What the check covers                                                                                    |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/lib/server/one-at-a-time.ts` | `oneAtATime`: call order, a rejection does not block the queue                                           |
| `src/lib/server/user-store.ts`    | `addUser`, `issueLink`, `removeUser`, `changeRole`, `editUser`, `commit`, the last-admin and self checks |
| `src/lib/server/audit-log.ts`     | `appendAudit` into PostgreSQL, as the gated outside call                                                 |

Synced at commit `24e4da95cd9de342ab7291d07303098317cdca38`: the check describes the covered code as it is at that commit.

To see whether the check needs another look:

```sh
git log --oneline 24e4da95cd9de342ab7291d07303098317cdca38..HEAD -- src/lib/server/one-at-a-time.ts src/lib/server/user-store.ts src/lib/server/audit-log.ts
```

Move the sync commit forward only after you read those commits, confirm the gate and the scenarios still match the code, and see both the check pass and every mutant killed at the new commit. `/maintain-formal-verification-skill` walks through that.

## Extending it

- **A new store action.** Add it to a scenario with the actions it can conflict with. Give it its audit action, or `null` when it is never audited. Update the scenario's `schedules` count after you check why it changed.
- **A new store.** Add its readable state to `Seen` and `observe`, its tag to `Store`, and a mutant for it in `scripts/mutants.mjs`.
- **A new awaited outside call.** Mock it through `gates.gate`, as `appendAudit` is. The explorer then also tries its success and its failure.

### When tickets #26 to #31 land

Change this skill in the same pull request as the ticket. Never leave it passing against code that no longer runs.

- **#26, users and links move to PostgreSQL.** Transactions and `SELECT … FOR UPDATE` replace the user store's queue, so nothing in memory is left for these scenarios. Delete them and their mutants, and delete `one-at-a-time.ts` if nothing imports it. The properties move to #26's database tests. "Two admins removing or demoting the last two admins at the same moment: exactly one is refused" is scenario 2 here. Keep `explore.ts` for #28. If #28 is not ready, mark this skill retired in its description.
- **#27, sign-in sessions.** Sessions live in PostgreSQL. Their races (expiry, a removed user, a password set through a link) are database tests in #27, not scenarios here. Sign-in adds in-memory state only with #28.
- **#28, throttling.** The counters are in memory (TD-08). A sign-in awaits password verification between reading the counters and recording a failure, which is the kind of interleaving this explorer checks. Add:
  - **A `throttle` store** in `Seen`. Observe each (lower-cased email, IP) pair's and each IP's failures and the time its block ends, through what #28 exports. Reset it in `reset`.
  - **Gates on the sign-in's awaited outside calls**, through `vi.mock` as for `appendAudit`: the user lookup, the argon2 verification and the session insert.
  - **Ops**: sign-in attempts, each with a fixed `now`, email, password and IP.
  - **Scenarios**: three concurrent wrong passwords for one pair that already has two failures. The fifth failure blocks the pair and no failure is lost. The same email from another IP is not blocked. One IP with 18 earlier failures across accounts, and three attempts that cross 20, blocks the IP. The right password while blocked is refused. For the clock, give one attempt `now` at the block's start plus 15 minutes and one at just under, so the scenario shows the block lifting at exactly 15 minutes.
  - **Properties**: the counters and answers equal one attempt at a time in call order, and an attempt refused for a block does not reach password verification, if #28 decides that.
  - **Mutants**: record the failure before verification ends, and skip the per-IP counter.
- **#29, the first-admin command.** It runs in its own process against PostgreSQL. Its race, two commands at once creating two first admins, or the command racing an admin action, needs two database connections. That is a test in #29, not here.
- **#31, CI.** The schedule test is part of `pnpm test`, so CI's Vitest step runs it, with the PostgreSQL service the rest of the suite needs. It still checks only the in-memory user store. It is not a database concurrency test. `mutants.mjs` does not run in CI. It edits source files and runs the suite six times. Run it on your machine when the check or the covered code changes, and give its result in the pull request.
