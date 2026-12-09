#!/usr/bin/env bash
# Usage: compose-checks.sh <port>. Needs a seeded `launch.sh <port> --compose` launch.
# Proves what no browser journey can about the production Compose project and its image (#30):
# the session cookie and ORIGIN on the launched app, the server's body limit, what the image layers
# hold (NFR-04), that `docker compose up` with compose.yaml (only its image tag swapped for the launch's image) and no tunnel token brings up a
# healthy app with no published port (NFR-03), and that a failing migration keeps the app from
# starting (NFR-09). The last two run their own throwaway projects, which it always takes down.
set -euo pipefail
port=${1:?usage: compose-checks.sh <port>}
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port
base=http://127.0.0.1:$port
fail() { echo "FAIL $*"; exit 1; }
ok() { echo "ok   $*"; }
[[ -f $run/project && $(cat "$run/users") == seed ]] || fail "needs a seeded launch.sh $port --compose"
cd "$root"
. .claude/skills/verify/scripts/compose-lib.sh
image=$(verify_image "$port")
. "$run/compose.env"

admin_password=$(node -e 'import("./.claude/skills/verify/scripts/accounts.mjs").then((m) => console.log(m.ACCOUNTS.admin.password))')
sign_in() {
	curl -s -o /dev/null -D - -H "origin: $1" -H 'cf-connecting-ip: 192.0.2.99' \
		--data-urlencode email=admin@dev.local --data-urlencode "password=$admin_password" "$base/login"
}

headers=$(sign_in "$base")
cookie=$(grep -i '^set-cookie: session=' <<<"$headers" | tr -d '\r') || fail "signing in set no session cookie"
for attribute in HttpOnly Secure 'SameSite=Lax' 'Path=/'; do
	grep -qi "; $attribute" <<<"$cookie" || fail "the session cookie lacks $attribute: $cookie"
done
ok "sign-in sets the session cookie with HttpOnly, Secure, SameSite=Lax"
session=$(sed -E 's/^set-cookie: (session=[^;]*).*/\1/I' <<<"$cookie")

cross=$(sign_in https://elsewhere.example | head -1 | tr -d '\r')
[[ $cross == *' 403'* ]] || fail "a sign-in post from another origin answered '$cross', expected 403"
ok "a form post whose Origin is not ORIGIN is refused with 403"

over=$(head -c $((13 * 1024 * 1024)) /dev/zero | curl -s -o /dev/null -w '%{http_code}' -H "origin: $base" \
	-H 'cf-connecting-ip: 192.0.2.99' -H "cookie: $session" -H 'content-type: multipart/form-data; boundary=verify' \
	--data-binary @- "$base/admin/import?/check")
[[ $over == 413 ]] || fail "a 13 MB post answered $over, expected 413 from BODY_SIZE_LIMIT=12M"
ok "a 13 MB post is refused with 413 (BODY_SIZE_LIMIT=12M; the big-upload journey proves 10 MB passes)"

[[ $(docker image inspect "$image" --format '{{.Config.User}}') == node ]] || fail "$image does not run as the node user"
ok "$image runs as the non-root user node"
env_names=$(docker image inspect "$image" --format '{{range .Config.Env}}{{println .}}{{end}}' | cut -d= -f1 | tr '\n' ' ')
[[ $env_names =~ (PASSWORD|TOKEN|SECRET|DATABASE_URL|ORIGIN) ]] && fail "the image sets $env_names"
ok "the image's own environment holds only: $env_names"
docker image history --no-trunc --format '{{.CreatedBy}}' "$image" | grep -qE "$OWNER_DATABASE_PASSWORD|$APP_DATABASE_PASSWORD|dev-(app|owner)-password" &&
	fail "an image history step holds a database password"
found=$(.claude/skills/verify/scripts/scan-image.sh "$image" "$run/image" \
	"$OWNER_DATABASE_PASSWORD" "$APP_DATABASE_PASSWORD" dev-app-password dev-owner-password) ||
	fail "the image layers hold: $found"
ok "the image layers hold no .env file, key, data file, run state or database password ($found)"

# A throwaway project named <launch project>-<name>, from compose.yaml plus any -f files given.
# image.yaml swaps only the published tag compose.yaml names for the launch's image built here.
throwaway_project() { echo "$(verify_project "$port")-$1"; }
printf 'services:\n  migrate:\n    image: %s\n  app:\n    image: %s\n' "$image" "$image" >"$run/image.yaml"
throwaway() {
	local name=$1
	shift
	[[ -f $run/$name.env ]] || write_compose_env "$run/$name.env" https://as.example.org
	docker compose -p "$(throwaway_project "$name")" -f compose.yaml -f "$run/image.yaml" --env-file "$run/$name.env" "$@"
}
cleanup() {
	for name in full broken; do
		docker compose -p "$(throwaway_project "$name")" down -v --remove-orphans >/dev/null 2>&1 || true
		rm -f "$run/$name.env"
	done
	rm -rf "$run/image.yaml" "$run/slow-init" "$run/slow.yaml" "$run/broken-drizzle" "$run/broken.yaml"
}
trap cleanup EXIT

# A clean install whose init step takes 10 s more: the entrypoint's temporary server answers on the
# Unix socket all that time, so db must not turn healthy before the real server takes TCP.
cp -r docker/db-init "$run/slow-init"
printf '#!/bin/sh\nsleep 10\n' >"$run/slow-init/99-slow.sh"
chmod +x "$run/slow-init/99-slow.sh"
printf 'services:\n  db:\n    volumes: !override\n      - db:/var/lib/postgresql\n      - %s:/docker-entrypoint-initdb.d:ro\n' \
	"$run/slow-init" >"$run/slow.yaml"
throwaway full -f "$run/slow.yaml" up -d --no-build >/dev/null 2>&1 || true
full() { service_state "$(throwaway_project full)" "$1"; }
for _ in $(seq 1 90); do [[ $(full app) == 'running healthy '* ]] && break; sleep 1; done
[[ $(full migrate) == 'exited - 0' ]] || fail "full up: migrate is '$(full migrate)', expected exited 0"
[[ $(full app) == 'running healthy '* ]] || fail "full up: app is '$(full app)', expected running and healthy"
published=$(docker ps -a --filter "label=com.docker.compose.project=$(throwaway_project full)" --format '{{.Names}} {{.Ports}}' | grep -e '->' || true)
[[ -z $published ]] || fail "full up: published ports: $published"
ok "docker compose up with compose.yaml and only its image swapped, on a clean volume with a 10 s init step: db healthy, migrate exited 0, app healthy, no published port; cloudflared without a token is '$(full cloudflared)'"

cp -r drizzle "$run/broken-drizzle"
printf 'SELECT no_such_column FROM no_such_table;\n' >"$run/broken-drizzle/9999_broken.sql"
node -e '
	const fs = require("fs"), file = process.argv[1] + "/meta/_journal.json", journal = JSON.parse(fs.readFileSync(file));
	journal.entries.push({ idx: journal.entries.length, version: "7", when: Date.now(), tag: "9999_broken", breakpoints: true });
	fs.writeFileSync(file, JSON.stringify(journal));
' "$run/broken-drizzle"
printf 'services:\n  migrate:\n    volumes:\n      - %s:/app/drizzle:ro\n' "$run/broken-drizzle" >"$run/broken.yaml"
if throwaway broken -f "$run/broken.yaml" up -d --no-build --wait app >/dev/null 2>&1; then
	fail "a broken migration: up --wait succeeded"
fi
broken() { service_state "$(throwaway_project broken)" "$1"; }
[[ $(broken migrate) == 'exited - 1' ]] || fail "a broken migration: migrate is '$(broken migrate)', expected exited 1"
[[ $(broken app) == created* ]] || fail "a broken migration: app is '$(broken app)', expected created and never started"
[[ $(throwaway broken -f "$run/broken.yaml" logs --no-log-prefix migrate) == *'Migration failed'* ]] || fail "migrate did not log the failure"
ok "a failing migration: migrate exited 1 and app was created but never started"
echo "COMPOSE CHECKS PASSED"
