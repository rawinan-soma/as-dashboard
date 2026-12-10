#!/usr/bin/env bash
# The nightly database dump (TD-19, NFR-08). Cron in the LXC runs it at 02:00 Asia/Bangkok, before
# the 03:00 vzdump snapshot of the LXC; see docs/runbook.md. Run it by hand before an upgrade that
# has a migration (TD-05).
# pg_dump runs inside the db container, so it always matches the server's version. The dump goes to
# the `dumps` volume as /dumps/as_dashboard-<UTC time>.dump in pg_dump's custom format, which holds
# every table, the original import files among them (TD-12). It is written under a .partial name
# and renamed only once pg_dump succeeds, so a file ending in .dump is always a whole dump. Only the
# newest BACKUP_KEEP dumps (default 7) stay in the volume; the snapshots keep older nights.
# On success the last line is `dump: <file name>`.
# Run it from anywhere: it uses the Compose project in the folder above this script.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/.."
keep=${BACKUP_KEEP:-7}
[[ $keep =~ ^[1-9][0-9]*$ ]] || { echo "BACKUP_KEEP must be a whole number from 1, not '$keep'" >&2; exit 2; }
name=as_dashboard-$(date -u +%Y%m%dT%H%M%SZ).dump
echo "$(date -Is) backup $name: start"
docker compose exec -T db sh -eu -c '
	umask 077
	file=/dumps/$1 keep=$2
	trap "rm -f \"$file.partial\"" EXIT
	pg_dump --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --format=custom --file="$file.partial"
	mv "$file.partial" "$file"
	ls -1t /dumps/as_dashboard-*.dump | tail -n +$((keep + 1)) | xargs -r rm -f --
	echo "$(ls -l "$file" | awk "{ print \$5 }") bytes; kept: $(ls /dumps/as_dashboard-*.dump | wc -l) dumps"
' sh "$name" "$keep"
echo "$(date -Is) backup $name: done"
echo "dump: $name"
