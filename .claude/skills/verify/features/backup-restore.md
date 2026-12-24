# Backup, restore and upgrade

The operator's nightly backup and its restore, as `docs/runbook.md` describes them (#33, TD-19, NFR-08). `ops/backup.sh` runs `pg_dump` in the db container and writes `/dumps/as_dashboard-<UTC time>.dump` to the `dumps` volume, keeping the newest 7. `ops/restore.sh <dump>` restores a dump into a new, empty database and refuses one that holds tables. `compose.restore-test.yaml` runs the restored project without cloudflared, with the app on `127.0.0.1:3000` and the client address from the connection. After a restore, sign-in works, the map shows the imported data, and every original import file is back unchanged.

An upgrade writes a new image tag and starts again: `migrate` applies the new migrations and no stored row changes. Going back means restoring the dump taken before the upgrade and writing the old tag back (#60).

## Sub-features

- `backup-dump` writes a whole dump under a `.partial` name, renames it once `pg_dump` succeeds, keeps the newest `BACKUP_KEEP` (default 7), and ends with the line `dump: <file name>`.
- `restore-fresh` restores a dump into a fresh database; migrate then exits 0 with nothing to apply.
- `restore-refuse` refuses to restore onto a database that holds tables, with exit code 3.
- `restore-same-data` keeps every table's row count and every original file's bytes.
- `restore-test-overlay` leaves cloudflared out and serves the app on `127.0.0.1:3000` without `cf-connecting-ip`.
- `upgrade-same-data` keeps every row, session and password when the next version's migrations run.
- `upgrade-new-kinds` imports the kinds the old version lacked, and still takes the original files stored before.
- `upgrade-rollback` brings the old version back on the dump with every row as it was.

## How to get to it (user POV)

- The operator runs `ops/backup.sh` (cron at 02:00, or by hand before an upgrade) and `ops/restore.sh` in the LXC's project folder. Neither is a page of the app.
- After a restore, any user signs in at `/login` and sees the map at `/`; an admin finds the original files on `/admin/import`.

## Driving it with Playwright

Preconditions:

- A seeded `launch.sh <port> --compose` launch, a free `127.0.0.1:3000`, and the `import` journey run on it first, so the database holds an original file.

- **Run it.** `restore-check.sh <port>`, then `drive.mjs <port> sign-in` and `drive.mjs <port> map`.
- **Proof of the restore.** `restore-check.sh` prints an `ok` line per fact and `RESTORE CHECK PASSED`: the row counts and file md5s before and after match, migrate exited 0, cloudflared was never created, and the second restore was refused. The backup and restore output stay in `.verify/run/<port>/backup-log`, `restore-log` and `restore-again-log`.
- **Proof in the app.** The `sign-in` and `map` journeys pass on the restored database, the map with the markers the import added.
- **Upgrade.** `upgrade-check.sh <port> <old image>` on a port with no launch. It drives `upgrade-before`, `audit` and `upgrade-after` itself, prints each table's row count and hash, and ends with `UPGRADE CHECK PASSED`. The logs stay in `.verify/run/<port>/` until `stop.sh`.

## Gotchas

- Two backups in the same second share one file name, so the second replaces the first. Sleep a second between runs when testing retention.
- The restored app ignores `cf-connecting-ip`, so the throttle journeys do not apply to it. Relaunch before any journey other than `sign-in` and `map`.
- `restore-check.sh` rewrites `.verify/run/<port>/database`, because the restored db gets a new published port.
- `upgrade-check.sh` leaves the old version running on the restored dump, so journeys for newer features fail there. Run `stop.sh`, then `launch.sh`.
- Writing the old tag back without restoring the dump is not a rollback. After an import of ระบบประปา, น้ำดื่ม or ผลิตผลทางการเกษตร, a version from before its migration (`0006`, `0007`, `0008`) answers 500 on `/admin/import` and `/admin/audit`.
