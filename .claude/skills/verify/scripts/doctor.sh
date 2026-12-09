#!/usr/bin/env bash
# Usage: doctor.sh <port>. Read-only. Exits non-zero on the first failed check.
set -uo pipefail
port=${1:?usage: doctor.sh <port>}
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port
base=http://127.0.0.1:$port
# A built server refuses a request without the address header; the dev server ignores it.
ip=(-H 'cf-connecting-ip: 192.0.2.1')
fail() { echo "FAIL $*"; exit 1; }

http_checks() {
	[[ $(curl -sf "${ip[@]}" "$base/login") == *'Dashboard แผนที่สารหนู'* ]] || fail "GET /login did not render the sign-in page"
	echo "ok   GET /login renders the sign-in page"
	answer=$(curl -s "${ip[@]}" -o /dev/null -w '%{http_code} %{redirect_url}' "$base/admin/users")
	[[ $answer == "303 $base/login" ]] || fail "GET /admin/users without a session gave '$answer', expected 303 to /login"
	echo "ok   no session: GET /admin/users -> 303 /login"
}

if [[ -f $run/project ]]; then
	project=$(cat "$run/project")
	state() { docker compose -p "$project" ps -a --format '{{.State}} {{.Health}} {{.ExitCode}}' "$1" 2>/dev/null; }
	[[ $(state db) == 'running healthy '* ]] || fail "db of $project is '$(state db)', expected running and healthy"
	echo "ok   db running and healthy"
	[[ $(state migrate) == 'exited  0' ]] || fail "migrate of $project is '$(state migrate)', expected exited with 0"
	echo "ok   migrate exited 0"
	[[ $(state app) == 'running healthy '* ]] || fail "app of $project is '$(state app)', expected running and healthy"
	echo "ok   app running and healthy"
	app=$(docker compose -p "$project" ps -q app)
	header=$(docker inspect "$app" --format '{{range .Config.Env}}{{println .}}{{end}}' | sed -n 's/^ADDRESS_HEADER=//p')
	[[ $header == cf-connecting-ip ]] || fail "the app container's ADDRESS_HEADER is '$header', expected cf-connecting-ip"
	echo "ok   app reads the client IP from cf-connecting-ip"
	[[ $(docker compose -p "$project" port app 3000) == "127.0.0.1:$port" ]] || fail "port $port is not the app container's published port"
	echo "ok   port $port published by the app container, on 127.0.0.1 only"
	published=$(docker compose -f "$root/compose.yaml" --env-file "$run/compose.env" config --format json |
		node -e 'const c = JSON.parse(require("fs").readFileSync(0, "utf8")); console.log(Object.entries(c.services).filter(([, s]) => s.ports?.length).map(([n]) => n).join(" "))')
	[[ -z $published ]] || fail "compose.yaml publishes ports for: $published (NFR-03)"
	echo "ok   compose.yaml publishes no port"
	http_checks
	[[ $(git rev-parse HEAD) == "$(cat "$run/head")" ]] || echo "warn HEAD moved since launch; the image holds the old HEAD, so relaunch"
	echo "HEALTHY $base"
	exit 0
fi

[[ -f $run/pid ]] || fail "no instance started by this skill on port $port"
pid=$(cat "$run/pid")
kill -0 "$pid" 2>/dev/null || fail "pid $pid is gone; see $run/log"
echo "ok   process $pid alive"

[[ -f $run/database ]] || fail "no database recorded for port $port; relaunch"
want_db=as_dashboard_verify_$port
[[ $(cat "$run/database") == */$want_db ]] || fail "the recorded database is not $want_db"
mode=$(cat "$run/mode" 2>/dev/null || echo dev)
server=$(pgrep -s "$pid" -f "$([[ $mode == built ]] && echo 'node .*build' || echo 'vite dev')" | head -1)
server_db=$(tr '\0' '\n' <"/proc/$server/environ" 2>/dev/null | sed -n 's/^DATABASE_URL=//p')
[[ $server_db == */$want_db ]] || fail "the server's DATABASE_URL does not name $want_db"
echo "ok   server uses its own database $want_db"
if [[ $mode == built ]]; then
	header=$(tr '\0' '\n' <"/proc/$server/environ" 2>/dev/null | sed -n 's/^ADDRESS_HEADER=//p')
	[[ $header == cf-connecting-ip ]] || fail "the built server's ADDRESS_HEADER is '$header', expected cf-connecting-ip"
	echo "ok   built server reads the client IP from cf-connecting-ip"
fi

listener=$(ss -ltnpH "sport = :$port" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
[[ -n $listener ]] || fail "nothing listens on $port"
[[ $(ps -o sid= -p "$listener" | tr -d ' ') == "$pid" ]] || fail "port $port is owned by pid $listener, not by our session $pid"
echo "ok   port $port owned by our session"

http_checks

if [[ $(git rev-parse HEAD) != "$(cat "$run/head")" ]]; then
	echo "warn HEAD moved since launch; vite reloads source, but server start-up code (hooks.server.ts) ran at the old HEAD, and a built server runs the old build"
fi
echo "HEALTHY $base"
