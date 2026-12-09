#!/usr/bin/env bash
# Fails when a copy of an image name or version drifts from its source of truth. compose.yaml owns
# the PostgreSQL image and the app image's name (OQ-29), and the Dockerfile owns the Node major
# version; CI and the verify skill repeat them because their files cannot read compose.yaml.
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

app=$(grep -oE 'ghcr\.io/[a-z0-9._/-]+' compose.yaml | sort -u)
[[ -z ${GITHUB_REPOSITORY:-} || $app == "ghcr.io/${GITHUB_REPOSITORY,,}" ]] ||
	{ echo "compose.yaml runs $app, but CI publishes ghcr.io/${GITHUB_REPOSITORY,,}"; failed=1; }
same 'ghcr\.io/[a-z0-9._/-]+' "$app" .claude/skills/verify/scripts/compose-lib.sh .env.example

node=$(grep -oE '^FROM node:[0-9]+' Dockerfile | sort -u | grep -oE '[0-9]+$')
same 'node-version: [0-9]+' "node-version: $node" .github/workflows/ci.yml

((failed == 0)) && echo "image names and versions match compose.yaml and the Dockerfile"
exit "$failed"
