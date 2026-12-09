#!/usr/bin/env bash
# Usage: scan-image.sh <image> <work dir> [<secret>...]. Unpacks every layer of <image> into
# <work dir>, which it deletes afterwards, and fails when any layer holds a .env file, a key, a
# data file, a database data folder, run state, a private key under /app, or one of the secrets.
# Prints what /app holds.
set -euo pipefail
image=${1:?usage: scan-image.sh <image> <work dir> [<secret>...]}
work=${2:?usage: scan-image.sh <image> <work dir> [<secret>...]}
shift 2
rm -rf "$work"
mkdir -p "$work/saved" "$work/fs"
trap 'rm -rf "$work"' EXIT
docker save "$image" | tar -xf - -C "$work/saved"
# `docker save` writes the OCI layout (Docker 25 and later): every layer is a tar under blobs/.
layers=0
for blob in "$work"/saved/blobs/sha256/*; do
	[[ -f $blob ]] && tar -tf "$blob" >/dev/null 2>&1 || continue
	tar -xf "$blob" -C "$work/fs" --no-same-owner --no-same-permissions --exclude='dev/*' 2>/dev/null || true
	layers=$((layers + 1))
done
fs=$work/fs
if [[ $layers -eq 0 || ! -d $fs/app ]]; then
	echo "unpacked $layers layers and found no /app: either not the image or not a layout this scan reads, so nothing was checked"
	exit 1
fi
problems=$(
	cd "$fs" || exit 1
	# The base image's CA certificates are public; every other .pem or .key is reported.
	find . -path ./etc/ssl -prune -o -path ./usr/share/ca-certificates -prune -o \( \
		-name .env -o -name '.env.*' -o -name '*.pem' -o -name '*.key' -o -name 'id_rsa*' -o \
		-name '*.xlsx' -o -name '*.dump' -o -name '*.sqlite*' -o -name PG_VERSION -o -name .git -o \
		-name .verify -o -name fixtures \) -print
	grep -rlE 'BEGIN ([A-Z]+ )?PRIVATE KEY' app 2>/dev/null || true
	for secret in "$@"; do grep -rlF -- "$secret" . 2>/dev/null | sed "s|\$| holds a secret|" || true; done
) || { echo "could not read the unpacked layers"; exit 1; }
if [[ -n $problems ]]; then
	echo "$problems"
	exit 1
fi
echo "$layers layers; /app: $(cd "$fs/app" && ls -A | tr '\n' ' '); /app/src: $(cd "$fs/app" && find src -type f | wc -l) files"
