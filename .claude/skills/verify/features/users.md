# Users and setup links

An admin adds a person by email, name and agency. The app shows a one-time setup link once. The person opens it, sets a password, and is sent to the sign-in page. The link then stops working and the users table shows the password as set. Users and links live in PostgreSQL, so every change survives a server restart.

## Sub-features

- `users-add` adds a user and shows the setup link dialog.
- `users-setup` sets a password through the link and lands on `/login`.
- `users-link-once` shows `ลิงก์นี้ใช้ไม่ได้แล้ว` for a used link.
- `users-status` shows `รอตั้งรหัสผ่าน` before and `ตั้งรหัสผ่านแล้ว` after.
- `users-changes` adds, issues a link, removes, changes a role and edits a name and agency through the row controls.
- `users-kept` finds each of those changes again after a restart, with its audit entry.

## How to get to it (user POV)

- Admin header link `ผู้ใช้`, or `/admin/users`. The button `เพิ่มผู้ใช้` opens the add form.
- The person opens the link the admin sent them, `/setup/<token>`.

## Driving it with Playwright

Preconditions:

- A running instance (`launch.sh <port>`). The journeys sign in as the admin.

- **Add a user.** Run `drive.mjs <port> users`. The journey fills `#add-email` with a fresh `verify-<ms>@verify.example`, `#add-realName` and `#add-agency`, then chooses `เพิ่มและออกลิงก์`. A dialog shows the email and a link matching `/setup/<43 url-safe chars>`.
- **Close the dialog.** Choose `เสร็จ`. The table has one row headed by that email with status `รอตั้งรหัสผ่าน`.
- **Set the password.** In a second tab, open the link, fill `#password` and `#confirm` with a 12+ character password and choose `ตั้งรหัสผ่าน`. The tab lands on `/login`.
- **Reuse the link.** Open it again. The heading `ลิงก์นี้ใช้ไม่ได้แล้ว` shows.
- **Proof.** After a reload, the row's status reads `ตั้งรหัสผ่านแล้ว`. Screenshots `01` to `06` cover each step.
- **Every change, then a restart.** On a fresh launch, run `drive.mjs <port> users-changes`. It adds `kept@verify.example`, issues a link for `thanaphon.m@sso-mcr.example` from its row menu (`การทำงานกับ <email>`, then `ออกลิงก์ใหม่`), removes `nongluck.t@rpst-rk.example` (`ลบผู้ใช้`, then the dialog's `ลบผู้ใช้`), sets `anucha.p@sso-wcr.example` to admin (the row's combobox, then `เปลี่ยนเป็นผู้ดูแล`), and edits `sakchai.w@ssj-cr.example` (`แก้ชื่อและหน่วยงานของ <email>`, the row's `realName` and `agency` inputs, then `บันทึก`). Then run `restart.sh <port>` and `drive.mjs <port> users-kept`.
- **Restart proof.** `users-kept` finds each change in the table and exactly four audit entries, newest first: `เปลี่ยนบทบาท`, `ลบผู้ใช้`, `ออกลิงก์ตั้งรหัสผ่าน`, `เพิ่มผู้ใช้`. The edit writes none.

## Gotchas

- The dialog's close button is `เสร็จ`, not `ปิด`.
- The link shows only once. Read it from the dialog's textbox before closing.
- The status cell is the fourth `td` of the row; the email is the row header (`th`).
- Issuing any link deletes every expired link of anyone (OQ-42). After `users-changes`, `wilaiwan.k@rpst-dk.example` reads `ไม่มีลิงก์` instead of `ลิงก์หมดอายุแล้ว`.
- `users-changes` refuses to run when `nongluck.t@rpst-rk.example` is gone already. Relaunch for the seed users.
