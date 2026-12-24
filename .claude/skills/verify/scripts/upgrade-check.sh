#!/usr/bin/env bash
# Usage: upgrade-check.sh <port> <old image>, such as ghcr.io/rawinan-soma/as-dashboard:sha-47e1cc9.
# Needs a free port with no launch on it. Proves that a server running <old image> can take the
# version in this checkout, and go back, the way docs/runbook.md section 4 tells the operator to
# (#60, NFR-09). It works in a project folder of its own, .verify/run/<port>/server, as
# /opt/as-dashboard is on the LXC, with the production compose.yaml and the image tag written in it.
# On the old image: the old version's own seed, a 50,000-row file made by the old version's code and
# imported through the page, and a role change. Then ops/backup.sh, the new tag and `up -d`.
# Every row the old version stored must be unchanged, in every column it had, before the
# upgrade-after journey uses the upgraded app. Last, the runbook's rollback onto the dump must give
# the same rows on the old image. The rolled-back old version stays up: stop.sh <port> removes it.
set -euo pipefail
port=${1:?usage: upgrade-check.sh <port> <old image>}
old_image=${2:?usage: upgrade-check.sh <port> <old image>}
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port
server=$run/server
scripts=$root/.claude/skills/verify/scripts
fail() { echo "FAIL $*"; exit 1; }
ok() { echo "ok   $*"; }
[[ ! -e $run ]] || fail "port $port already has a launch; stop.sh $port first"
! ss -ltnH "sport = :$port" | grep -q . || fail "port $port is taken"
cd "$root"
. "$scripts/compose-lib.sh"
new_image=$(verify_image "$port")

docker image inspect "$old_image" >/dev/null 2>&1 || docker pull -q "$old_image" >/dev/null || fail "no image $old_image"
old_commit=$(docker image inspect "$old_image" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}')
git cat-file -e "$old_commit^{commit}" || fail "this repository lacks $old_commit, the commit of $old_image"
mkdir -p "$run/old" "$server"
git archive "$old_commit" | tar -x -C "$run/old"
export COMPOSE_PROJECT_NAME COMPOSE_FILE=compose.yaml:ports.yaml
COMPOSE_PROJECT_NAME=$(verify_project "$port")
echo "$COMPOSE_PROJECT_NAME" >"$run/project"
echo compose >"$run/mode"
echo seed >"$run/users"
docker build -q -t "$new_image" . >"$run/build-log" 2>&1 || fail "the image does not build; see $run/build-log"

copy_files() { (cd "$1" && cp -r --parents compose.yaml docker/db-init ops "$server"); }
write_tag() { sed -i "s|^  image: .*|  image: $1|" "$server/compose.yaml"; }
# cloudflared is left out, as in launch.sh: `up app` starts app and what it depends on.
start() {
	docker compose up -d --wait app >>"$run/log" 2>&1 || fail "$1 did not come up; see $run/log"
	[[ $(docker inspect "$(docker compose ps -q app)" --format '{{.Config.Image}}') == "$2" ]] || fail "app does not run $2"
	echo "postgres://as_dashboard_app:$APP_DATABASE_PASSWORD@$(docker compose port db 5432)/as_dashboard" >"$run/database"
}
sql() { docker compose exec -T db psql --username=as_dashboard_owner --dbname=as_dashboard -v ON_ERROR_STOP=1 -tAq; }

copy_files "$run/old"
write_tag "$old_image"
write_compose_env "$server/.env" "http://127.0.0.1:$port"
. "$server/.env"
printf 'services:\n  db:\n    ports: ["127.0.0.1::5432"]\n  app:\n    ports: ["127.0.0.1:%s:3000"]\n' "$port" >"$server/ports.yaml"
cd "$server"
start "the old version" "$old_image"
DATABASE_URL=$(cat "$run/database") \
	MIGRATE_DATABASE_URL=postgres://as_dashboard_owner:$OWNER_DATABASE_PASSWORD@$(docker compose port db 5432)/as_dashboard \
	node --input-type=module - "$run" "$scripts" <<'JS' || fail "could not seed the old version"
import { writeFile } from 'node:fs/promises';
const [run, scripts] = process.argv.slice(2);
const { seedDatabase } = await import(`${run}/old/src/lib/server/db/local.ts`);
const { limitSheets, workbookBytes } = await import(`${run}/old/src/lib/server/import/test-workbook.ts`);
const { ACCOUNTS } = await import(`${scripts}/accounts.mjs`);
await seedDatabase('as_dashboard', Object.values(ACCOUNTS));
await writeFile(`${run}/before-upgrade.xlsx`, await workbookBytes(limitSheets()));
JS
node "$scripts/drive.mjs" "$port" upgrade-before || fail "the import on the old version"
node "$scripts/drive.mjs" "$port" audit || fail "the role change on the old version"

# One query per table the old version has, naming its columns, so a column a later migration adds
# does not count as a change. Each gives the row count and one hash of all rows in any order.
hash_queries=$(sql <<'SQL'
select format('select %L, count(*), md5(string_agg(h, '''' order by h)) from (select md5(row(%s)::text) h from public.%I) t;',
	table_name, string_agg(quote_ident(column_name), ',' order by ordinal_position), table_name)
from information_schema.columns where table_schema = 'public' group by table_name order by table_name;
SQL
)
rows() { sql <<<"$hash_queries"; }
migrations() { sql <<<'select count(*) from drizzle.__drizzle_migrations'; }
unchanged() { diff "$run/rows-before" <(rows) || fail "$1: the rows differ (< before, > now)"; }
session_works() {
	local cookie
	cookie=$(node -p 'JSON.parse(fs.readFileSync(process.argv[1])).cookies.find((c) => c.name === "session").value' "$run/admin.json")
	[[ $(curl -s -o /dev/null -w '%{http_code}' -H 'cf-connecting-ip: 192.0.2.10' -b "session=$cookie" "http://127.0.0.1:$port/admin/import") == 200 ]]
}

rows >"$run/rows-before"
! grep -E '\|0\|' "$run/rows-before" || fail "a table is empty before the upgrade, so it proves nothing"
migrations_before=$(migrations)
cp "$run/admin.json" "$run/session-before.json"
ops/backup.sh >"$run/backup-log" 2>&1 || fail "ops/backup.sh failed; see $run/backup-log"
name=$(sed -n '$s/^dump: //p' "$run/backup-log")
docker compose cp "db:/dumps/$name" "$run/$name" >/dev/null 2>&1 || fail "could not copy the dump out"
ok "the old version $old_image holds data in every table, and ops/backup.sh wrote $name"

copy_files "$root"
write_tag "$new_image"
start "the new version" "$new_image"
[[ $(service_state "$COMPOSE_PROJECT_NAME" migrate) == 'exited - 0' ]] || fail "migrate did not exit 0"
unchanged "after the upgrade"
ok "upgraded: $migrations_before migrations before, $(migrations) now, and every row is unchanged:"
sed 's/^/       /' "$run/rows-before"
node "$scripts/drive.mjs" "$port" upgrade-after || fail "the upgraded app"

docker compose down >>"$run/log" 2>&1
docker volume rm "${COMPOSE_PROJECT_NAME}_db" >/dev/null
write_tag "$old_image"
ops/restore.sh "$run/$name" >"$run/restore-log" 2>&1 || fail "ops/restore.sh failed; see $run/restore-log"
start "the old version after the rollback" "$old_image"
unchanged "after the rollback"
session_works || fail "the session from before the upgrade is refused after the rollback"
ok "rolled back: the old version runs on the dump, every row is as before the upgrade, and the session still works"
echo "UPGRADE CHECK PASSED"
