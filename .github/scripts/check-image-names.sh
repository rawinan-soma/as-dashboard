#!/usr/bin/env bash
# Fails when a copy of an image name or version drifts from its source of truth. compose.yaml owns
# the PostgreSQL image and the app image's name and tag (OQ-29), and the Dockerfile owns the Node
# major version; CI repeats them because a workflow cannot read compose.yaml.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
failed=0
same() {
	local what=$1 want=$2 file got
	shift 2
	for file in "$@"; do
		got=$(grep -oE "$what" "$file" | sort -u)
		if [[ $got != "$want" ]]; then
			echo "$file has '${got//$'\n'/, }', expected '$want' as in its source of truth"
			failed=1
		fi
	done
}

postgres=$(grep -oE 'postgres:[0-9][^ ]*' compose.yaml)
same 'postgres:[0-9][^ ]*' "$postgres" .github/workflows/ci.yml compose.dev.yaml

# The operator writes the app's full published tag in compose.yaml (TD-18, OQ-29), once, for app
# and migrate together.
app=$(grep -E '^ +image: ghcr\.io/' compose.yaml || true)
if [[ $(wc -l <<<"$app") != 1 || ! $app =~ ^\ +image:\ (ghcr\.io/[a-z0-9._/-]+):sha-[0-9a-f]{7}$ ]]; then
	echo "compose.yaml must name the app image once, as ghcr.io/<owner>/<repo>:sha-<7 hex>, not '${app//$'\n'/, }'"
	failed=1
elif [[ -n ${GITHUB_REPOSITORY:-} && ${BASH_REMATCH[1]} != "ghcr.io/${GITHUB_REPOSITORY,,}" ]]; then
	echo "compose.yaml runs ${BASH_REMATCH[1]}, but CI publishes ghcr.io/${GITHUB_REPOSITORY,,}"
	failed=1
fi

node=$(grep -oE '^FROM node:[0-9]+' Dockerfile | sort -u | grep -oE '[0-9]+$')
same 'node-version: [0-9]+' "node-version: $node" .github/workflows/ci.yml

((failed == 0)) && echo "image names and versions match compose.yaml and the Dockerfile"
exit "$failed"
