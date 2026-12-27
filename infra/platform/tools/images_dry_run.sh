#!/usr/bin/env bash
# Local dry run of images.yml's publish chain (spec/infra T4, AC11): build one image for arm64, publish it with
# tools/images_publish.sh to a throwaway registry, then verify the signature and the SBOM attestation by digest,
# and show that an unsigned digest and the wrong key are refused.
#
# Keyless signing needs a GitHub Actions OIDC token, so this uses a throwaway key and an empty signing config:
# no Fulcio, no Rekor. cosign runs on a Docker network with no route out (--internal), so nothing can reach a
# public service. Usage, from the repo root:  infra/platform/tools/images_dry_run.sh [workload]   (default frontend)
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../../.." && pwd)
workload=${1:-frontend}
while IFS='=' read -r key value; do
  [[ $key =~ ^[A-Z_]+$ ]] && export "$key=$value"
done < "$here/ci-versions.env"
dockerfile=$(python3 -I -c "import sys; sys.path.insert(0, '$here'); import images_targets as t; print(t.WORKLOADS['$workload']['dockerfile'])")

run=$(mktemp -d "${TMPDIR:-/tmp}/images-dry-run.XXXXXX")
net=t04-dry-run-$$ reg=t04-dry-run-reg-$$ port=${DRY_RUN_PORT:-15000}
# shellcheck disable=SC2329  # run by the EXIT trap
cleanup() { docker rm -f "$reg" >/dev/null 2>&1 || true; docker network rm "$net" >/dev/null 2>&1 || true; rm -rf "$run"; }
trap cleanup EXIT

docker network create --internal "$net" >/dev/null
docker run -d --rm --name "$reg" -p "127.0.0.1:$port:5000" "$REGISTRY_IMAGE" >/dev/null
docker network connect "$net" "$reg"
cosign_in_net=(docker run --rm --network "$net" -v "$run:$run" -w "$run" -e COSIGN_PASSWORD= "$COSIGN_IMAGE")
"${cosign_in_net[@]}" generate-key-pair >/dev/null 2>&1
echo '{"mediaType":"application/vnd.dev.sigstore.signingconfig.v0.2+json"}' > "$run/signing-config.json"
echo '{"mediaType":"application/vnd.dev.sigstore.trustedroot+json;version=0.1"}' > "$run/trusted-root.json"

local_tag="local/$workload:dry-run"
docker buildx build --platform linux/arm64 --load -f "$repo/$dockerfile" -t "$local_tag" "$repo" >/dev/null 2>&1

export COSIGN="docker run --rm --network $net -v $run:$run -w $run -e COSIGN_PASSWORD= $COSIGN_IMAGE"
export COSIGN_SIGN_ARGS="--key cosign.key --signing-config signing-config.json --allow-http-registry"
export COSIGN_REPOSITORY="$reg:5000/themistra/$workload"
export SYFT_DOCKER_ARGS="--network $net -e SYFT_REGISTRY_INSECURE_USE_HTTP=true"
echo '{}' > "$run/syft-docker-config.json"
export SYFT_DOCKER_CONFIG="$run/syft-docker-config.json"
export PUBLISH_WORKDIR=$run
"$here/images_publish.sh" "$local_tag" "127.0.0.1:$port/themistra/$workload" "sha-dry-run" "$workload" "$run/$workload.json"
digest=$(python3 -I -c "import json; print(json.load(open('$run/$workload.json'))['digest'])")

# The digest the registry holds, read independently of images_publish.sh (Kimi T4-R09).
registry_digest=$(docker buildx imagetools inspect "127.0.0.1:$port/themistra/$workload:sha-dry-run" | awk '/^Digest:/ { print $2; exit }')
verify=(--allow-http-registry --trusted-root trusted-root.json --rekor-threshold=0 --timestamp-threshold=0)
status=0
expect_ok() {       # expect_ok DESCRIPTION COMMAND...
  local what=$1; shift
  if "$@"; then echo "PASS  $what"; else echo "FAIL  $what"; status=1; fi
}
expect_refused() {  # expect_refused DESCRIPTION COMMAND...
  local what=$1; shift
  if "$@"; then echo "FAIL  $what (it was accepted)"; status=1; else echo "PASS  $what"; fi
}
# shellcheck disable=SC2329  # run through expect_ok/expect_refused's "$@"
quiet() { "$@" >/dev/null 2>&1; }

expect_ok "the signed digest is the one the registry holds ($registry_digest)" test "$digest" = "$registry_digest"
expect_ok "signature verifies for $workload@$digest" \
  quiet "${cosign_in_net[@]}" verify --key cosign.pub "${verify[@]}" "$COSIGN_REPOSITORY@$digest"
"${cosign_in_net[@]}" verify-attestation --key cosign.pub --type spdxjson "${verify[@]}" \
  "$COSIGN_REPOSITORY@$digest" > "$run/attestation.json" 2>/dev/null || true
expect_ok "the SPDX SBOM attestation verifies and holds an SPDX document" python3 -I -c '
import base64, json, sys
payload = json.loads(base64.b64decode(json.loads(open(sys.argv[1]).readline())["payload"]))
assert payload["predicateType"].startswith("https://spdx.dev/Document"), payload["predicateType"]
assert payload["predicate"]["spdxVersion"].startswith("SPDX-"), payload["predicate"].get("spdxVersion")
' "$run/attestation.json"

# Negatives: a digest nobody signed, and the right digest under another key.
docker pull -q --platform linux/arm64 "$REGISTRY_IMAGE" >/dev/null
docker tag "$REGISTRY_IMAGE" "127.0.0.1:$port/themistra/unsigned:x"
docker push --quiet "127.0.0.1:$port/themistra/unsigned:x" >/dev/null
unsigned=$(docker buildx imagetools inspect "127.0.0.1:$port/themistra/unsigned:x" | awk '/^Digest:/ { print $2; exit }')
expect_refused "an unsigned digest is refused" \
  quiet "${cosign_in_net[@]}" verify --key cosign.pub "${verify[@]}" "$reg:5000/themistra/unsigned@$unsigned"
mkdir "$run/other"
docker run --rm -v "$run/other:/k" -w /k -e COSIGN_PASSWORD= "$COSIGN_IMAGE" generate-key-pair >/dev/null 2>&1
expect_refused "the signature does not verify under another key" \
  quiet "${cosign_in_net[@]}" verify --key other/cosign.pub "${verify[@]}" "$COSIGN_REPOSITORY@$digest"
exit $status
