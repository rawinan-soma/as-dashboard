---
name: store-schedules
description: Exhaustive schedule check of as-dashboard's server stores (user store, data store, audit log, one-at-a-time queue). It runs the real store code under every order of concurrent admin requests and every audit-append success or failure, up to three requests. Use when a change touches src/lib/server/one-at-a-time.ts, user-store.ts, data-store.ts or audit-log.ts, adds a store change or an await inside one, or when asked whether concurrent admin actions can lose a change or show an unaudited one.
---

# Store schedules

## What it promises

The stores change state one request at a time, in call order. A change reads the state, awaits its audit append, then swaps the state in one assignment (OQ-26, FR-24).

The harm if that breaks: two admins acting at once lose one admin's change while both audit entries stay, an admin sees a change whose audit append then fails, or the last admin is removed.

## What the check proves

For each scenario below, for every schedule up to its bound, the real code satisfies all of these:

1. **Every request finishes.** No request is left waiting, even after an earlier append failed.
2. **Same answers as one at a time.** Each request returns what it returns when the requests run one after another in call order, with the same append outcomes. This rules out lost updates and stale reads.
3. **Same end state.** The users table, the data store (kinds and import history) and each store's audit entries equal that one-at-a-time run. Audit ids count up from 1 with no gap.
4. **One change at a time.** At no point does one store have two audit appends in flight.
5. **Nothing shows before its audit.** While a change's audit append is in flight, readers see the state from before that change.
6. **A failed append changes nothing.** In the one-at-a-time run, a request whose append fails rejects and leaves users, data and the audit log as they were.
7. **Audited changes write one entry.** A change by an audited action (`add_user`, `remove_user`, `issue_link`, `change_role`, `import`) writes exactly one entry of that action. A request that changes nothing, or `editUser`, writes none.
8. **An admin always remains.** Every state a reader can see has at least one admin.

## Run it

```sh
pnpm vitest --run src/lib/server/schedules --reporter=verbose
```

It is part of `pnpm test` too. It takes about one second. Each scenario prints how many schedules it covered, for example `the two admins demote and remove each other: 192 schedules, 40 call orders and outcomes`.

To show the check can still fail, run the mutants after any change to the check or to the covered code:

```sh
node .claude/skills/store-schedules/scripts/mutants.mjs
```

It breaks the real code one way at a time (skip the queue, swap before the append, let a rejected change block the queue, in each store), runs the check, and restores the file. Every line must read `KILLED`. `SURVIVED` means the check no longer catches that break. `MISSING` means the code no longer has the line the mutant edits: update the mutant to the new code. Check `git status` afterwards. A killed run leaves no edits.

## How it works

The check is a stateless model checker over the real code, not a model of it. JavaScript runs one thing at a time, so the only freedom in ordering is when each request calls a store and when each awaited outside call finishes and whether it fails. The only outside call is the audit append.

- `src/lib/server/schedules/explore.ts` holds each `appendAudit` call until the explorer settles it (`Gates.gate`), tags each call with its request through `AsyncLocalStorage`, and walks every schedule depth first. It replays each schedule on fresh stores and runs it to the end, so no store queue is left waiting on a held call. Between two events it lets all promise work finish (`setImmediate`).
- `src/lib/server/schedules/stores.schedules.test.ts` mocks `appendAudit` through the gate, defines the scenarios, and checks properties 1 to 8. The import path passes an `audit` callback that calls the gated `appendAudit`, as `src/routes/(app)/admin/import/+page.server.ts` does.
- A failed append throws `AppendFailed` (`append failed`) where the real append would throw.

Scenarios (seed users: 1 `admin@dev.local` and 2 `kanokwan.s@ssj-cr.example` are admins, 3 and 4 are viewers):

| Scenario                                       | Requests                                                                                |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| three admin actions on one user                | issue a link for user 3, edit user 3, set user 3 to admin                               |
| the two admins demote and remove each other    | admin@dev.local removes kanokwan, kanokwan demotes admin@dev.local, set user 4 to admin |
| the same email added twice                     | add `malee@test.example`, add `MALEE@test.example`, remove user 3                       |
| three imports with overlapping kinds           | import water, import water and sediment, import village                                 |
| an import and user changes share the audit log | import water, add a user, set user 4 to admin                                           |

## Bounds and what it does not cover

- Up to three requests per scenario, only the five scenarios above. A bug that needs four requests or another mix of actions is not covered.
- It covers one server process. Two processes, or a database, are a different system.
- `useLink` (setting a password through a setup link) and the readers (`userRows`, `currentData`, `importHistory`, `auditPage`) take part only as observers, not as requests.
- The audit append is the only awaited outside call. If a change adds another await on outside work (a database call, a file write), gate it too or the check never pauses there.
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
| `src/lib/server/data-store.ts`    | `replaceKinds` with its `audit` callback                                                                 |
| `src/lib/server/audit-log.ts`     | `appendAudit` ids, as the gated outside call                                                             |

Synced at commit `c252f906ef30b6dbfa88eb1ccce6e15865ca9a4c`: the check describes the covered code as it is at that commit.

To see whether the check needs another look:

```sh
git log --oneline c252f906ef30b6dbfa88eb1ccce6e15865ca9a4c..HEAD -- src/lib/server/one-at-a-time.ts src/lib/server/user-store.ts src/lib/server/data-store.ts src/lib/server/audit-log.ts
```

Move the sync commit forward only after you read those commits, confirm the gate and the scenarios still match the code, and see both the check pass and every mutant killed at the new commit. `/maintain-formal-verification-skill` walks through that.

## Extending it

- **A new store action.** Add it to a scenario with the actions it can conflict with, and give it its audit action, or `null` when it is never audited.
- **A new store.** Add its readable state to `Seen` and `observe`, its tag to `Store`, and a mutant for it in `scripts/mutants.mjs`.
- **The stores move to PostgreSQL.** The in-memory queue goes away. The promises become database transactions, and this check no longer describes the code. Retire it or rewrite the scenarios against a test database in the same change. Do not leave it passing against code that no longer runs.
