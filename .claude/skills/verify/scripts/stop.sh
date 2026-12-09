#!/usr/bin/env bash
# Usage: stop.sh <port>. Kills only the session launch.sh started (by session id, never by name),
# or takes down only the Compose project a --compose launch started (by its project name).
# Evidence is kept.
set -uo pipefail
port=${1:?usage: stop.sh <port>}
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port
if [[ -f $run/project ]]; then
	# A --compose launch: down -v removes only that project's containers, network and volume.
	project=$(cat "$run/project")
	docker compose -p "$project" down -v --remove-orphans >/dev/null 2>&1
	docker image rm "as-dashboard:verify-$port" >/dev/null 2>&1
	rm -rf "$run"
	echo "stopped Compose project $project, removed its volume and the image as-dashboard:verify-$port; evidence stays in $root/.verify/evidence"
	exit 0
fi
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
