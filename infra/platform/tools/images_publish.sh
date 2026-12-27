#!/usr/bin/env bash
# Publish one tested image (spec/infra T4, R22): push it, read the digest the registry holds, sign that digest,
# and attach a signed SPDX SBOM to it. Keyless (GitHub OIDC) in images.yml; tools/images_dry_run.sh runs the same
# script with a throwaway key and no transparency log.
#
#   images_publish.sh LOCAL_TAG REPOSITORY TAG WORKLOAD OUT_JSON
#
# Environment: SYFT_IMAGE (required); COSIGN (default: cosign); COSIGN_SIGN_ARGS (extra sign/attest flags, the dry
# run's key); COSIGN_REPOSITORY (the repository as cosign reaches it, default REPOSITORY; the dry run's cosign sees
# its registry under another name); PUBLISH_WORKDIR (where the SBOM is written; the dry run mounts it into cosign).
# Writes OUT_JSON and, beside it, the SBOM (OUT_JSON with .spdx.json).
set -euo pipefail
local_tag=$1 repository=$2 tag=$3 workload=$4 out=$5
: "${SYFT_IMAGE:?set SYFT_IMAGE (tools/ci-versions.env)}"
read -r -a cosign <<< "${COSIGN:-cosign}"
read -r -a sign_args <<< "${COSIGN_SIGN_ARGS:-}"
cosign_repository=${COSIGN_REPOSITORY:-$repository}
work=$(mktemp -d "${PUBLISH_WORKDIR:-${TMPDIR:-/tmp}}/publish.XXXXXX")
trap 'rm -rf "$work"' EXIT

docker tag "$local_tag" "$repository:$tag"
docker push --quiet "$repository:$tag" >/dev/null
digest=$(docker buildx imagetools inspect "$repository:$tag" | awk '/^Digest:/ { print $2; exit }')
[[ $digest =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "no digest for $repository:$tag" >&2; exit 1; }

# The SBOM describes the image that was tested and pushed (same content as the digest).
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock "$SYFT_IMAGE" "docker:$local_tag" -o spdx-json \
  > "$work/sbom.spdx.json"

"${cosign[@]}" sign --yes "${sign_args[@]}" "$cosign_repository@$digest"
"${cosign[@]}" attest --yes "${sign_args[@]}" --type spdxjson --predicate "$work/sbom.spdx.json" \
  "$cosign_repository@$digest"
cp "$work/sbom.spdx.json" "${out%.json}.spdx.json"

printf '{"workload":"%s","repository":"%s","tag":"%s","digest":"%s"}\n' \
  "$workload" "$repository" "$tag" "$digest" > "$out"
echo "$workload $repository@$digest"
