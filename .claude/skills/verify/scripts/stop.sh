#!/usr/bin/env bash
# Usage: stop.sh <port>. Kills only the session launch.sh started (by session id, never by name).
# Evidence is kept.
set -uo pipefail
port=${1:?usage: stop.sh <port>}
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port
if [[ ! -f $run/pid ]]; then
	[[ -f $run/database ]] && node "$root/.claude/skills/verify/scripts/database.mjs" drop "$port"
	rm -rf "$run"
	echo "nothing this skill started on port $port"
	exit 0
fi
pid=$(cat "$run/pid")
alive() { pgrep -s "$pid" >/dev/null; }
if alive; then
	pkill -TERM -s "$pid"
	for _ in $(seq 1 20); do alive || break; sleep 0.25; done
	alive && pkill -KILL -s "$pid"
fi
[[ -f $run/database ]] && node "$root/.claude/skills/verify/scripts/database.mjs" drop "$port"
rm -rf "$run"
echo "stopped port $port (session $pid), dropped its database; evidence stays in $root/.verify/evidence"
