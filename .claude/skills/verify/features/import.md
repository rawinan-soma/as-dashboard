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
- A valid file. The journey writes one with `make-workbook.mjs` into its evidence folder (`verify-import.xlsx`, codes starting with 88).

- **Note the map.** Run `drive.mjs <port> import`. It counts `.place-marker` on `/` (fact `markersBefore`).
- **Upload.** It sets `#file` to the workbook. The check runs on choose and the button `ยืนยัน แทนที่ ...` appears.
- **Confirm.** It chooses that button. The link `ดูบนแผนที่` appears.
- **Download the stored file.** It follows the first `/admin/import/<id>` link in the history section. The SHA-256 equals the upload's (fact `storedFileMatchesUpload`).
- **Proof.** The marker count on `/` changes (fact `markersAfter`, 10 on the seed with the valid file). Screenshots `01` to `04`.

## Gotchas

- The file input is visually hidden (`sr-only`). Use `setInputFiles` on `#file`, not a click.
- The valid file replaces every kind, so after it the seed map is gone until a relaunch.
- Not every imported place shows a marker; the default time range hides places without a result in range.
