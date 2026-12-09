#!/usr/bin/env bash
# Usage: launch.sh <port> [admin|viewer] [--keep-database]
# --keep-database starts on the launch's existing database instead of a fresh one (restart.sh).
set -euo pipefail
port=${1:?usage: launch.sh <port> [admin|viewer] [--keep-database]}
role=${2:-admin}
keep=${3:-}
case $role in admin | viewer) ;; *) echo "role must be admin or viewer" >&2; exit 2 ;; esac
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port

# Vite 8 refuses a second dev server for the same checkout, so one instance per checkout.
for other in "$root"/.verify/run/*/pid; do
	[[ -f $other ]] && kill -0 "$(cat "$other")" 2>/dev/null || continue
	echo "this checkout already runs an instance on port $(basename "$(dirname "$other")"); stop.sh it first, or use another worktree" >&2
	exit 1
done
if ss -ltnH "sport = :$port" | grep -q .; then
	echo "port $port is taken by a process this skill did not start; pick another port" >&2
	exit 1
fi

mkdir -p "$run"
cd "$root"
# Its own database, migrated and seeded fresh, so every launch starts from the seed data.
if [[ $keep == --keep-database ]]; then
	database_url=$(cat "$run/database")
else
	database_url=$(node "$root/.claude/skills/verify/scripts/database.mjs" create "$port") || {
		rm -rf "$run"
		echo "could not create the database for port $port; is compose.dev.yaml up?" >&2
		exit 1
	}
	echo "$database_url" >"$run/database"
fi
dev_role=""
[[ $role == admin ]] && dev_role=admin
# setsid -f gives the server its own session; stop.sh kills that session, which also holds the
# vite child that pnpm puts in a process group of its own. The inner shell writes the id first.
DATABASE_URL=$database_url DEV_ROLE=$dev_role setsid -f bash -c 'echo $$ >"$1/pid"; exec pnpm exec vite dev --port "$2" --strictPort --host 127.0.0.1' _ "$run" "$port" >"$run/log" 2>&1 </dev/null
for _ in $(seq 1 20); do [[ -s $run/pid ]] && break; sleep 0.1; done
echo "$role" >"$run/role"
git rev-parse HEAD >"$run/head"

for _ in $(seq 1 90); do
	page=$(curl -sf "http://127.0.0.1:$port/" || true)
	if [[ $page == *'Dashboard แผนที่สารหนู'* ]]; then
		echo "READY http://127.0.0.1:$port role=$role pid=$(cat "$run/pid") log=$run/log"
		exit 0
	fi
	kill -0 "$(cat "$run/pid")" 2>/dev/null || break
	sleep 1
done
echo "NOT READY; last log lines:" >&2
tail -n 30 "$run/log" >&2
exit 1
