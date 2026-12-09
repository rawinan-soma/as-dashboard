# Full-size upload

An admin can import a file of exactly 10 MB, the import limit (OQ-12). The production server's body size limit (`BODY_SIZE_LIMIT` in `compose.yaml`) sits above it, so such an upload reaches the import's `check` and `import` actions instead of being refused by the server before them.

## Sub-features

- `big-upload-check` checks a valid 10 MB file and offers `ยืนยัน แทนที่ <kinds>`.
- `big-upload-store` imports it and stores it byte for byte.

## How to get to it (user POV)

- Admin header link `นำเข้า`, or `/admin/import`, with a 10 MB xlsx file.

## Driving it with Playwright

Preconditions:

- A `--built` or `--compose` launch: those set `BODY_SIZE_LIMIT` as production does. The dev server has no such limit, so `drive.mjs` refuses this journey there.
- The journey writes the file with `make-workbook.mjs <out> --bytes=10485760`: the valid import file padded with a picture of random bytes, which the importer ignores.

- **Upload.** `drive.mjs <port> big-upload` sets `#file` to the 10 MB file. The button `ยืนยัน แทนที่ ...` appears only after the `check` action read the whole file. Screenshot `01`.
- **Confirm.** It chooses that button, and `ดูบนแผนที่` appears after the `import` action stored it. Screenshot `02`.
- **Proof.** It downloads the stored file from the history list: 10485760 bytes with the upload's SHA-256 (fact `storedFileMatchesUpload`).

## Gotchas

- The page refuses a file over 10 MB itself, before any upload, so a larger file never tests the server's limit.
- The import replaces every kind, as the `import` journey does.
