#!/usr/bin/env bash
# Usage: launch.sh <port> [--built | --compose] [--keep-database] [--no-users]
# --built builds the app and runs adapter-node's server with ADDRESS_HEADER=cf-connecting-ip, so
# the client IP comes from that header as in production (FR-04); the dev server ignores it.
# --compose builds the production image and runs the production Compose project (compose.yaml)
# without cloudflared, under the project as-dashboard-verify-<port>, with compose.verify.yaml
# publishing the app on 127.0.0.1:<port>. It needs no development PostgreSQL.
# --keep-database starts on the launch's existing database instead of a fresh one (restart.sh),
# in the mode it was launched with.
# --no-users starts with no user at all, as a fresh install does, for the first-admin command (FR-09).
set -euo pipefail
port=${1:?usage: launch.sh <port> [--built | --compose] [--keep-database] [--no-users]}
shift
keep=
mode=dev
users=seed
for flag in "$@"; do
	case $flag in
		--keep-database) keep=--keep-database ;;
		--built) mode=built ;;
		--compose) mode=compose ;;
		--no-users) users=none ;;
		*) echo "unknown flag $flag" >&2; exit 2 ;;
	esac
done
root=$(git rev-parse --show-toplevel)
run=$root/.verify/run/$port
[[ $keep == --keep-database && -f $run/mode ]] && mode=$(cat "$run/mode")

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
echo "$mode" >"$run/mode"

ready() {
	for _ in $(seq 1 90); do
		page=$(curl -sf -H 'cf-connecting-ip: 192.0.2.1' "http://127.0.0.1:$port/login" || true)
		[[ $page == *'Dashboard แผนที่สารหนู'* ]] && return 0
		"$@" || return 1
		sleep 1
	done
	return 1
}

if [[ $mode == compose ]]; then
	project=as-dashboard-verify-$port
	compose=(docker compose -p "$project" -f compose.yaml -f .claude/skills/verify/compose.verify.yaml --env-file "$run/compose.env")
	# Made-up secrets for this launch only. They live in the run folder, which stop.sh deletes.
	if [[ $keep != --keep-database ]]; then
		printf '%s\n' \
			"OWNER_DATABASE_PASSWORD=$(openssl rand -hex 24)" \
			"APP_DATABASE_PASSWORD=$(openssl rand -hex 24)" \
			"ORIGIN=http://127.0.0.1:$port" \
			"APP_IMAGE_TAG=verify-$port" \
			"VERIFY_PORT=$port" >"$run/compose.env"
		echo "$project" >"$run/project"
		echo "$users" >"$run/users"
	fi
	# cloudflared is left out: `up app` starts only app and what it depends on (db, migrate).
	"${compose[@]}" up -d --build --wait app >"$run/log" 2>&1 || {
		echo "NOT READY: docker compose up failed; see $run/log" >&2
		tail -n 30 "$run/log" >&2
		exit 1
	}
	git rev-parse HEAD >"$run/head"
	if [[ $keep != --keep-database ]]; then
		. "$run/compose.env"
		db_port=$("${compose[@]}" port db 5432 | cut -d: -f2)
		at=127.0.0.1:$db_port/as_dashboard
		echo "postgres://as_dashboard_app:$APP_DATABASE_PASSWORD@$at" >"$run/database"
		# A --no-users launch keeps the database exactly as migrate left it: a fresh install.
		if [[ $users == seed ]]; then
			MIGRATE_DATABASE_URL=postgres://as_dashboard_owner:$OWNER_DATABASE_PASSWORD@$at \
				DATABASE_URL=$(cat "$run/database") \
				node .claude/skills/verify/scripts/database.mjs seed "$port" >/dev/null || {
				echo "seeding the Compose project's database failed" >&2
				exit 1
			}
		fi
	fi
	ready true || { echo "NOT READY: /login does not render; see ${compose[*]} logs app" >&2; exit 1; }
	echo "READY http://127.0.0.1:$port mode=compose project=$project log=$run/log"
	exit 0
fi
if [[ $mode == built ]]; then
	pnpm build >"$run/build-log" 2>&1 || { echo "pnpm build failed; see $run/build-log" >&2; exit 1; }
fi
# Its own database, migrated and seeded fresh, so every launch starts from the seed data.
if [[ $keep == --keep-database ]]; then
	database_url=$(cat "$run/database")
else
	database_url=$(node "$root/.claude/skills/verify/scripts/database.mjs" create "$port" "--users=$users") || {
		rm -rf "$run"
		echo "could not create the database for port $port; is compose.dev.yaml up?" >&2
		exit 1
	}
	echo "$database_url" >"$run/database"
	echo "$users" >"$run/users"
fi
# setsid -f gives the server its own session; stop.sh kills that session, which also holds the
# vite child that pnpm puts in a process group of its own. The inner shell writes the id first.
if [[ $mode == built ]]; then
	# adapter-node reads the port, host, origin, address header and body limit from the environment,
	# set as compose.yaml sets them. .env fills in the rest without overriding DATABASE_URL.
	DATABASE_URL=$database_url PORT=$port HOST=127.0.0.1 ORIGIN=http://127.0.0.1:$port ADDRESS_HEADER=cf-connecting-ip BODY_SIZE_LIMIT=12M \
		setsid -f bash -c 'echo $$ >"$1/pid"; exec node --env-file-if-exists=.env build' _ "$run" >"$run/log" 2>&1 </dev/null
else
	DATABASE_URL=$database_url setsid -f bash -c 'echo $$ >"$1/pid"; exec pnpm exec vite dev --port "$2" --strictPort --host 127.0.0.1' _ "$run" "$port" >"$run/log" 2>&1 </dev/null
fi
for _ in $(seq 1 20); do [[ -s $run/pid ]] && break; sleep 0.1; done
git rev-parse HEAD >"$run/head"

if ready kill -0 "$(cat "$run/pid")" 2>/dev/null; then
	echo "READY http://127.0.0.1:$port mode=$mode pid=$(cat "$run/pid") log=$run/log"
	exit 0
fi
echo "NOT READY; last log lines:" >&2
tail -n 30 "$run/log" >&2
exit 1
