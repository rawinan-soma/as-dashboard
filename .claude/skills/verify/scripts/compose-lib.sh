# Sourced by the verify scripts that drive the production Compose project (launch.sh --compose).
# Names and helpers live here once, so the scripts cannot drift apart.

# The Compose project and the image a --compose launch on port $1 owns. compose.verify.yaml names
# the same image.
verify_project() { echo "as-dashboard-verify-$1"; }
verify_image() { echo "as-dashboard:verify-$1"; }
# The Compose files of a --compose launch, as a COMPOSE_FILE value (paths from the repository root).
verify_compose_file() { echo compose.yaml:.claude/skills/verify/compose.verify.yaml; }

# write_compose_env <file> <origin> [<line>...]: the .env of one project, with made-up database
# passwords that exist only in <file>.
write_compose_env() {
	local file=$1 origin=$2
	shift 2
	printf '%s\n' "OWNER_DATABASE_PASSWORD=$(openssl rand -hex 24)" \
		"APP_DATABASE_PASSWORD=$(openssl rand -hex 24)" "ORIGIN=$origin" "$@" >"$file"
}

# service_state <project> <service>: "<state> <health> <exit code>", such as "running healthy 0",
# "exited - 1" or "created - 0" ("-" when the service has no healthcheck); empty when there is no
# such container.
service_state() {
	local id
	id=$(docker ps -aq --filter "label=com.docker.compose.project=$1" --filter "label=com.docker.compose.service=$2")
	[[ -n $id ]] || return 0
	docker inspect "$id" --format '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{else}}-{{end}} {{.State.ExitCode}}'
}
