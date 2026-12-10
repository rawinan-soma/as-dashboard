#!/bin/sh
# The database's init step (#23): creates the app role with its password, once, when the data
# volume is first initialised. Migrations only grant to it (Backend Schema §8), so the migrate
# service never needs the app's password. psql quotes the password through :'password'.
set -eu
: "${APP_DATABASE_PASSWORD:?set APP_DATABASE_PASSWORD for the app role}"
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
	-v password="$APP_DATABASE_PASSWORD" <<'SQL'
CREATE ROLE as_dashboard_app LOGIN PASSWORD :'password';
SQL
