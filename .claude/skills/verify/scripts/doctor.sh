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
role=$(cat "$run/role")
kill -0 "$pid" 2>/dev/null || fail "pid $pid is gone; see $run/log"
echo "ok   process $pid alive"

listener=$(ss -ltnpH "sport = :$port" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
[[ -n $listener ]] || fail "nothing listens on $port"
[[ $(ps -o sid= -p "$listener" | tr -d ' ') == "$pid" ]] || fail "port $port is owned by pid $listener, not by our session $pid"
echo "ok   port $port owned by our session"

[[ $(curl -sf "$base/") == *'Dashboard แผนที่สารหนู'* ]] || fail "GET / did not render the dashboard"
echo "ok   GET / renders the dashboard"

status=$(curl -s -o /dev/null -w '%{http_code}' "$base/admin/users")
want=200
[[ $role == viewer ]] && want=403
[[ $status == "$want" ]] || fail "GET /admin/users gave $status, expected $want for role $role"
echo "ok   role $role (GET /admin/users -> $status)"

if [[ $(git rev-parse HEAD) != "$(cat "$run/head")" ]]; then
	echo "warn HEAD moved since launch; vite reloads source, but store state is from the old start"
fi
echo "HEALTHY $base role=$role"
