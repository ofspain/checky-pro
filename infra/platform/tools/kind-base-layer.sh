#!/usr/bin/env bash
# T17 D09: the base layer, reconciled by Flux in a kind cluster with Cilium, then checked for what it promises:
#   - every layer but infra-storage becomes Ready, in dependency order;
#   - Pod Security refuses a privileged pod in an application namespace (R19);
#   - a pod in auth cannot reach a pod in crypto, and can once a policy allows it (R18; Cilium enforces);
#   - the webhook gives a pod whose service account names a role its web-identity credentials (L8), and ESO's
#     pods have theirs (its layer runs after the webhook's).
# infra-storage needs AWS (EBS, IMDS): it gets a server dry-run only.
# T20 D09, the data layers, on three workers labelled with config's zones:
#   - themistra-pg's three instances are Ready, one per zone, with a synchronous standby;
#   - auth_owner reaches auth over TLS with the password ESO delivered, and is refused without TLS and at
#     payment (auth_app's CONNECT and privileges are task 22's grants);
#   - WAL reaches an S3 stand-in, and an on-demand base backup completes.
# Stand-ins, in the staged copy only: ESO's fake provider for SSM, LocalStack for S3 (static keys, its endpoint),
# kind's `standard` class for gp3. Needs docker, kind, helm and kubectl.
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
ZONES=$(get aws.availability_zones)
"$PY" - "$ZONES" > "$W/kind.yaml" <<'EOF'
import json, sys
nodes = [{"role": "control-plane"}] + [{"role": "worker", "labels": {"topology.kubernetes.io/zone": z}}
                                       for z in json.loads(sys.argv[1])]
print(json.dumps({"kind": "Cluster", "apiVersion": "kind.x-k8s.io/v1alpha4",
                  "networking": {"disableDefaultCNI": True}, "nodes": nodes}))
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
    d["spec"]["dependsOn"] = [x for x in d["spec"].get("dependsOn", []) if x["name"] != "infra-storage"]
open(p, "w").write(yaml.safe_dump_all(docs, sort_keys=False))
EOF
"$PY" - "$G" <<'EOF'
import os, sys, yaml
g = sys.argv[1]
def rewrite(rel, change):
    p = os.path.join(g, rel)
    docs = [d for d in yaml.safe_load_all(open(p)) if d]
    for d in docs:
        change(d)
    open(p, "w").write(yaml.safe_dump_all(docs, sort_keys=False))
roles = [r["name"] for r in yaml.safe_load(open(os.path.join(g, "postgres/cluster.yaml")))["spec"]["managed"]["roles"]]
def store(d):  # SSM -> ESO's fake provider, one value per role
    d["spec"]["provider"] = {"fake": {"data": [{"key": f"/themistra/rehearsal/postgres/{r}", "value": f"t20-{r}-pw"}
                                               for r in roles]}}
rewrite("secret-store/cluster-secret-store.yaml", store)
def cluster(d):
    if d["kind"] == "Cluster":
        d["spec"]["storage"]["storageClass"] = "standard"
rewrite("postgres/cluster.yaml", cluster)
def objectstore(d):
    if d["kind"] == "ObjectStore":
        c = d["spec"]["configuration"]
        c["endpointURL"] = "http://s3.t20-s3.svc:4566"
        c["s3Credentials"] = {"accessKeyId": {"name": "t20-s3", "key": "id"},
                              "secretAccessKey": {"name": "t20-s3", "key": "secret"}}
        # LocalStack 3.8 refuses boto3's default CRC32 on multipart UploadPart ("Checksum Type mismatch"),
        # which a base backup uses and WAL does not (run 6). Real S3 accepts it: stand-in only.
        d["spec"]["instanceSidecarConfiguration"] = {"env": [
            {"name": "AWS_REQUEST_CHECKSUM_CALCULATION", "value": "when_required"},
            {"name": "AWS_RESPONSE_CHECKSUM_VALIDATION", "value": "when_required"}]}
rewrite("postgres/backups.yaml", objectstore)
def network(d):
    d["spec"]["egress"].append({"toEndpoints": [{"matchLabels": {"k8s:io.kubernetes.pod.namespace": "t20-s3"}}],
                                "toPorts": [{"ports": [{"port": "4566", "protocol": "TCP"}]}]})
rewrite("postgres/network.yaml", network)
EOF
flux push artifact "oci://$REG:5000/gitops:t17" --path=/w/stage --insecure-registry \
  --source=local --revision="t17@sha1:$(git rev-parse HEAD)" >/dev/null

log "the source, platform-values and dummy platform-outputs"
kc apply -f gitops/clusters/rehearsal/generated/platform-values.yaml >/dev/null
ACCOUNT=123456789012
kc -n flux-system create configmap platform-outputs --from-literal=aws_account_id=$ACCOUNT \
  --from-literal=backups_bucket="themistra-rehearsal-backups-$ACCOUNT" \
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
log "the S3 stand-in (LocalStack, S2's pin) and its bucket"
kc create namespace t20-s3 >/dev/null
kc -n t20-s3 create deployment s3 --image="$LOCALSTACK_IMAGE" --port=4566 >/dev/null
kc -n t20-s3 set resources deployment s3 --requests=memory=768Mi --limits=memory=768Mi >/dev/null  # S2: it needs 768 Mi
kc -n t20-s3 expose deployment s3 --port=4566 >/dev/null
kc -n t20-s3 rollout status deployment/s3 --timeout=5m >/dev/null
for _ in $(seq 1 30); do kc -n t20-s3 exec deploy/s3 -- awslocal s3 mb "s3://themistra-rehearsal-backups-$ACCOUNT" >/dev/null 2>&1 && break; sleep 2; done
grep -q "themistra-rehearsal-backups-$ACCOUNT" <<<"$(kc -n t20-s3 exec deploy/s3 -- awslocal s3 ls)" || fail "no stand-in bucket"
kc create namespace postgres --dry-run=client -o yaml | kc apply -f - >/dev/null  # Flux adopts it in infra-base
kc -n postgres create secret generic t20-s3 --from-literal=id=test --from-literal=secret=test >/dev/null  # LocalStack takes any pair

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
docker run -d --name "$IMDS" --network kind "$AGNHOST_IMAGE" netexec --http-port=8099 >/dev/null
NODE_IMAGE="$(get versions.kind_node.image)@$(get versions.kind_node.digest)"
for a in 169.254.169.254 169.254.169.253; do
  docker run --rm --network "container:$IMDS" --cap-add NET_ADMIN --entrypoint ip "$NODE_IMAGE" addr add "$a/32" dev lo
  for n in $(kind get nodes --name "$NAME"); do
    docker exec "$n" ip route add "$a/32" via "$(docker inspect -f '{{.NetworkSettings.Networks.kind.IPAddress}}' "$IMDS")"
  done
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
ns = {"cert-manager", "external-secrets", "pod-identity", "cnpg-system", "postgres"}  # Kimi T20-IR04
for p in json.load(sys.stdin)["items"]:
    m = p["metadata"]
    if m["namespace"] in ns or m["name"].startswith("metrics-server"):
        for c in p["spec"].get("initContainers", []) + p["spec"]["containers"]:
            if "@sha256:" not in c["image"]:
                print(m["namespace"], m["name"], c["image"])')
[ -z "$bad" ] || fail "images without a digest: $bad"
echo "ok: every operator image has a digest"

log "T20: the data layers Ready"
for k in data-postgres-operator data-postgres; do
  kc -n flux-system wait "kustomization/$k" --for=condition=Ready --timeout=25m >/dev/null \
    || { kc -n flux-system get kustomizations,helmreleases -A; kc -n postgres get cluster,pods,externalsecrets; fail "$k is not Ready"; }
  echo "ok: $k Ready"
done
kc -n postgres wait cluster/themistra-pg --for=condition=Ready --timeout=15m >/dev/null || fail "themistra-pg is not Ready"

log "L7: three instances on three zones, one synchronous standby"
zones=$(kc -n postgres get pods -l cnpg.io/cluster=themistra-pg,cnpg.io/podRole=instance \
  -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}' \
  | while read -r n; do kc get node "$n" -o jsonpath='{.metadata.labels.topology\.kubernetes\.io/zone}{"\n"}'; done | sort -u | wc -l)
[ "$zones" -eq 3 ] || fail "the instances are on $zones zones"
echo "ok: three instances, three zones"
PRIMARY=$(kc -n postgres get cluster themistra-pg -o jsonpath='{.status.currentPrimary}')
psql_primary() { kc -n postgres exec "$PRIMARY" -c postgres -- psql -qAt -c "$1"; }
sync=0; for _ in $(seq 1 30); do
  sync=$(psql_primary "select count(*) from pg_stat_replication where sync_state in ('quorum','sync')")
  [ "$sync" -ge 1 ] && break; sleep 2; done
[ "$sync" -ge 1 ] || fail "no synchronous standby"
echo "ok: $sync synchronous standby(s) on $PRIMARY"

log "AC3: auth_owner over TLS with ESO's password; refused without TLS and at payment"
# A service's egress to Postgres is task 22's; this one allows only the probe.
kc apply -f - >/dev/null <<EOF
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: {name: t20-probe, namespace: auth}
spec:
  endpointSelector: {matchLabels: {t20: probe}}
  egress:
    - toEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: postgres}}]
      toPorts: [{ports: [{port: "5432", protocol: TCP}]}]
    - toEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: kube-system, k8s-app: kube-dns}}]
      toPorts: [{ports: [{port: "53", protocol: ANY}]}]
EOF
kc -n auth wait externalsecret/pg-auth-owner --for=condition=Ready --timeout=5m >/dev/null || fail "ESO did not deliver pg-auth-owner"
"$PY" - "$(get versions.postgres_image)@$(get versions.postgres_image_digest)" <<'EOF' | kc apply -f - >/dev/null
import json, sys
print(json.dumps({"apiVersion": "v1", "kind": "Pod", "metadata": {"name": "t20-probe", "namespace": "auth",
  "labels": {"t20": "probe"}}, "spec": {"securityContext": {"runAsNonRoot": True, "runAsUser": 26,
  "seccompProfile": {"type": "RuntimeDefault"}}, "containers": [{"name": "c", "image": sys.argv[1],
  "command": ["sleep", "infinity"], "env": [{"name": "PGPASSWORD", "valueFrom": {"secretKeyRef":
  {"name": "pg-auth-owner", "key": "password"}}}], "securityContext": {"allowPrivilegeEscalation": False,
  "capabilities": {"drop": ["ALL"]}}}]}}))
EOF
kc -n auth wait pod/t20-probe --for=condition=Ready --timeout=5m >/dev/null
pq() { kc -n auth exec t20-probe -- psql "host=themistra-pg-rw.postgres.svc user=auth_owner connect_timeout=10 $1" -qAt -c 'select 1' 2>&1; }
ok=; for _ in $(seq 1 30); do [ "$(pq 'dbname=auth sslmode=require')" = 1 ] && { ok=1; break; }; sleep 3; done
[ -n "$ok" ] || fail "auth_owner cannot reach auth over TLS: $(pq 'dbname=auth sslmode=require')"
echo "ok: auth_owner reached auth over TLS"
out=$(pq 'dbname=auth sslmode=disable' || true); grep -q 'no pg_hba.conf entry\|rejects connection' <<<"$out" || fail "plain auth_owner was not refused by pg_hba: $out"
echo "ok: refused without TLS"
out=$(pq 'dbname=payment sslmode=require' || true); grep -q 'no pg_hba.conf entry\|rejects connection' <<<"$out" || fail "auth_owner at payment was not refused by pg_hba: $out"
echo "ok: refused at payment"
# Kimi T20-IR01: auth_app gets CONNECT only from task 22's migration; until then it is refused.
kc -n auth exec t20-probe -- env PGPASSWORD="$(kc -n auth get secret pg-auth-app -o jsonpath='{.data.password}' | base64 -d)" \
  psql "host=themistra-pg-rw.postgres.svc user=auth_app dbname=auth sslmode=require connect_timeout=10" -qAt -c 'select 1' \
  > "$W/app.out" 2>&1 && fail "auth_app connected before any grant"
grep -q 'permission denied for database "auth"' "$W/app.out" || fail "auth_app refused, but not for CONNECT: $(cat "$W/app.out")"
echo "ok: auth_app refused until task 22 grants CONNECT"
# Kimi T20-TR07: Postgres admits only the four service namespaces; the probe in auth is the control.
"$PY" - "$(get versions.postgres_image)@$(get versions.postgres_image_digest)" <<'EOF' | kc apply -f - >/dev/null
import json, sys
print(json.dumps({"apiVersion": "v1", "kind": "Pod", "metadata": {"name": "t20-outsider", "namespace": "default"},
  "spec": {"containers": [{"name": "c", "image": sys.argv[1], "command": ["sleep", "infinity"]}]}}))
EOF
kc wait pod/t20-outsider --for=condition=Ready --timeout=5m >/dev/null
kc exec t20-outsider -- pg_isready -h themistra-pg-rw.postgres.svc -p 5432 -t 10 >/dev/null 2>&1 \
  && fail "a pod in default reached Postgres"
kc -n auth exec t20-probe -- pg_isready -h themistra-pg-rw.postgres.svc -p 5432 -t 10 >/dev/null 2>&1 \
  || fail "the probe in auth cannot reach Postgres either: the refusal above proves nothing"
echo "ok: a pod in default cannot reach Postgres; one in auth can"

log "R8: WAL reaches the stand-in; R9: an on-demand base backup completes"
psql_primary "create table if not exists t20 (x int); insert into t20 values (1); select pg_switch_wal()" >/dev/null
n=0; for _ in $(seq 1 60); do
  n=$(kc -n t20-s3 exec deploy/s3 -- awslocal s3 ls "s3://themistra-rehearsal-backups-$ACCOUNT/postgres/" --recursive 2>/dev/null | grep -c "/wals/" || true)
  [ "$n" -gt 0 ] && break; sleep 3; done
[ "$n" -gt 0 ] || fail "no WAL in the stand-in bucket"
echo "ok: $n WAL object(s) archived"
kc apply -f - >/dev/null <<EOF
apiVersion: postgresql.cnpg.io/v1
kind: Backup
metadata: {name: t20-now, namespace: postgres}
spec:
  method: plugin
  pluginConfiguration: {name: barman-cloud.cloudnative-pg.io}
  cluster: {name: themistra-pg}
EOF
phase=; for _ in $(seq 1 100); do
  phase=$(kc -n postgres get backup t20-now -o jsonpath='{.status.phase}')
  [ "$phase" = completed ] || [ "$phase" = failed ] && break; sleep 3; done
if [ "$phase" != completed ]; then
  kc -n postgres get backup t20-now -o yaml | sed -n '/^status:/,$p'
  pod=$(kc -n postgres get backup t20-now -o jsonpath='{.status.instanceID.podName}')
  [ -n "$pod" ] && kc -n postgres logs "$pod" --all-containers --prefix --tail=40
  fail "the base backup ended '$phase': $(kc -n postgres get backup t20-now -o jsonpath='{.status.error}')"
fi
echo "ok: a base backup completed"

log "PASS"
