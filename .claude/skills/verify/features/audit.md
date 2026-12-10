# Audit log

Admins see who imported data, added or removed users, issued setup links or changed roles, and when. The log only grows: nothing edits or deletes an entry. Viewing data and signing in are not logged.

## Sub-features

- `audit-append` shows each admin action as the newest entry, with time, actor, action and target.
- `audit-keep` keeps every earlier entry below it.
- `audit-noop` writes nothing when an admin chooses the role a user already has.

## How to get to it (user POV)

- Admin header link `บันทึกการกระทำ`, or `/admin/audit`.

## Driving it with Playwright

Preconditions:

- A running instance (`launch.sh <port>`). The journey signs in as the admin. The seed log is empty.

- **Read the newest entry.** Run `drive.mjs <port> audit`. It records the first row of the table, or none (fact `newestBefore`).
- **Change a role.** On `/admin/users` it flips the role of `thanaphon.m@sso-mcr.example` in that row's combobox and confirms in the dialog. The combobox keeps the new value.
- **Proof.** On `/admin/audit` the first row reads `เปลี่ยนบทบาท`, the target email and `admin@dev.local` (fact `newestAfter`). The second row equals `newestBefore`. Screenshots `01` and `02`.

## Gotchas

- The page shows no total count. Compare rows, not a number.
- Choosing the current role is a no-op with no entry, so the journey flips the role instead of setting `admin`.
- Editing a name or agency is not an audited action.
