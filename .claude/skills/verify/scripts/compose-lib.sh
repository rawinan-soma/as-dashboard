# Sourced by the verify scripts that drive the production Compose project (launch.sh --compose).
# Names and helpers live here once, so the scripts cannot drift apart.

# The Compose project and the image a --compose launch on port $1 owns. The image has compose.yaml's
# GHCR name so compose.yaml alone runs it, but it is built here and never pushed.
verify_project() { echo "as-dashboard-verify-$1"; }
verify_image() { echo "ghcr.io/rawinan-soma/as-dashboard:verify-$1"; }

# write_compose_env <file> <origin> <image tag> [<line>...]: the .env of one project, with made-up
# database passwords that exist only in <file>.
write_compose_env() {
	local file=$1 origin=$2 tag=$3
	shift 3
	printf '%s\n' "OWNER_DATABASE_PASSWORD=$(openssl rand -hex 24)" \
		"APP_DATABASE_PASSWORD=$(openssl rand -hex 24)" "ORIGIN=$origin" "APP_IMAGE_TAG=$tag" "$@" >"$file"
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
