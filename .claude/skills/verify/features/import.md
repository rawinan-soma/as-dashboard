# Data import

An admin uploads an xlsx file. The app checks it at once, shows what it would replace, and replaces those kinds only on confirm. It keeps the original file, which the history list offers for download, and the map shows the new data.

## Sub-features

- `import-check` checks a chosen file and offers `ยืนยัน แทนที่ <kinds>`.
- `import-confirm` replaces the kinds and shows `ดูบนแผนที่`.
- `import-history` lists the file under `ประวัติการนำเข้า` with a download link `/admin/import/<id>`.
- `import-template` downloads the blank template from `/admin/import/template`.

## How to get to it (user POV)

- Admin header link `นำเข้า`, or `/admin/import`. Choose a file or drop it on the upload area.

## Driving it with Playwright

Preconditions:

- A running instance (`launch.sh <port>`). The journey signs in as the admin.
- A valid file. The journey writes one with `make-workbook.mjs` into its evidence folder (`verify-import.xlsx`, codes starting with 88) and uploads it under a long Thai file name.

- **Note the map.** Run `drive.mjs <port> import`. It counts `.place-marker` on `/` (fact `markersBefore`).
- **Upload.** It sets `#file` to the workbook. The check runs on choose and the button `ยืนยัน แทนที่ ...` appears.
- **Confirm.** It chooses that button. The link `ดูบนแผนที่` appears.
- **Download the stored file.** It follows the first `/admin/import/<id>` link in the history section. The SHA-256 equals the upload's (fact `storedFileMatchesUpload`).
- **Check the produce groups.** On `/`, `ตลาดทดสอบ`, `โรงสีทดสอบ` and `แผงผักทดสอบ` each hold one total result of 0.25 mg/kg. The first (ข้าวขัดสี) shows ต้องตรวจ inorganic, the other two (ข้าวกล้อง, พืชอื่น) ไม่เกินเกณฑ์ (fact `produceAt0.25Total`).
- **Read the audit entry.** The newest row of `/admin/audit` holds the whole file name and all seven kinds, inside its cell (fact `auditEntry`).
- **Proof.** The marker count on `/` changes (fact `markersAfter`, 13 on the seed with the valid file). Screenshots `01` to `04`, `05` to `07` for the three produce places and `08` for the audit entry.

## Gotchas

- The file input is visually hidden (`sr-only`). Use `setInputFiles` on `#file`, not a click.
- The valid file replaces every kind, so after it the seed map is gone until a relaunch.
- Not every imported place shows a marker; the default time range hides places without a result in range.
