#!/usr/bin/env bash
# Usage: ops/restore.sh <dump file>
# Restores a dump from ops/backup.sh into this folder's Compose project, whose database must be new
# and empty: a fresh install whose app has never started, as in the restore test (NFR-08) or a move
# (NFR-07). It refuses a database that already holds tables, with exit code 3, so it cannot
# overwrite live data.
# It starts only db, restores the dump in one transaction as the schema owner, and stops there; then
# start the rest with `docker compose up -d`. migrate finds every migration already applied.
# The app role's password is not in the dump: the new volume's init step created the role with
# APP_DATABASE_PASSWORD from this folder's .env, and the dump grants it the same rights as before.
set -euo pipefail
dump=$(readlink -f "${1:?usage: ops/restore.sh <dump file>}")
[[ -f $dump ]] || { echo "no such file: $dump" >&2; exit 2; }
cd "$(dirname "$(readlink -f "$0")")/.."
# Runs a shell command in the db container, where POSTGRES_USER and POSTGRES_DB name the schema
# owner and the database.
in_db() { docker compose exec -T db sh -euc "$1"; }
query() { in_db "psql --username=\"\$POSTGRES_USER\" --dbname=\"\$POSTGRES_DB\" -v ON_ERROR_STOP=1 -tAq -c \"$1\""; }
docker compose up -d --wait db
tables=$(query "select count(*) from pg_tables where schemaname not in ('pg_catalog', 'information_schema')")
if [[ $tables != 0 ]]; then
	echo "refused: the database already holds $tables tables; restore only into a new, empty database" >&2
	exit 3
fi
in_db 'pg_restore --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --single-transaction --exit-on-error' <"$dump"
query "select 'restored: ' || (select count(*) from authorized_users) || ' authorized users, ' || (select count(*) from imports) || ' original import files'"
echo "now start the app: docker compose up -d"
