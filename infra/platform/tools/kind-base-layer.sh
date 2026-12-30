#!/usr/bin/env bash
# T17 D09: the base layer, reconciled by Flux in a kind cluster with Cilium, then checked for what it promises:
#   - every layer but infra-storage becomes Ready, in dependency order;
#   - Pod Security refuses a privileged pod in an application namespace (R19);
#   - a pod in auth cannot reach a pod in crypto, and can once a policy allows it (R18; Cilium enforces);
#   - the webhook gives a pod whose service account names a role its web-identity credentials (L8), and ESO's
#     pods have theirs (its layer runs after the webhook's).
# infra-storage needs AWS (EBS, IMDS): it gets a server dry-run only. Needs docker, kind, helm and kubectl.
#
#   tools/kind-base-layer.sh            # from infra/platform; leaves nothing behind
set -euo pipefail

cd "$(dirname "$0")/.."
PY=${PYTHON:-python3}
# The CI pins, without their comments (eval: macOS's bash 3.2 cannot source a process substitution).
set -a
eval "$(grep -v '^#' tools/ci-versions.env)"
set +a
get() { "$PY" tools/render.py --get rehearsal "$1"; }

NAME=t17-base
REG=t17-registry
IMDS=t17-imds
W=$(mktemp -d)
cleanup() {
  kind delete cluster --name "$NAME" >/dev/null 2>&1 || true
  docker rm -f "$REG" "$IMDS" >/dev/null 2>&1 || true
  rm -rf "$W"
}
trap cleanup EXIT
log() { printf '\n== %s\n' "$*"; }
fail() { printf 'FAIL: %s\n' "$*" >&2; exit 1; }
kc() { kubectl --context "kind-$NAME" "$@"; }
flux() { docker run --rm --network kind -v "$W:/w" -e KUBECONFIG=/w/kubeconfig "$FLUX_CLI_IMAGE" "$@"; }

[ "${FLUX_CLI_IMAGE%%@*}" = "ghcr.io/fluxcd/flux-cli:$(get versions.flux)" ] \
  || fail "FLUX_CLI_IMAGE (tools/ci-versions.env) is not versions.flux $(get versions.flux)"

log "cluster (kind $(get versions.kind_node.image)), no default CNI"
cat > "$W/kind.yaml" <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
EOF
kind create cluster --name "$NAME" --config "$W/kind.yaml" \
  --image "$(get versions.kind_node.image)@$(get versions.kind_node.digest)" --wait 0s
kind get kubeconfig --internal --name "$NAME" > "$W/kubeconfig"

log "Cilium $(get versions.base_charts.cilium) (NetworkPolicy enforcement)"
export HELM_CONFIG_HOME="$W/helm" HELM_CACHE_HOME="$W/helm/cache" HELM_DATA_HOME="$W/helm/data"
helm repo add cilium https://helm.cilium.io >/dev/null
helm --kube-context "kind-$NAME" install cilium cilium/cilium --version "$(get versions.base_charts.cilium)" \
  -n kube-system --set ipam.mode=kubernetes --set operator.replicas=1 --wait --timeout 10m >/dev/null
kc wait node --all --for=condition=Ready --timeout=5m

log "Flux $(get versions.flux), and the tree as an OCI artifact"
flux install --version "$(get versions.flux)" >/dev/null
docker run -d --name "$REG" --network kind "$REGISTRY_IMAGE" >/dev/null
mkdir -p "$W/stage/infra/platform"
cp -R gitops "$W/stage/infra/platform/gitops"
G="$W/stage/infra/platform/gitops/infrastructure"
# kind's kubelets serve self-signed certificates; production's are signed (task 14: serverTLSBootstrap).
"$PY" - "$G/base/metrics-server.yaml" <<'EOF'
import sys, yaml
p = sys.argv[1]
d = yaml.safe_load(open(p))
d["spec"]["values"]["args"] = ["--kubelet-insecure-tls"]
open(p, "w").write(yaml.safe_dump(d, sort_keys=False))
EOF
"$PY" - "$G/layers/layers.yaml" <<'EOF'
import sys, yaml
p = sys.argv[1]
docs = [d for d in yaml.safe_load_all(open(p)) if d and d["metadata"]["name"] != "infra-storage"]
for d in docs:
    d["spec"]["sourceRef"]["kind"] = "OCIRepository"
open(p, "w").write(yaml.safe_dump_all(docs, sort_keys=False))
EOF
flux push artifact "oci://$REG:5000/gitops:t17" --path=/w/stage --insecure-registry \
  --source=local --revision="t17@sha1:$(git rev-parse HEAD)" >/dev/null

log "the source, platform-values and dummy platform-outputs"
kc apply -f gitops/clusters/rehearsal/generated/platform-values.yaml >/dev/null
ACCOUNT=123456789012
kc -n flux-system create configmap platform-outputs --from-literal=aws_account_id=$ACCOUNT \
  --from-literal=platform_key_arn="arn:aws:kms:$(get aws.region):$ACCOUNT:key/00000000-0000-4000-8000-000000000000" >/dev/null
kc apply -f - >/dev/null <<EOF
apiVersion: source.toolkit.fluxcd.io/v1
kind: OCIRepository
metadata: {name: flux-system, namespace: flux-system}
spec:
  interval: 10m
  url: oci://$REG:5000/gitops
  insecure: true
  ref: {tag: t17}
EOF
kc apply -f "$G/layers/layers.yaml" >/dev/null

log "every layer Ready (base, identity, secrets, secret-store)"
for k in infra-base infra-identity infra-secrets infra-secret-store; do
  kc -n flux-system wait "kustomization/$k" --for=condition=Ready --timeout=20m >/dev/null \
    || { kc -n flux-system get kustomizations,helmreleases -A; fail "$k is not Ready"; }
  echo "ok: $k Ready"
done

log "infra-storage: server dry-run (it needs AWS)"
kc -n flux-system get cm platform-values platform-outputs -o json | "$PY" -c '
import json, sys
for c in json.load(sys.stdin)["items"]:
    for k, v in c["data"].items():
        print(f"{k}={v}")' > "$W/values.env"
kubectl kustomize gitops/infrastructure/storage \
  | docker run --rm -i --env-file "$W/values.env" "$FLUX_CLI_IMAGE" envsubst --strict > "$W/storage.yaml"
kc apply --dry-run=server -f "$W/storage.yaml" >/dev/null
echo "ok: storage admitted"
# Kimi T17-TR09: storage gets no live test here, so check what the substituted class says (AC2).
"$PY" - "$W/storage.yaml" "$ACCOUNT" "$(get aws.region)" <<'EOF'
import sys, yaml
path, account, region = sys.argv[1:]
sc = [d for d in yaml.safe_load_all(open(path)) if d and d["kind"] == "StorageClass"]
assert len(sc) == 1, sc
sc = sc[0]
want = {"provisioner": "ebs.csi.aws.com", "reclaimPolicy": "Retain", "volumeBindingMode": "WaitForFirstConsumer",
        "allowVolumeExpansion": True}
assert {k: sc.get(k) for k in want} == want, sc
assert sc["parameters"] == {"type": "gp3", "encrypted": "true",
    "kmsKeyId": f"arn:aws:kms:{region}:{account}:key/00000000-0000-4000-8000-000000000000"}, sc["parameters"]
EOF
echo "ok: the gp3 class is Retain, WaitForFirstConsumer and encrypted with the platform key"

log "R19: a privileged pod in auth is refused"
out=$(kc -n auth run t17-privileged --image="$AGNHOST_IMAGE" --dry-run=server --privileged -- pause 2>&1) \
  && fail "a privileged pod was admitted in auth: $out"
grep -q 'violates PodSecurity "restricted' <<<"$out" || fail "refused, but not by Pod Security: $out"
echo "ok: refused by Pod Security"

log "R18: auth cannot reach crypto; L8: the webhook injects credentials"
pod() {  # pod <namespace> <name> <service account> <agnhost args...>
  local ns=$1 name=$2 sa=$3; shift 3
  "$PY" - "$ns" "$name" "$sa" "$AGNHOST_IMAGE" "$@" <<'EOF' | kc apply -f - >/dev/null
import json, sys
ns, name, sa, image, *args = sys.argv[1:]
print(json.dumps({"apiVersion": "v1", "kind": "Pod", "metadata": {"name": name, "namespace": ns, "labels": {"t17": name}},
  "spec": {"serviceAccountName": sa, "securityContext": {"runAsNonRoot": True, "runAsUser": 65534,
           "seccompProfile": {"type": "RuntimeDefault"}},
           "containers": [{"name": "c", "image": image, "args": args, "securityContext": {
               "allowPrivilegeEscalation": False, "capabilities": {"drop": ["ALL"]}}}]}}))
EOF
}
kc -n auth create serviceaccount t17-probe >/dev/null
kc -n auth annotate serviceaccount t17-probe "eks.amazonaws.com/role-arn=arn:aws:iam::$ACCOUNT:role/t17-probe" >/dev/null
pod crypto t17-server default netexec --http-port=8080
pod auth t17-client t17-probe pause
kc -n crypto wait pod/t17-server --for=condition=Ready --timeout=3m >/dev/null
kc -n auth wait pod/t17-client --for=condition=Ready --timeout=3m >/dev/null
SERVER=$(kc -n crypto get pod t17-server -o jsonpath='{.status.podIP}')
connect() { kc -n auth exec t17-client -- /agnhost connect "$SERVER:8080" --timeout=5s >/dev/null 2>&1; }
connect && fail "auth reached crypto through the default deny"
echo "ok: auth -> crypto refused"
kc apply -f - >/dev/null <<EOF
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: {name: t17-allow, namespace: auth}
spec:
  endpointSelector: {matchLabels: {t17: t17-client}}
  egress: [{toEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: crypto, t17: t17-server}}]}]
---
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: {name: t17-allow, namespace: crypto}
spec:
  endpointSelector: {matchLabels: {t17: t17-server}}
  ingress: [{fromEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: auth, t17: t17-client}}]}]
EOF
ok=; for _ in $(seq 1 15); do connect && { ok=1; break; }; sleep 2; done
[ -n "$ok" ] || fail "auth still cannot reach crypto with a policy that allows it: the refusal above proves nothing"
echo "ok: auth -> crypto allowed once a policy says so"

env_of() {  # env_of <namespace> <pod name | -l selector>: each container's env, NAME=VALUE
  local ns=$1; shift
  kc -n "$ns" get pods "$@" -o json | "$PY" -c '
import json, sys
d = json.load(sys.stdin); items = d.get("items", [d])
for p in items:
    for c in p["spec"]["containers"]:
        for e in c.get("env", []):
            print(p["metadata"]["name"], e["name"] + "=" + str(e.get("value")))'
}
probe=$(env_of auth t17-client)
grep -q "AWS_ROLE_ARN=arn:aws:iam::$ACCOUNT:role/t17-probe" <<<"$probe" || fail "no role injected: $probe"
grep -q "AWS_WEB_IDENTITY_TOKEN_FILE=/var/run/secrets/eks.amazonaws.com/serviceaccount/token" <<<"$probe" \
  || fail "no token file injected: $probe"
grep -q "AWS_REGION=$(get aws.region)" <<<"$probe" || fail "no region injected: $probe"
echo "ok: the probe pod has its role, token and region"
eso=$(env_of external-secrets -l app.kubernetes.io/name=external-secrets)
grep -q "AWS_ROLE_ARN=arn:aws:iam::$ACCOUNT:role/$(get tags.project)-rehearsal-external-secrets" <<<"$eso" \
  || fail "ESO's controller has no role: $eso"
echo "ok: ESO's controller has its role"

log "R17: no pod reaches the instance metadata address; the host network does"
# kind has no IMDS. As on EC2, the address is off the node: a container on kind's network answers on
# 169.254.169.254 and, as a control that nothing denies, on 169.254.169.253; the node routes both to it. (An
# address on the node itself would be Cilium's host entity, which a CIDR rule never selects.)
NODE="$NAME-control-plane"
docker run -d --name "$IMDS" --network kind "$AGNHOST_IMAGE" netexec --http-port=8099 >/dev/null
NODE_IMAGE="$(get versions.kind_node.image)@$(get versions.kind_node.digest)"
for a in 169.254.169.254 169.254.169.253; do
  docker run --rm --network "container:$IMDS" --cap-add NET_ADMIN --entrypoint ip "$NODE_IMAGE" addr add "$a/32" dev lo
  docker exec "$NODE" ip route add "$a/32" via "$(docker inspect -f '{{.NetworkSettings.Networks.kind.IPAddress}}' "$IMDS")"
done
kc apply -f - >/dev/null <<EOF
apiVersion: v1
kind: Pod
metadata: {name: t17-hostnet, namespace: default}
spec:
  hostNetwork: true
  containers: [{name: c, image: "$AGNHOST_IMAGE", args: [pause]}]
EOF
pod default t17-plain default pause
kc wait pod/t17-hostnet pod/t17-plain --for=condition=Ready --timeout=3m >/dev/null
reach() { kc -n "$1" exec "$2" -- /agnhost connect "$3:8099" --timeout=5s >/dev/null 2>&1; }
ok=; for _ in $(seq 1 15); do reach default t17-plain 169.254.169.253 && { ok=1; break; }; sleep 2; done
[ -n "$ok" ] || fail "a pod cannot reach 169.254.169.253: the refusals below would prove nothing"
echo "ok: a pod reaches 169.254.169.253 (control)"
reach default t17-plain 169.254.169.254 && fail "a pod in default reached 169.254.169.254"
reach auth t17-client 169.254.169.254 && fail "a pod in auth reached 169.254.169.254"
echo "ok: pods in default and auth cannot reach 169.254.169.254"
kc exec t17-hostnet -- /agnhost connect 169.254.169.254:8099 --timeout=5s >/dev/null 2>&1 \
  || fail "the host network cannot reach 169.254.169.254 (the EBS controller and the etcd job need it)"
echo "ok: the host network reaches it"

log "every operator image is pinned by digest (the charts take tag@digest; Kimi T17-IR06)"
bad=$(kc get pods -A -o json | "$PY" -c '
import json, sys
ns = {"cert-manager", "external-secrets", "pod-identity"}
for p in json.load(sys.stdin)["items"]:
    m = p["metadata"]
    if m["namespace"] in ns or m["name"].startswith("metrics-server"):
        for c in p["spec"].get("initContainers", []) + p["spec"]["containers"]:
            if "@sha256:" not in c["image"]:
                print(m["namespace"], m["name"], c["image"])')
[ -z "$bad" ] || fail "images without a digest: $bad"
echo "ok: every operator image has a digest"

log "PASS"
