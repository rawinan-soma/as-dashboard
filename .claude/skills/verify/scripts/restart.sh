#!/usr/bin/env bash
# Usage: restart.sh <port>. Stops the server launch.sh started and starts it again on the same
# database, so a journey can check what survives a restart. Sessions live in that database, so
# the saved sign-ins stay valid.
set -euo pipefail
port=${1:?usage: restart.sh <port>}
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port
if [[ -f $run/project ]]; then
	# A --compose launch: stop the app container only, keeping db and its volume.
	docker compose -p "$(cat "$run/project")" stop app >/dev/null 2>&1
	for _ in $(seq 1 40); do ss -ltnH "sport = :$port" | grep -q . || break; sleep 0.25; done
	echo "stopped the app container of $(cat "$run/project"); starting it again on the same database"
	exec "$root/.claude/skills/verify/scripts/launch.sh" "$port" --keep-database
fi
[[ -f $run/pid && -f $run/database ]] || { echo "no instance started by this skill on port $port" >&2; exit 1; }
pid=$(cat "$run/pid")
alive() { pgrep -s "$pid" >/dev/null; }
if alive; then
	pkill -TERM -s "$pid"
	for _ in $(seq 1 20); do alive || break; sleep 0.25; done
	alive && pkill -KILL -s "$pid"
fi
for _ in $(seq 1 40); do ss -ltnH "sport = :$port" | grep -q . || break; sleep 0.25; done
rm -f "$run/pid"
echo "stopped session $pid; starting again on $(basename "$(cat "$run/database")")"
exec "$root/.claude/skills/verify/scripts/launch.sh" "$port" --keep-database
