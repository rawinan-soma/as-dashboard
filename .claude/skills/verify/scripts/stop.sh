#!/usr/bin/env bash
# Usage: stop.sh <port>. Kills only the session launch.sh started (by session id, never by name),
# or takes down only the Compose project a --compose launch started (by its project name).
# Evidence is kept.
set -uo pipefail
port=${1:?usage: stop.sh <port>}
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port
if [[ -f $run/project ]]; then
	# A --compose launch: down -v removes only that project's containers, network and volumes.
	. "$root/.claude/skills/verify/scripts/compose-lib.sh"
	project=$(cat "$run/project")
	image=$(verify_image "$port")
	if ! failed=$(docker compose -p "$project" down -v --remove-orphans 2>&1); then
		echo "FAIL docker compose -p $project down -v: $failed" >&2
		echo "the run folder $run stays, so stop.sh $port can try again" >&2
		exit 1
	fi
	if docker image inspect "$image" >/dev/null 2>&1 && ! failed=$(docker image rm "$image" 2>&1); then
		echo "FAIL docker image rm $image: $failed" >&2
		exit 1
	fi
	rm -rf "$run"
	echo "stopped Compose project $project, removed its volumes and the image $image; evidence stays in $root/.verify/evidence"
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
