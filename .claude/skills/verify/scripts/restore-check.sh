#!/usr/bin/env bash
# Usage: restore-check.sh <port>. Needs a seeded `launch.sh <port> --compose` launch on which the
# import journey has run, so the database holds at least one original import file.
# Proves the backup restores (#33, NFR-08, TD-19) the way docs/runbook.md tells the operator to: it
# runs ops/backup.sh against the launch's project, copies the dump out of the dumps volume, takes
# the project down with its volumes, and runs ops/restore.sh into a fresh database. It brings the
# project back up with compose.restore-test.yaml laid on top, as in the restore test's temporary
# LXC: no cloudflared, and the client address from the connection. Then every table's row count
# and every original file's md5 must equal what they were before the backup, and a second restore
# must be refused. Afterwards the sign-in and map journeys run on the restored app on the same port.
# Relaunch before any other journey: the restored app ignores cf-connecting-ip.
set -euo pipefail
port=${1:?usage: restore-check.sh <port>}
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port
fail() { echo "FAIL $*"; exit 1; }
ok() { echo "ok   $*"; }
[[ -f $run/project && $(cat "$run/users") == seed ]] || fail "needs a seeded launch.sh $port --compose"
cd "$root"
. .claude/skills/verify/scripts/compose-lib.sh
export COMPOSE_PROJECT_NAME COMPOSE_FILE COMPOSE_ENV_FILES=$run/compose.env
COMPOSE_PROJECT_NAME=$(cat "$run/project")
COMPOSE_FILE=$(verify_compose_file)

fingerprint() {
	docker compose exec -T db sh -c 'psql --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" -v ON_ERROR_STOP=1 -tAq' <<'SQL'
select format('select %L || '' '' || count(*) from %I.%I', schemaname || '.' || tablename, schemaname, tablename)
from pg_tables where schemaname not in ('pg_catalog', 'information_schema') order by 1 \gexec
select 'import ' || id || ' ' || file_name || ' ' || md5(content) from imports order by id;
SQL
}

before=$(fingerprint) || fail "could not read the database before the backup"
grep -q '^import ' <<<"$before" || fail "the database holds no original import file; run the import journey first"
ok "before the backup: $(grep -c '^import ' <<<"$before") original files, $(grep -vc '^import ' <<<"$before") tables"

ops/backup.sh >"$run/backup-log" 2>&1 || fail "ops/backup.sh failed; see $run/backup-log"
name=$(tail -n 1 "$run/backup-log" | sed -n 's/^dump: //p')
[[ -n $name ]] || fail "ops/backup.sh did not end with 'dump: <file name>'; see $run/backup-log"
docker compose cp "db:/dumps/$name" "$run/$name" >/dev/null 2>&1 || fail "could not copy /dumps/$name out of the db container"
ok "ops/backup.sh wrote /dumps/$name ($(stat -c %s "$run/$name") bytes) and it was copied out"

docker compose down -v >/dev/null 2>&1 || fail "docker compose down -v failed for $COMPOSE_PROJECT_NAME"
[[ -z $(docker volume ls -q --filter "label=com.docker.compose.project=$COMPOSE_PROJECT_NAME") ]] ||
	fail "docker compose down -v left a volume of $COMPOSE_PROJECT_NAME"
ok "the project and its db and dumps volumes are gone"

COMPOSE_FILE=$COMPOSE_FILE:compose.restore-test.yaml
ops/restore.sh "$run/$name" >"$run/restore-log" 2>&1 || fail "ops/restore.sh failed; see $run/restore-log"
ok "ops/restore.sh restored into a fresh database: $(grep '^restored:' "$run/restore-log")"
refused=0
ops/restore.sh "$run/$name" >"$run/restore-again-log" 2>&1 || refused=$?
((refused == 3)) || fail "a second ops/restore.sh onto the restored database exited $refused, not 3 (refused); see $run/restore-again-log"
ok "a second restore onto a database with tables is refused"

docker compose up -d --wait app >>"$run/log" 2>&1 || fail "the restored project did not come up; see $run/log"
[[ -z $(service_state "$COMPOSE_PROJECT_NAME" cloudflared) ]] || fail "compose.restore-test.yaml still created cloudflared"
[[ $(service_state "$COMPOSE_PROJECT_NAME" migrate) == 'exited - 0' ]] || fail "migrate did not exit 0 on the restored database"
ok "the restored project is up: migrate exited 0 with nothing to apply, the app is healthy, no cloudflared"

after=$(fingerprint) || fail "could not read the restored database"
[[ $after == "$before" ]] || fail "the restored database differs: $(diff <(echo "$before") <(echo "$after") | tr '\n' ' ')"
ok "every table's row count and every original file's md5 equal the ones before the backup"

. "$run/compose.env"
db_port=$(docker compose port db 5432) || fail "the restored db publishes no port"
db_port=${db_port##*:}
echo "postgres://as_dashboard_app:$APP_DATABASE_PASSWORD@127.0.0.1:$db_port/as_dashboard" >"$run/database"
echo "RESTORE CHECK PASSED; now: node .claude/skills/verify/scripts/drive.mjs $port sign-in && node .claude/skills/verify/scripts/drive.mjs $port map"
