# Executive Summary: Arsenic map dashboard (Dashboard แผนที่สารหนู)

| | |
|---|---|
| **Prepared for** | The repo owner, as approver of the pilot |
| **Prepared by** | Document-writer (AI documentation bot), from the code on `dev` |
| **Date** | 2026-12-10 |
| **Version** | 1.0 (pilot release, spec #23) |
| **Full documentation** | Product and technical specs in [`docs/specs/`](specs/), the operator runbook in [`docs/runbook.md`](runbook.md), and the change list in [`CHANGELOG.md`](../CHANGELOG.md) |

---

## 1. Overview

The arsenic map dashboard is ready to go into the pilot. It shows arsenic results for villages, water, aquatic animals and sediment on one map. Each result is judged only against its own Thai standard. Only people an admin has added can sign in and see the data. Data now lives in a real database, and an operator can install, back up and restore the system on the project's own server by following a written runbook.

## 2. Problem and Need

Before this work, every screen existed, but nothing behind them was real. The dashboard could not hold real data safely.

- **Data was lost on every restart.** Imports, users and the admin action log lived only in the server's memory.
- **Nobody really signed in.** Every visitor was treated as a viewer, so anyone who reached the site could have seen the sensitive village screening counts.
- **There was nothing to install.** No database, no packaged app, no automatic checks and no backup existed, so the operator could not deploy it.

## 3. Objectives and Scope

**Objectives**

1. Keep every import, original file, user and admin action safe across restarts.
2. Let only authorized people see the data.
3. Give the operator a repeatable way to install, update, back up, restore and finally delete the system.

**In scope:** the database, sign-in, the first-admin command, the packaged app, automatic checks, nightly backups, and the operator runbook.

**Out of scope:** new screens or new features for users, a sign-out button, sending email, phone support, monitoring and alerts, and off-site backups. Later phases are decided in the review after the pilot.

## 4. How the System Works

**Primary users:** viewers (about 30 field health staff and decision-makers), admins (1 to 3 people who import data and manage access), and the operator who runs the server.

1. The operator installs the system on the project's private server and creates the first admin with one command.
2. The admin adds each person and sends them a one-time link by hand. Each person sets their own password.
3. The admin uploads the Excel file. The file replaces the matching data in full, or the system rejects it and changes nothing.
4. Viewers sign in and read the map, the chart and each place's history.
5. Every night the server saves a copy of the database, and the server's snapshot keeps it.

## 5. Expected Benefits

| Type | Benefit | Evidence / baseline |
|---|---|---|
| Quantitative | The map with 800 places shows within 3 seconds | Automatic tests check it on every change, with made-up data. Not yet measured with real pilot data. |
| Quantitative | A 10 MB Excel file of 50,000 rows checks or imports within 60 seconds | Automatic tests check it on every change, with made-up data. |
| Qualitative | Data and the admin action log survive restarts and can be restored | A restore into a new database was tested with made-up data. |
| Qualitative | Only listed people see the village counts | Sign-in is checked on every request. A removed person loses access on their next click. |
| Qualitative | Every admin action leaves a record that nobody can edit | The database itself refuses changes to the log. |

## 6. Security and Compliance

The system holds counts per village, not data about individuals, but small villages make the counts sensitive. These safeguards protect them:

- **Sign-in for everyone.** No page or file is served without a valid session. A session ends after 8 hours without use, or 7 days after sign-in.
- **Password guessing is limited.** Repeated wrong passwords block the guessing computer for 15 minutes, not the account owner.
- **No readable passwords or links are stored.** Passwords are stored only in scrambled form, and each setup link works once within 72 hours.
- **The admin action log cannot be edited.** The database refuses any change or deletion.
- **No open door to the server.** The app is reachable only through the Cloudflare tunnel, and GitHub holds no key to the server.
- **Legal basis:** not stated in the project's documents. Confirm with the data owner before real data goes in.

## 7. Resources and Timeline

**Resources:** one private Proxmox server at the project's site, a Cloudflare account and domain for the tunnel, GitHub for the code and the packaged app, and an operator who does the server steps by hand. No budget figures are recorded.

| Milestone | Target date |
|---|---|
| All screens built | 2026-12 (done) |
| Database, sign-in and deployment built (spec #23) | 2026-12 (done, waiting for merge into `main`) |
| First install on the real server and first restore test | Not yet set |
| Real data goes in and the pilot starts | Not yet set (milestone dates are still an open question) |

## 8. Key Risks

| Risk | Level | Response |
|---|---|---|
| Backups stay on site and are not encrypted. Losing the server or its backup disk loses the data. | High | Accepted by the repo owner. No off-site copy is planned. |
| The full setup has not run on the real server or with a real tunnel yet. | Medium | The runbook makes the first install the first real check. It lists each check to do. |
| Cloudflare can read all traffic, including village counts. | Medium | Accepted by the repo owner. |
| When the tunnel or Cloudflare is down, nobody can reach the app, and nothing alerts anyone. | Not rated | Accepted. Services restart on their own, and the runbook has a weekly check. |
| Red-green colour-blind users may find the status colours hard to tell apart. | Medium | Accepted. Each marker's shape still shows its sample type. |
| Deleted files on the server's disks may be recoverable after the pilot. | Medium | Accepted. The runbook deletes the server, its snapshots and the tunnel. |

## 9. Decisions and Support Requested

- [ ] Merge the pilot release into `main`.
- [ ] After the first successful automatic build on `main`, set the published app package on GitHub to Public, so the server can download it.
- [ ] Have the operator do the first install, the tunnel setup and the backup schedule on the real server, following the runbook.
- [ ] Check whether Cloudflare's "Pseudo IPv4" setting is on. If it is, one of the password-guessing limits has no effect.
- [ ] Confirm the legal basis for holding the village counts.
- [ ] Set the milestone dates for the pilot.

## 10. Current Status and Next Steps

Everything in spec #23 is built and merged into `dev`, and it waits for the merge into `main`. These steps are not yet tested for real: a Cloudflare tunnel with a real token, starting the system on the real server, installing the nightly backup job, and the Pseudo IPv4 setting. Real data goes in only after the first restore test on the real server passes.
