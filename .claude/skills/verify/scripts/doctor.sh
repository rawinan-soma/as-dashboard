#!/usr/bin/env bash
# Usage: doctor.sh <port>. Read-only. Exits non-zero on the first failed check.
set -uo pipefail
port=${1:?usage: doctor.sh <port>}
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port
base=http://127.0.0.1:$port
fail() { echo "FAIL $*"; exit 1; }

[[ -f $run/pid ]] || fail "no instance started by this skill on port $port"
pid=$(cat "$run/pid")
kill -0 "$pid" 2>/dev/null || fail "pid $pid is gone; see $run/log"
echo "ok   process $pid alive"

[[ -f $run/database ]] || fail "no database recorded for port $port; relaunch"
want_db=as_dashboard_verify_$port
[[ $(cat "$run/database") == */$want_db ]] || fail "the recorded database is not $want_db"
server_db=$(tr '\0' '\n' <"/proc/$(pgrep -s "$pid" -f 'vite dev' | head -1)/environ" 2>/dev/null | sed -n 's/^DATABASE_URL=//p')
[[ $server_db == */$want_db ]] || fail "the server's DATABASE_URL does not name $want_db"
echo "ok   server uses its own database $want_db"

listener=$(ss -ltnpH "sport = :$port" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
[[ -n $listener ]] || fail "nothing listens on $port"
[[ $(ps -o sid= -p "$listener" | tr -d ' ') == "$pid" ]] || fail "port $port is owned by pid $listener, not by our session $pid"
echo "ok   port $port owned by our session"

[[ $(curl -sf "$base/login") == *'Dashboard แผนที่สารหนู'* ]] || fail "GET /login did not render the sign-in page"
echo "ok   GET /login renders the sign-in page"

answer=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$base/admin/users")
[[ $answer == "303 $base/login" ]] || fail "GET /admin/users without a session gave '$answer', expected 303 to /login"
echo "ok   no session: GET /admin/users -> 303 /login"

if [[ $(git rev-parse HEAD) != "$(cat "$run/head")" ]]; then
	echo "warn HEAD moved since launch; vite reloads source, but server start-up code (hooks.server.ts) ran at the old HEAD"
fi
echo "HEALTHY $base"
