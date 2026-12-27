#!/usr/bin/env bash
# Publish one tested image (spec/infra T4, R22): push it, read the digest the registry holds, sign that digest,
# and attach a signed SPDX SBOM to it. Keyless (GitHub OIDC) in images.yml; tools/images_dry_run.sh runs the same
# script with a throwaway key and no transparency log.
#
#   images_publish.sh LOCAL_TAG REPOSITORY TAG WORKLOAD OUT_JSON
#
# Environment: SYFT_IMAGE (required); COSIGN (default: cosign); COSIGN_SIGN_ARGS (extra sign/attest flags, the dry
# run's key); COSIGN_REPOSITORY (the repository as cosign and syft reach it, default REPOSITORY; the dry run's tools
# see their registry under another name); SYFT_DOCKER_ARGS (extra `docker run` flags for syft, the dry run's network
# and plain-HTTP setting); SYFT_DOCKER_CONFIG (the registry login file syft reads, default the runner's
# $DOCKER_CONFIG/config.json, where amazon-ecr-login writes); PUBLISH_WORKDIR (where the SBOM is written; the dry run mounts it into cosign).
# A failed push, sign or attest fails the leg; the recovery is re-running the workflow (each step is idempotent).
# Writes OUT_JSON and, beside it, the SBOM (OUT_JSON with .spdx.json).
set -euo pipefail
local_tag=$1 repository=$2 tag=$3 workload=$4 out=$5
: "${SYFT_IMAGE:?set SYFT_IMAGE (tools/ci-versions.env)}"
read -r -a cosign <<< "${COSIGN:-cosign}"
read -r -a sign_args <<< "${COSIGN_SIGN_ARGS:-}"
read -r -a syft_docker_args <<< "${SYFT_DOCKER_ARGS:-}"
cosign_repository=${COSIGN_REPOSITORY:-$repository}
work=$(mktemp -d "${PUBLISH_WORKDIR:-${TMPDIR:-/tmp}}/publish.XXXXXX")
trap 'rm -rf "$work"' EXIT

docker tag "$local_tag" "$repository:$tag"
docker push --quiet "$repository:$tag" >/dev/null
digest=$(docker buildx imagetools inspect "$repository:$tag" | awk '/^Digest:/ { print $2; exit }')
[[ $digest =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "no digest for $repository:$tag" >&2; exit 1; }

# The SBOM is read from the registry by the digest about to be signed (Kimi T4-R02/R07), with the registry login
# the runner already holds, read only; syft gets no access to the Docker daemon.
syft_config=${SYFT_DOCKER_CONFIG:-${DOCKER_CONFIG:-$HOME/.docker}/config.json}
docker run --rm "${syft_docker_args[@]}" -v "$syft_config:/syft-docker/config.json:ro" \
  -e DOCKER_CONFIG=/syft-docker "$SYFT_IMAGE" "registry:$cosign_repository@$digest" -o spdx-json \
  > "$work/sbom.spdx.json"

"${cosign[@]}" sign --yes "${sign_args[@]}" "$cosign_repository@$digest"
"${cosign[@]}" attest --yes "${sign_args[@]}" --type spdxjson --predicate "$work/sbom.spdx.json" \
  "$cosign_repository@$digest"
cp "$work/sbom.spdx.json" "${out%.json}.spdx.json"

printf '{"workload":"%s","repository":"%s","tag":"%s","digest":"%s"}\n' \
  "$workload" "$repository" "$tag" "$digest" > "$out"
echo "$workload $repository@$digest"
