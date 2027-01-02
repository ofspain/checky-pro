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
# T21 D09, Kafka, on the same three workers:
#   - three dual-role KRaft nodes, one per zone;
#   - crypto produces to chain.tx.seen and payment reads it as payment-service, each from its own namespace with
#     the Secrets ESO delivered (TLS + SCRAM-SHA-512); refused: no SASL, another service's topic, another group,
#     and any pod outside the four service namespaces;
#   - one node deleted during an acks=all stream: every acknowledged record is read back (R5);
#   - each node's peak memory under load (D10), printed as "measure:" lines.
# T22 D11, the workloads (stage apps; on its own, since T20's checks expect auth_app refused before any grant):
#   - auth and payment, built here from their Dockerfiles and pulled by digest from a registry, as images.yml
#     pushes them; their migration Jobs complete before each service's pods exist (R29), with the SQL unchanged by
#     Flux; auth_app can use auth's tables and nothing more;
#   - each service is Ready with its copies on separate nodes; auth serves its JWKS to the gateway namespace and
#     refuses default;
#   - a migration that fails holds back its service: the layer is not Ready and the running version stays.
#   Postgres runs one instance; Kafka is out of the stage (its Secrets are stand-ins; readiness does not need it).
# T23 D12, observability (stage observability; it brings stage apps, whose services and Postgres it scrapes):
#   - its layers are Ready, the routing layer as render.py writes it once Q7 is given;
#   - a pod's log line reaches the logs store; a line in the API server's audit log reaches the audit store and
#     not the logs store;
#   - vmalert evaluates every rule without an error, and a firing rule reaches a webhook receiver through
#     Alertmanager, with the URL ESO delivered;
#   - the metrics the rules and dashboards read are scraped; Grafana has its datasource and five dashboards;
#   - each component's peak working set, printed as "measure:" lines.
# T19 D11, the edge (stage edge, on its own): NGF and the Gateway from Flux; echo stand-ins for the backends
# behind T22's real CNPs; a client with cloudflared's identity behind cloudflared's real CNP:
#   - routes and 404s per design 4c, on both hosts; limits per copy, keyed on the rewritten client (twin, app
#     host, every method, no XFF, a spoofed prefix); X-Real-IP; body limits; streaming (tools/kind-edge-check.py);
#   - a pod outside cloudflared is refused at the network; `nginx -t` on each copy, no [emerg];
#   - the data plane runs under restricted Pod Security; cloudflared's layer is admitted (server dry-run; it
#     cannot reach Cloudflare from here: [L]); memory.
# Stand-ins, in the staged copy only: ESO's fake provider for SSM, LocalStack for S3 (static keys, its endpoint),
# kind's `standard` class for gp3. Needs docker, kind, helm and kubectl.
#
#   tools/kind-base-layer.sh                       # from infra/platform; leaves nothing behind
#   KIND_STAGES=kafka tools/kind-base-layer.sh     # the base and one data stage (postgres, kafka; default both)
#   KIND_STAGES=apps tools/kind-base-layer.sh      # the base, Postgres at one instance, auth and payment (T22)
#   KIND_STAGES=observability tools/kind-base-layer.sh   # stage apps, and T23's layers over it
#   KIND_STAGES=edge tools/kind-base-layer.sh       # T19's gateway and routes over stand-in backends
set -euo pipefail

cd "$(dirname "$0")/.."
PY=${PYTHON:-python3}
# The CI pins, without their comments (eval: macOS's bash 3.2 cannot source a process substitution).
set -a
eval "$(grep -v '^#' tools/ci-versions.env)"
set +a
get() { "$PY" tools/render.py --get rehearsal "$1"; }
STAGES=${KIND_STAGES:-postgres kafka}
has() { case " $STAGES " in *" $1 "*) return 0 ;; esac; return 1; }
if has observability && ! has apps; then STAGES="$STAGES apps"; fi  # T23: it scrapes the services and Postgres

NAME=t17-base
REG=t17-registry
IMDS=t17-imds
W=$(mktemp -d)
PF_PIDS=
cleanup() {
  for p in $PF_PIDS; do kill "$p" 2>/dev/null || true; done
  kind delete cluster --name "$NAME" >/dev/null 2>&1 || true
  docker rm -f "$REG" "$IMDS" >/dev/null 2>&1 || true
  rm -rf "$W"
}
trap cleanup EXIT
log() { printf '\n== %s\n' "$*"; }
# In GitHub Actions a failure is also an ::error:: annotation. Annotations are readable without signing in,
# job logs are not, so this is how a failed CI run says why to someone without the owner's token.
ci_error() { if [ "${GITHUB_ACTIONS:-}" = true ]; then printf '::error title=kind %s::%s\n' "$STAGES" "$*"; fi; }
fail() { printf 'FAIL: %s\n' "$*" >&2; ci_error "FAIL: $*"; exit 1; }
set -E  # the ERR trap also fires inside functions
trap 'ci_error "exit $? at line $LINENO: ${BASH_COMMAND//$'"'"'\n'"'"'/ }"' ERR
kc() { kubectl --context "kind-$NAME" "$@"; }
# A container that keeps restarting, even in a Running pod (CI run 13: Grafana 1/2 CrashLoopBackOff, no cause
# shown): its last exit (OOMKilled, or an exit code) and the end of the log it left before that.
crashing() {
  local ns=$1 pod c
  kc -n "$ns" get pods -o json | python3 -c '
import json, sys
for p in json.load(sys.stdin)["items"]:
    for c in p["status"].get("containerStatuses", []):
        if c.get("restartCount", 0) > 0:
            t = c.get("lastState", {}).get("terminated", {})
            print(p["metadata"]["name"], c["name"], t.get("reason", "?"), t.get("exitCode", "?"))' \
    | while read -r pod c reason code; do
        echo "-- $ns/$pod $c restarted: last exit $reason ($code)"
        kc -n "$ns" logs "$pod" -c "$c" --previous --tail=8 2>&1 | cut -c1-240
      done
}
unhealthy() {  # last, so CI's annotation (the log's last lines) carries why (CI run 9: pod-identity-webhook stalled)
  echo "-- pods not Running/Completed, and the latest warnings:"
  kc get pods -A --no-headers 2>&1 | awk '$4 != "Running" && $4 != "Completed" {print $1, $2, $3, $4}' | head -6
  # Not Flux's own HealthCheckFailed repeats (CI run 10 showed only those): the distinct causes, e.g. a pull error.
  kc get events -A --field-selector type=Warning -o jsonpath='{range .items[*]}{.reason}: {.message}{"\n"}{end}' 2>&1 \
    | grep -v -E '^(HealthCheckFailed|BackOff):' | sort -u | tail -6 | cut -c1-260
}
peak() {  # (shared: kafka, observability, edge) peak <namespace> <pod> <container>: the container's peak memory in MiB (cgroup v2), and the file read
  kc -n "$1" exec "$2" -c "$3" -- sh -c 'f=/sys/fs/cgroup/memory.peak; [ -r $f ] || f=/sys/fs/cgroup/memory.current
    echo "$(cat $f) ${f##*/}"' | awk '{printf "%d (%s)", $1 / 1048576, $2}'  # T21-TR02: say if it is only current
}
# As the host user: $W is mktemp's 0700 directory, which the image's own user cannot read on Linux (CI run 4;
# Docker Desktop on macOS does not check). HOME=/tmp, since that user has no home in the image.
flux() { docker run --rm --network kind --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$W:/w" -e KUBECONFIG=/w/kubeconfig "$FLUX_CLI_IMAGE" "$@"; }

[ "${FLUX_CLI_IMAGE%%@*}" = "ghcr.io/fluxcd/flux-cli:$(get versions.flux)" ] \
  || fail "FLUX_CLI_IMAGE (tools/ci-versions.env) is not versions.flux $(get versions.flux)"

log "cluster (kind $(get versions.kind_node.image)), no default CNI"
ZONES=$(get aws.availability_zones)
"$PY" - "$ZONES" > "$W/kind.yaml" <<'EOF'
import json, sys
nodes = [{"role": "control-plane"}] + [{"role": "worker", "labels": {"topology.kubernetes.io/zone": z}}
                                       for z in json.loads(sys.argv[1])]
print(json.dumps({"kind": "Cluster", "apiVersion": "kind.x-k8s.io/v1alpha4",
                  "networking": {"disableDefaultCNI": True}, "nodes": nodes,
                  # T22: nodes pull the services from the test registry (http), by digest
                  "containerdConfigPatches": ['[plugins."io.containerd.grpc.v1.cri".registry]\n'
                                              '  config_path = "/etc/containerd/certs.d"']}))
EOF
kind create cluster --name "$NAME" --config "$W/kind.yaml" \
  --image "$(get versions.kind_node.image)@$(get versions.kind_node.digest)" --wait 0s
kind get kubeconfig --internal --name "$NAME" > "$W/kubeconfig"
for n in $(kind get nodes --name "$NAME"); do
  docker exec "$n" mkdir -p "/etc/containerd/certs.d/$REG:5000"
  printf '[host."http://%s:5000"]\n  capabilities = ["pull", "resolve"]\n' "$REG" \
    | docker exec -i "$n" sh -c "cat > /etc/containerd/certs.d/$REG:5000/hosts.toml"
  # ECR Public through the test registry first (see ecr_mirror below), then ECR itself.
  docker exec "$n" mkdir -p /etc/containerd/certs.d/public.ecr.aws
  printf 'server = "https://public.ecr.aws"\n[host."http://%s:5000"]\n  capabilities = ["pull", "resolve"]\n' "$REG" \
    | docker exec -i "$n" sh -c "cat > /etc/containerd/certs.d/public.ecr.aws/hosts.toml"
  # T23: the audit log task 14's policy writes; it exists before Vector starts, as on a real node.
  if has observability; then docker exec "$n" sh -c 'mkdir -p /var/log/kubernetes/audit && touch /var/log/kubernetes/audit/audit.log'; fi
done

log "Cilium $(get versions.base_charts.cilium) (NetworkPolicy enforcement)"
export HELM_CONFIG_HOME="$W/helm" HELM_CACHE_HOME="$W/helm/cache" HELM_DATA_HOME="$W/helm/data"
helm repo add cilium https://helm.cilium.io >/dev/null
helm --kube-context "kind-$NAME" install cilium cilium/cilium --version "$(get versions.base_charts.cilium)" \
  -n kube-system --set ipam.mode=kubernetes --set operator.replicas=1 --wait --timeout 10m >/dev/null
kc wait node --all --for=condition=Ready --timeout=5m

log "Flux $(get versions.flux), and the tree as an OCI artifact"
flux install --version "$(get versions.flux)" >/dev/null
if has apps; then
  docker run -d --name "$REG" --network kind -p 127.0.0.1:15005:5000 "$REGISTRY_IMAGE" >/dev/null
  log "T22: auth and payment from their Dockerfiles, pushed and pinned by digest"
  for s in auth payment; do
    docker build -q -f "../../services/$s/Dockerfile" -t "127.0.0.1:15005/themistra/$s:t22" ../.. >/dev/null
    docker push -q "127.0.0.1:15005/themistra/$s:t22" >/dev/null
    d=$(docker inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "127.0.0.1:15005/themistra/$s:t22" \
      | grep '^127.0.0.1:15005/' | head -1)
    [ -n "$d" ] || fail "no digest for $s"
    case $s in auth) DIGEST_auth=${d#*@} ;; payment) DIGEST_payment=${d#*@} ;; esac
    echo "ok: $s ${d#*@}"
  done
  openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$W/jwt.pem" 2>/dev/null
else
  docker run -d --name "$REG" --network kind "$REGISTRY_IMAGE" >/dev/null
fi

# CI runs 10-11: ECR Public refused the pod-identity webhook ("toomanyrequests: Data limit exceeded"), a limit
# per source IP that GitHub's shared runners reach. The nodes try the test registry first (hosts.toml above), so
# the webhook is copied there, by digest, from IMAGE_CACHE (restored by CI's cache step) or else from ECR once.
# A copy that fails leaves ECR as the nodes' only source, as before.
ecr_mirror() {
  local repo=$1 tag=$2 digest=$3 dir=${IMAGE_CACHE:-$W/image-cache}/${1##*/}-${3#sha256:}
  mkdir -p "${IMAGE_CACHE:-$W/image-cache}"
  if [ ! -f "$dir/index.json" ]; then
    docker run --rm --user "$(id -u):$(id -g)" -v "$(dirname "$dir"):/c" "$CRANE_IMAGE" \
      pull --format=oci "$repo@$digest" "/c/${dir##*/}" >/dev/null 2>&1 || { rm -rf "$dir"; echo "note: $repo not copied"; return 0; }
  fi
  # The same user as the pull: its files are private to it on Linux (CI run 12; Docker Desktop ignores modes).
  docker run --rm --user "$(id -u):$(id -g)" --network kind -v "$dir:/l:ro" "$CRANE_IMAGE" push --insecure /l "$REG:5000/${repo#public.ecr.aws/}:$tag" >/dev/null
  got=$(docker run --rm --network kind "$CRANE_IMAGE" digest --insecure "$REG:5000/${repo#public.ecr.aws/}:$tag")
  [ "$got" = "$digest" ] || fail "the mirrored $repo is $got, not $digest"
  echo "ok: $repo:$tag mirrored by digest"
}
ecr_mirror "$(get versions.base_images.pod_identity_webhook.repository)" \
  "$(get versions.base_images.pod_identity_webhook.tag)" "$(get versions.base_images.pod_identity_webhook.digest)"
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
"$PY" - "$G/layers/layers.yaml" "$STAGES" "$W" <<'EOF'
import sys, yaml
p, stages = sys.argv[1], sys.argv[2].split()
drop = {"infra-storage", "infra-cni"}  # T14: kind installs its own Cilium above
if "postgres" not in stages and "apps" not in stages:
    drop |= {"data-postgres"}  # its operator stays: it holds the PriorityClass Kafka's operator uses (T21 D03)
if "kafka" not in stages:
    drop |= {"data-kafka-operator", "data-kafka"}
docs = [d for d in yaml.safe_load_all(open(p)) if d]
keep = {"apps-auth-migrate", "apps-auth", "apps-payment-migrate", "apps-payment"} if "apps" in stages else set()
drop |= {d["metadata"]["name"] for d in docs if d["metadata"]["name"].startswith("apps-")} - keep  # T22 D11
if "observability" not in stages:
    drop |= {d["metadata"]["name"] for d in docs if d["metadata"]["name"].startswith("observability")}
drop |= {"edge-cloudflared"}  # T19: it cannot reach Cloudflare from kind; its layer gets a server dry-run
if "edge" not in stages:
    drop |= {d["metadata"]["name"] for d in docs if d["metadata"]["name"].startswith("edge-")}
docs = [d for d in docs if d["metadata"]["name"] not in drop]
if "observability" in stages:  # T23 D09: render's routing target, given Q7 values (the stand-in receiver's)
    import os
    sys.path.insert(0, "tools")
    import render
    load = render.load
    def given(env):
        cfg = load(env)
        cfg["owner"]["alert_webhook_ssm_parameter"] = "/themistra/rehearsal/alerts/webhook"
        cfg["owner"]["alert_webhook_host"] = "hook.t23-hook.invalid"
        return cfg
    render.load = given
    routing = list(yaml.safe_load_all(render.render("rehearsal")["gitops/clusters/rehearsal/generated/routing-values.yaml"]))
    docs += [d for d in routing if d["kind"] == "Kustomization"]
    with open(os.path.join(sys.argv[3], "routing-values.yaml"), "w") as f:
        yaml.safe_dump([d for d in routing if d["kind"] == "ConfigMap"][0], f)
for d in docs:
    d["spec"]["sourceRef"]["kind"] = "OCIRepository"
    d["spec"]["dependsOn"] = [x for x in d["spec"].get("dependsOn", []) if x["name"] not in drop]
open(p, "w").write(yaml.safe_dump_all(docs, sort_keys=False))
EOF
"$PY" - "$G" "$STAGES" "$W/jwt.pem" <<'EOF'
import os, sys, yaml
g, stages, jwt = sys.argv[1], sys.argv[2].split(), sys.argv[3]
def rewrite(rel, change):
    p = os.path.join(g, rel)
    docs = [d for d in yaml.safe_load_all(open(p)) if d]
    for d in docs:
        change(d)
    open(p, "w").write(yaml.safe_dump_all(docs, sort_keys=False))
roles = [r["name"] for r in yaml.safe_load(open(os.path.join(g, "postgres/cluster.yaml")))["spec"]["managed"]["roles"]]
users = [d["metadata"]["name"] for d in yaml.safe_load_all(open(os.path.join(g, "kafka/users.yaml"))) if d]
def store(d):  # SSM -> ESO's fake provider, one value per Postgres role and Kafka user
    d["spec"]["provider"] = {"fake": {"data": [{"key": f"/themistra/rehearsal/postgres/{r}", "value": f"t20-{r}-pw"}
                                               for r in roles]
                                      + [{"key": f"/themistra/rehearsal/kafka/{u}", "value": f"t21-{u}-pw"}
                                         for u in users]
                                      + auth + obs}}
auth = []
if "apps" in stages:  # T22 D08: what platform-passwords.py writes under auth/
    auth = [{"key": "/themistra/rehearsal/auth/jwt-kid", "value": "k-t22"},
            {"key": "/themistra/rehearsal/auth/jwt-private-key", "value": open(jwt).read()}]
    auth += [{"key": f"/themistra/rehearsal/auth/client/{c}", "value": f"t22-{c}-secret"}
             for c in ("crypto", "payment", "notification")]
obs = []
if "observability" in stages:  # T23: platform-passwords.py's grafana/admin; the owner's Q7 webhook URL
    obs = [{"key": "/themistra/rehearsal/grafana/admin", "value": "t23-grafana-pw"},
           {"key": "/themistra/rehearsal/alerts/webhook", "value": "http://hook.t23-hook.svc:8080/"}]
rewrite("secret-store/cluster-secret-store.yaml", store)
if "observability" in stages:
    def standard(d):  # kind's class for gp3
        for v in d.get("spec", {}).get("values", {}).values():
            if isinstance(v, dict) and isinstance(v.get("persistentVolume"), dict) and "storageClassName" in v["persistentVolume"]:
                v["persistentVolume"]["storageClassName"] = "standard"
    rewrite("observability/releases.yaml", standard)
    def watchdog(d):  # a rule that always fires, for the path to the receiver
        rules = yaml.safe_load(d["data"]["alert-rules.yaml"])
        rules["groups"].append({"name": "t23", "rules": [{"alert": "T23Watchdog", "expr": "vector(1)",
                                "labels": {"severity": "page"}, "annotations": {"summary": "kind stage"}}]})
        d["data"]["alert-rules.yaml"] = yaml.safe_dump(rules, sort_keys=False)
    rewrite("observability-rules/rules.yaml", watchdog)
    def kubelet_tls(d):  # kind's kubelets serve self-signed certificates; production's are signed (task 14)
        cfg = yaml.safe_load(d["data"]["scrape.yml"])
        for j in cfg["scrape_configs"]:
            if j["job_name"] in ("kubelet", "cadvisor"):
                j["tls_config"] = {"insecure_skip_verify": True}
        d["data"]["scrape.yml"] = yaml.safe_dump(cfg, sort_keys=False)
    rewrite("observability/scrape.yaml", kubelet_tls)
    def receiver(d):  # the stand-in receiver is in the cluster (http, 8080), not an internet host
        if d["kind"] == "CiliumNetworkPolicy":
            d["spec"]["egress"] = [e for e in d["spec"]["egress"] if "toFQDNs" not in e] + [
                {"toEndpoints": [{"matchLabels": {"k8s:io.kubernetes.pod.namespace": "t23-hook"}}],
                 "toPorts": [{"ports": [{"port": "8080", "protocol": "TCP"}]}]}]
    rewrite("observability-routing/routing.yaml", receiver)
def cluster(d):
    if d["kind"] == "Cluster":
        d["spec"]["storage"]["storageClass"] = "standard"
        if "postgres" not in stages:
            d["spec"]["instances"] = 1  # T22 D11: memory for the services; T20's stage checks three
            # S2: quorum-synchronous needs a standby; CNPG's webhook refuses `number: 1` on one instance (T22 run 1)
            d["spec"]["postgresql"].pop("synchronous", None)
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
def nodepool(d):
    if d["kind"] == "KafkaNodePool":
        d["spec"]["storage"]["class"] = "standard"
rewrite("kafka/cluster.yaml", nodepool)
EOF
flux push artifact "oci://$REG:5000/gitops:t17" --path=/w/stage --insecure-registry \
  --source=local --revision="t17@sha1:$(git rev-parse HEAD)" >/dev/null

log "the source, platform-values and dummy platform-outputs"
kc apply -f gitops/clusters/rehearsal/generated/platform-values.yaml >/dev/null
ACCOUNT=123456789012
if has observability; then
  kc apply -f "$W/routing-values.yaml" >/dev/null
  log "T23: the stand-in webhook receiver (Vector: http in, console out)"
  kc create namespace t23-hook >/dev/null
  kc -n t23-hook create configmap hook --from-literal=vector.yaml='sources: {in: {type: http_server, address: "0.0.0.0:8080", decoding: {codec: json}}}
sinks: {out: {type: console, inputs: [in], encoding: {codec: json}}}' >/dev/null
  kc -n t23-hook apply -f - >/dev/null <<EOF
apiVersion: v1
kind: Pod
metadata: {name: hook, labels: {app: hook}}
spec:
  containers:
    - name: vector
      image: $(get versions.observability_images.vector.registry)/$(get versions.observability_images.vector.repository):$(get versions.observability_images.vector.tag)@$(get versions.observability_images.vector.digest)
      args: [--config, /etc/hook/vector.yaml]
      ports: [{containerPort: 8080}]
      volumeMounts: [{name: hook, mountPath: /etc/hook}]
  volumes: [{name: hook, configMap: {name: hook}}]
---
apiVersion: v1
kind: Service
metadata: {name: hook}
spec: {selector: {app: hook}, ports: [{port: 8080}]}
EOF
fi
kc -n flux-system create configmap platform-outputs --from-literal=aws_account_id=$ACCOUNT \
  --from-literal=backups_bucket="themistra-rehearsal-backups-$ACCOUNT" \
  --from-literal=platform_key_arn="arn:aws:kms:$(get aws.region):$ACCOUNT:key/00000000-0000-4000-8000-000000000000" \
  --from-literal=attestation_key_arn="arn:aws:kms:$(get aws.region):$ACCOUNT:key/00000000-0000-4000-8000-000000000001" \
  --from-literal=mfa_kek_arn="arn:aws:kms:$(get aws.region):$ACCOUNT:key/00000000-0000-4000-8000-000000000002" \
  --from-literal=receipts_bucket="themistra-rehearsal-receipts-$ACCOUNT" \
  --from-literal=observations_bucket="themistra-rehearsal-observations-$ACCOUNT" \
  --from-literal=ecr_registry="$REG:5000" >/dev/null
if has edge && ! has apps; then  # T19: Q6's hostnames, which edge-routes substitutes; web, which it grants into
  kc -n flux-system create configmap apps-values --from-literal=owner_app_hostname=app.t19.invalid \
    --from-literal=owner_verification_hostname=verify.t19.invalid >/dev/null
  kc apply -f - >/dev/null <<'EOF'
apiVersion: v1
kind: Namespace
metadata:
  name: web
  labels: {pod-security.kubernetes.io/enforce: restricted, pod-security.kubernetes.io/audit: restricted, pod-security.kubernetes.io/warn: restricted}
EOF
fi
if has apps; then  # T22 D02: what render's apps target emits once Q6 and the digests are given
  kc -n flux-system create configmap apps-values --from-literal=owner_app_hostname=app.t22.invalid \
    --from-literal=owner_verification_hostname=verify.t22.invalid --from-literal=owner_email_domain=t22.invalid \
    --from-literal=images_auth="$DIGEST_auth" --from-literal=images_payment="$DIGEST_payment" >/dev/null
fi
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
if has postgres || has apps; then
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
fi

kc apply -f "$G/layers/layers.yaml" >/dev/null

log "every layer Ready (base, identity, secrets, secret-store)"
for k in infra-base infra-identity infra-secrets infra-secret-store; do
  kc -n flux-system wait "kustomization/$k" --for=condition=Ready --timeout=20m >/dev/null \
    || { kc -n flux-system get kustomizations,helmreleases -A; unhealthy; fail "$k is not Ready"; }
  echo "ok: $k Ready"
done
if has apps && ! has kafka; then  # T22 D11: data-kafka's Secrets, stand-ins (readiness does not need Kafka)
  openssl req -x509 -newkey rsa:2048 -nodes -keyout "$W/ca.key" -out "$W/ca.crt" -subj /CN=t22-stand-in -days 1 2>/dev/null
  for s in auth payment; do
    kc -n "$s" create secret generic "kafka-$s" --from-literal=sasl.jaas.config="org.apache.kafka.common.security.scram.ScramLoginModule required username=\"$s\" password=\"t22\";" >/dev/null
    kc -n "$s" create secret generic kafka-ca --from-file=ca.crt="$W/ca.crt" >/dev/null
  done
  # The bootstrap name must resolve, or the Kafka client refuses to start ("No resolvable bootstrap urls"; CI run 10:
  # payment crash-looped). A Service with no endpoints resolves and never answers, so the client only retries.
  kc apply -f - >/dev/null <<'EOF'
apiVersion: v1
kind: Namespace
metadata:
  name: kafka
  labels: {pod-security.kubernetes.io/enforce: restricted}
---
apiVersion: v1
kind: Service
metadata: {name: themistra-kafka-bootstrap, namespace: kafka}
spec:
  ports: [{name: tls, port: 9093, targetPort: 9093}]
EOF
fi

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
ns = {"cert-manager", "external-secrets", "pod-identity", "cnpg-system", "postgres",  # Kimi T20-IR04
      "strimzi-system", "kafka"}  # T21
for p in json.load(sys.stdin)["items"]:
    m = p["metadata"]
    if m["namespace"] in ns or m["name"].startswith("metrics-server"):
        for c in p["spec"].get("initContainers", []) + p["spec"]["containers"]:
            if "@sha256:" not in c["image"]:
                print(m["namespace"], m["name"], c["image"])')
[ -z "$bad" ] || fail "images without a digest: $bad"
echo "ok: every operator image has a digest"

if has postgres; then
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
fi

if has kafka; then
log "T21: the Kafka layers Ready"
for k in data-kafka-operator data-kafka; do
  kc -n flux-system wait "kustomization/$k" --for=condition=Ready --timeout=25m >/dev/null \
    || { kc -n flux-system get kustomizations,helmreleases -A; kc -n kafka get kafka,kafkanodepools,kafkatopics,kafkausers,pods,externalsecrets; fail "$k is not Ready"; }
  echo "ok: $k Ready"
done
kc -n kafka wait kafka/themistra --for=condition=Ready --timeout=15m >/dev/null || {
  # Run 3: Flux saw it Ready, then it stayed not Ready for 15 min, and the run said nothing more.
  kc -n kafka get kafka themistra -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
  kc -n kafka get pods -o wide; kc -n kafka get events --sort-by=.lastTimestamp | tail -20
  kc -n strimzi-system logs deploy/strimzi-cluster-operator --tail=60 | grep -iE "warn|error|exception" | tail -25
  fail "Kafka themistra is not Ready"; }

log "L7: three dual-role KRaft nodes on three zones"
NODES=$(kc -n kafka get pods -l strimzi.io/cluster=themistra,strimzi.io/pool-name=dual -o jsonpath='{.items[*].metadata.name}')
zones=$(for n in $NODES; do kc get node "$(kc -n kafka get pod "$n" -o jsonpath='{.spec.nodeName}')" \
  -o jsonpath='{.metadata.labels.topology\.kubernetes\.io/zone}{"\n"}'; done | sort -u | wc -l)
[ "$zones" -eq 3 ] || fail "the Kafka nodes are on $zones zones"
echo "ok: three nodes, three zones"

log "R20: each service with its own credentials (ESO), from its own namespace, over TLS + SCRAM-SHA-512"
KIMG="$(get versions.kafka_image)@$(get versions.kafka_image_digest)"
BOOT=themistra-kafka-bootstrap.kafka.svc:9093
client() {  # client <service>: a pod in the service's namespace with its Kafka Secrets, wired as D08 tells task 22
  kc -n "$1" wait "externalsecret/kafka-$1" externalsecret/kafka-ca --for=condition=Ready --timeout=10m >/dev/null \
    || { kc -n "$1" get externalsecrets; kc get clustersecretstores; fail "ESO did not deliver $1's Kafka Secrets"; }
  # A service's egress to Kafka is task 22's; this one allows only the client.
  kc apply -f - >/dev/null <<EOF
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: {name: t21-client, namespace: $1}
spec:
  endpointSelector: {matchLabels: {t21: client}}
  egress:
    - toEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: kafka}}]
      toPorts: [{ports: [{port: "9093", protocol: TCP}]}]
    - toEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: kube-system, k8s-app: kube-dns}}]
      toPorts: [{ports: [{port: "53", protocol: ANY}]}]
EOF
  "$PY" - "$1" "$KIMG" <<'EOF' | kc apply -f - >/dev/null
import json, sys
svc, image = sys.argv[1:]
print(json.dumps({"apiVersion": "v1", "kind": "Pod",
  "metadata": {"name": "t21-client", "namespace": svc, "labels": {"t21": "client"}},
  "spec": {"securityContext": {"runAsNonRoot": True, "runAsUser": 1001, "seccompProfile": {"type": "RuntimeDefault"}},
    "containers": [{"name": "c", "image": image, "command": ["sleep", "infinity"],
      "env": [{"name": "KAFKA_HEAP_OPTS", "value": "-Xmx256m"},
              {"name": "JAAS", "valueFrom": {"secretKeyRef": {"name": f"kafka-{svc}", "key": "sasl.jaas.config"}}}],
      "volumeMounts": [{"name": "ca", "mountPath": "/ca", "readOnly": True}],
      "resources": {"requests": {"memory": "512Mi"}, "limits": {"memory": "512Mi"}},
      "securityContext": {"allowPrivilegeEscalation": False, "capabilities": {"drop": ["ALL"]}}}],
    "volumes": [{"name": "ca", "secret": {"secretName": "kafka-ca"}}]}}))
EOF
  kc -n "$1" wait pod/t21-client --for=condition=Ready --timeout=5m >/dev/null || fail "$1's client did not start"
  # D08's settings as a client file; and the same without SASL, for the refusal.
  kc -n "$1" exec t21-client -- sh -c 'printf "%s\n" security.protocol=SASL_SSL sasl.mechanism=SCRAM-SHA-512 \
    "sasl.jaas.config=$JAAS" ssl.truststore.type=PEM ssl.truststore.location=/ca/ca.crt > /tmp/c.properties
    printf "%s\n" security.protocol=SSL ssl.truststore.type=PEM ssl.truststore.location=/ca/ca.crt \
      default.api.timeout.ms=20000 request.timeout.ms=10000 > /tmp/nosasl.properties'
}
kx() { local svc=$1; shift; kc -n "$svc" exec t21-client -- "$@"; }
K=/opt/kafka/bin
for s in crypto payment notification; do client "$s"; done
kx crypto sh -c "echo t21-seen | $K/kafka-console-producer.sh --bootstrap-server $BOOT --command-config /tmp/c.properties \
  --producer-property acks=all --producer-property enable.idempotence=true --topic chain.tx.seen" > "$W/p.out" 2>&1 || true
out=$(kx payment timeout 90 $K/kafka-console-consumer.sh --bootstrap-server $BOOT --command-config /tmp/c.properties \
  --group payment-service --topic chain.tx.seen --from-beginning --max-messages 1 --timeout-ms 60000 2>&1 || true)
grep -qx t21-seen <<<"$out" || fail "payment did not read crypto's record as payment-service: $out $(tail -5 "$W/p.out")"
echo "ok: crypto -> chain.tx.seen -> payment (group payment-service), idempotent acks=all, TLS + SCRAM"

out=$(kx payment sh -c "echo x | timeout 60 $K/kafka-console-producer.sh --bootstrap-server $BOOT --command-config /tmp/c.properties \
  --topic chain.tx.seen" 2>&1 || true)
grep -q TopicAuthorizationException <<<"$out" || fail "payment wrote to crypto's topic chain.tx.seen: $out"
echo "ok: payment may not write chain.tx.seen"
out=$(kx payment timeout 90 $K/kafka-console-consumer.sh --bootstrap-server $BOOT --command-config /tmp/c.properties \
  --group t21-other --topic chain.tx.seen --from-beginning --max-messages 1 --timeout-ms 30000 2>&1 || true)
grep -q GroupAuthorizationException <<<"$out" || fail "payment read as a group it does not own: $out"
echo "ok: payment may not read as another group"
# Listing topics needs metadata, which a SASL listener serves only after authentication. (ApiVersions is answered
# before it, by design, so kafka-broker-api-versions proves nothing here: T21 run 1.)
out=$(kx payment timeout 60 $K/kafka-topics.sh --bootstrap-server $BOOT --command-config /tmp/c.properties --list 2>&1 || true)
grep -qx chain.tx.seen <<<"$out" || fail "the SCRAM control cannot list chain.tx.seen: $out"
# The client's own timeouts (20 s) end it inside the 45 s wrapper, so it prints its TimeoutException: CI run 5 killed
# it at 45 s with the 60 s default, leaving only "exit code 124".
out=$(kx payment timeout 45 $K/kafka-topics.sh --bootstrap-server $BOOT --command-config /tmp/nosasl.properties --list 2>&1 || true)
grep -qx chain.tx.seen <<<"$out" && fail "TLS without SCRAM listed the topics: $out"
# T21-TR01: and it got past TLS (no handshake or trust failure), then was dropped for not authenticating.
grep -qi 'SSLHandshake\|SSL handshake failed\|PKIX' <<<"$out" && fail "the no-SCRAM client failed at TLS, so nothing was refused: $out"
grep -qi 'disconnected\|TimeoutException\|timed out' <<<"$out" || fail "the no-SCRAM client failed for another reason: $out"
echo "ok: TLS without SCRAM gets no metadata (the same call with SCRAM lists chain.tx.seen)"
kc run t21-outsider --image="$AGNHOST_IMAGE" --restart=Never -- pause >/dev/null
kc wait pod/t21-outsider --for=condition=Ready --timeout=5m >/dev/null
kc exec t21-outsider -- /agnhost connect "$BOOT" --timeout=5s >/dev/null 2>&1 && fail "a pod in default reached Kafka"
echo "ok: a pod in default cannot reach 9093 (the services above can)"

log "R5: one node deleted during an acks=all stream; every acknowledged record is read back"
VICTIM=${NODES%% *}
kx payment sh -c "$K/kafka-verifiable-producer.sh --bootstrap-server $BOOT --command-config /tmp/c.properties \
  --topic payments.invoice.created --max-messages 3000 --throughput 100 --acks -1 > /tmp/acks.json 2> /tmp/vp.err" &
VP=$!
sleep 10
kc -n kafka delete pod "$VICTIM" --wait=false >/dev/null
wait "$VP" || true
kx payment cat /tmp/acks.json | "$PY" -c '
import json, sys
acked = {json.loads(l)["value"] for l in sys.stdin if "producer_send_success" in l}
open(sys.argv[1], "w").write("\n".join(sorted(acked)))' "$W/acked"
n=$(grep -c . "$W/acked" || true)
[ "$n" -ge 1 ] || fail "nothing was acknowledged: $(kx payment tail -5 /tmp/vp.err)"
# Read until the topic is quiet (30 s), not to n: a record can be written while its acknowledgement is lost to
# the deletion, so the topic may hold more than n, and stopping at n skips some (CI run 6: "1 of 2994 lost").
kx notification timeout 240 $K/kafka-console-consumer.sh --bootstrap-server $BOOT --command-config /tmp/c.properties \
  --group notification-service --topic payments.invoice.created --from-beginning \
  --timeout-ms 30000 2>/dev/null | sort -u > "$W/read" || true
missing=$(comm -23 <(sort -u "$W/acked") "$W/read" | wc -l | tr -d ' ')
[ "$missing" -eq 0 ] || fail "$missing of $n acknowledged records were lost ($(grep -c . "$W/read") distinct records read)"
echo "ok: $n acknowledged records with $VICTIM deleted mid-stream; none lost (notification read them back)"
kc -n kafka wait pod -l strimzi.io/pool-name=dual --for=condition=Ready --timeout=10m >/dev/null || fail "$VICTIM did not return"
echo "ok: $VICTIM is back"

SECS=${T21_LOAD_SECONDS:-300}; RATE=2000
log "L17, D10: memory under load (1 KiB records, $RATE/s for ${SECS}s, acks=all, a consumer reading meanwhile)"
kx payment sh -c 'cp /tmp/c.properties /tmp/load.properties; echo acks=all >> /tmp/load.properties'
kx notification sh -c "$K/kafka-consumer-perf-test.sh --bootstrap-server $BOOT --command-config /tmp/c.properties \
  --group notification-service --topic payments.invoice.created --num-records $((SECS * RATE)) --timeout 60000 \
  > /tmp/cperf.out 2>&1" &
CP=$!
# memory.peak counts the page cache, which a broker writing this load fills up to the limit (CI run 21: 1280 of
# 1280 on all three, none OOM-killed). What the broker cannot give back is anon (heap and off-heap): sample it.
( while :; do for n in $NODES; do
    kc -n kafka exec "$n" -c kafka -- cat /sys/fs/cgroup/memory.stat 2>/dev/null | awk -v n="$n" '$1 == "anon" || $1 == "file" {print n, $1, $2}' || true
  done; sleep 5; done >> "$W/kstat" ) &
SP=$!
echo "measure: producer $(kx payment $K/kafka-producer-perf-test.sh --bootstrap-server $BOOT --command-config /tmp/load.properties \
  --topic payments.invoice.created --record-size 1024 --num-records $((SECS * RATE)) --throughput $RATE 2>&1 | tail -1 | cut -c1-160)"
wait "$CP" || true
kill "$SP" 2>/dev/null || true; wait "$SP" 2>/dev/null || true
echo "measure: consumer $(kx notification tail -1 /tmp/cperf.out | cut -c1-160)"
for n in $NODES; do
  echo "measure: kafka $n $(peak kafka "$n" kafka) MiB peak (limit $(get data.kafka.memory_mib))"
  echo "measure: kafka $n $(awk -v n="$n" '$1 == n {m[$2] = ($3 > m[$2] ? $3 : m[$2]); c++} END {printf "anon %d MiB, page cache %d MiB, the highest of %d samples each", m["anon"] / 1048576, m["file"] / 1048576, c / 2}' "$W/kstat"); limit hit $(kc -n kafka exec "$n" -c kafka -- cat /sys/fs/cgroup/memory.events | awk '$1 == "max" {print $2}') times"
done
EO=$(kc -n kafka get pods -l strimzi.io/name=themistra-entity-operator -o jsonpath='{.items[0].metadata.name}')
for c in topic-operator user-operator; do echo "measure: entity operator $c $(peak kafka "$EO" "$c") MiB peak"; done
KE=$(kc -n kafka get pods -l strimzi.io/name=themistra-kafka-exporter -o jsonpath='{.items[0].metadata.name}' 2>/dev/null || true)
[ -n "$KE" ] && echo "measure: kafka exporter $(peak kafka "$KE" "$(kc -n kafka get pod "$KE" -o jsonpath='{.spec.containers[0].name}')") MiB peak (limit $(get data.kafka.exporter_memory_mib))"
CO=$(kc -n strimzi-system get pods -l name=strimzi-cluster-operator -o jsonpath='{.items[0].metadata.name}')
echo "measure: cluster operator $(peak strimzi-system "$CO" strimzi-cluster-operator) MiB peak"
oom=$(kc -n kafka get pods -o jsonpath='{range .items[*]}{range .status.containerStatuses[*]}{.lastState.terminated.reason}{"\n"}{end}{end}' | grep -c OOMKilled || true)
[ "$oom" -eq 0 ] || fail "$oom Kafka container(s) were OOM-killed under load"
echo "ok: no Kafka container was OOM-killed"
fi

if has apps; then
# CI runs 6-7: the flyway Jobs could not resolve the database (UnknownHostException), short or full name. On a
# migration failure, resolve it from a pod with the Job's own image and labels (so its CNP applies), and from one
# without them, and show CoreDNS.
dns_probe() {
  local s=$1 img host=themistra-pg-rw.postgres.svc.cluster.local
  img=$(kc -n "$s" get jobs -l "app.kubernetes.io/name=$s-migrate" -o jsonpath='{.items[0].spec.template.spec.containers[0].image}')
  echo "-- dns from $s with the migrate labels ($img):"
  kc -n "$s" run t22-dns --image="$img" --restart=Never --labels="app.kubernetes.io/name=$s-migrate" \
    --overrides='{"spec":{"securityContext":{"runAsNonRoot":true,"runAsUser":2000,"seccompProfile":{"type":"RuntimeDefault"}},"containers":[{"name":"t22-dns","image":"'"$img"'","command":["sh","-c","grep -v ^# /etc/resolv.conf | tr \"\\n\" \" \"; echo; nslookup '"$host"' 2>&1 | tail -3"],"securityContext":{"allowPrivilegeEscalation":false,"capabilities":{"drop":["ALL"]}}}]}}' >/dev/null 2>&1
  kc -n "$s" wait pod/t22-dns --for=jsonpath='{.status.phase}'=Succeeded --timeout=90s >/dev/null 2>&1 || true
  kc -n "$s" logs t22-dns 2>&1 | tail -4 | cut -c1-200
  echo "-- the same from default (no policy):"
  kc -n default run t22-dns --image="$img" --restart=Never --command -- sh -c "nslookup $host 2>&1 | tail -2" >/dev/null 2>&1
  kc -n default wait pod/t22-dns --for=jsonpath='{.status.phase}'=Succeeded --timeout=90s >/dev/null 2>&1 || true
  kc -n default logs t22-dns 2>&1 | tail -2 | cut -c1-200
  echo "-- coredns: $(kc -n kube-system get pods -l k8s-app=kube-dns --no-headers 2>&1 | awk '{print $1, $2, $3}' | tr '\n' ';')"
}
log "T22 R29: each migration Job, then its service"
for k in apps-auth-migrate apps-auth apps-payment-migrate apps-payment; do
  kc -n flux-system wait "kustomization/$k" --for=condition=Ready --timeout=25m >/dev/null \
    || { kc -n flux-system get kustomizations -A; kc -n "${k#apps-}" get jobs,pods,events 2>/dev/null | tail -30; \
         kc -n postgres get cluster,pods
         # Last, so CI's annotation (the log's last lines) carries the migration's own error.
         s=${k#apps-}; s=${s%-migrate}
         if [ "$k" = "apps-$s-migrate" ]; then
           kc -n "$s" logs -l "app.kubernetes.io/name=$s-migrate" --all-containers --tail=3 --prefix 2>&1 | cut -c1-200
           dns_probe "$s"
         else  # the service itself (CI run 9: payment's migration passed, its Deployment did not become Ready)
           kc -n "$s" get pods -l "app.kubernetes.io/name=$s" -o wide --no-headers 2>&1 | cut -c1-160
           kc -n "$s" get pods -l "app.kubernetes.io/name=$s" -o jsonpath='{range .items[*]}{.metadata.name}: {range .status.containerStatuses[*]}{.state}{" last="}{.lastState.terminated.reason}{" "}{end}{"\n"}{end}' 2>&1 | cut -c1-240
           kc -n "$s" logs -l "app.kubernetes.io/name=$s" --tail=6 --prefix 2>&1 | cut -c1-220
         fi
         fail "$k is not Ready"; }
  echo "ok: $k Ready"
done
for s in auth payment; do
  done_at=$(kc -n "$s" get jobs -l "app.kubernetes.io/name=$s-migrate" -o jsonpath='{.items[0].status.completionTime}')
  first_rs=$(kc -n "$s" get rs -l "app.kubernetes.io/name=$s" -o jsonpath='{range .items[*]}{.metadata.creationTimestamp}{"\n"}{end}' | sort | head -1)
  [ -n "$done_at" ] && [ -n "$first_rs" ] || fail "$s: no completed Job ($done_at) or no ReplicaSet ($first_rs)"
  [ "$(printf '%s\n%s\n' "$done_at" "$first_rs" | sort | head -1)" = "$done_at" ] \
    || fail "$s's first ReplicaSet ($first_rs) predates its migration's completion ($done_at)"
  echo "ok: $s migrated at $done_at, its pods came after ($first_rs)"
  cm=$(kc -n "$s" get jobs -l "app.kubernetes.io/name=$s-migrate" -o jsonpath='{.items[0].spec.template.spec.volumes[0].configMap.name}')
  kc -n "$s" get configmap "$cm" -o json | "$PY" -c '
import json, os, sys
svc, data = sys.argv[1], json.load(sys.stdin)["data"]
src = f"../../services/{svc}/src/main/resources/db/migration"
want = {n: open(os.path.join(src, n)).read() for n in os.listdir(src)}
if svc in ("auth", "payment", "crypto"):  # T22 D05, T23 D06: named, as in test_t22
    want["afterMigrate.sql"] = open(f"gitops/apps/{svc}/after-migrate.sql").read()
bad = sorted(n for n in set(want) | set(data) if want.get(n) != data.get(n))
sys.exit(f"FAIL: {svc} migrations differ from the source after Flux: {bad}" if bad else 0)' "$s"
  echo "ok: $s's migrations reached the cluster unchanged ($(grep -c '\$\$' ../../services/$s/src/main/resources/db/migration/*.sql | awk -F: '{n+=$2} END {print n}') \$\$ kept)"
done

log "T22 R30, R31: Ready, one copy per node"
for s in auth payment; do
  kc -n "$s" rollout status "deployment/$s" --timeout=10m >/dev/null || { kc -n "$s" describe pods | tail -40; fail "$s did not roll out"; }
  want=$(get "apps.$s.replicas")
  ready=$(kc -n "$s" get deployment "$s" -o jsonpath='{.status.readyReplicas}')
  nodes=$(kc -n "$s" get pods -l "app.kubernetes.io/name=$s" -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}' | sort -u | wc -l)
  [ "$ready" = "$want" ] && [ "$nodes" -eq "$want" ] || fail "$s: $ready of $want Ready, on $nodes node(s)"
  echo "ok: $s $ready/$want Ready on $nodes nodes"
done

log "T22 D05: auth_app uses auth's tables and nothing more (as the running service does)"
kc apply -f - >/dev/null <<EOF
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: {name: t22-probe, namespace: auth}
spec:
  endpointSelector: {matchLabels: {t22: probe}}
  egress:
    - toEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: postgres}}]
      toPorts: [{ports: [{port: "5432", protocol: TCP}]}]
    - toEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: auth, app.kubernetes.io/name: auth}}]
      toPorts: [{ports: [{port: "8080", protocol: TCP}]}]
    - toEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: kube-system, k8s-app: kube-dns}}]
      toPorts: [{ports: [{port: "53", protocol: ANY}]}]
EOF
"$PY" - "$(get versions.postgres_image)@$(get versions.postgres_image_digest)" <<'EOF' | kc apply -f - >/dev/null
import json, sys
print(json.dumps({"apiVersion": "v1", "kind": "Pod", "metadata": {"name": "t22-probe", "namespace": "auth",
  "labels": {"t22": "probe"}}, "spec": {"securityContext": {"runAsNonRoot": True, "runAsUser": 26,
  "seccompProfile": {"type": "RuntimeDefault"}}, "containers": [{"name": "c", "image": sys.argv[1],
  "command": ["sleep", "infinity"], "env": [{"name": "PGPASSWORD", "valueFrom": {"secretKeyRef":
  {"name": "pg-auth-app", "key": "password"}}}], "securityContext": {"allowPrivilegeEscalation": False,
  "capabilities": {"drop": ["ALL"]}}}]}}))
EOF
kc -n auth wait pod/t22-probe --for=condition=Ready --timeout=5m >/dev/null
app() { kc -n auth exec t22-probe -- psql "host=themistra-pg-rw.postgres.svc user=auth_app dbname=auth sslmode=require connect_timeout=10" -qAt -c "$1" 2>&1; }
TABLE=$(app "select table_name from information_schema.tables where table_schema='auth' and table_name <> 'flyway_schema_history' order by 1 limit 1")
[ -n "$TABLE" ] || fail "auth_app sees no table in auth"
out=$(app "select count(*) from auth.$TABLE") || fail "auth_app cannot read auth.$TABLE: $out"
echo "ok: auth_app reads auth.$TABLE ($out rows)"
out=$(app "create table auth.t22 (x int)" || true); grep -q "permission denied for schema auth" <<<"$out" \
  || fail "auth_app was not refused DDL: $out"
echo "ok: auth_app refused DDL in auth"
out=$(app "delete from auth.flyway_schema_history" || true); grep -q "permission denied" <<<"$out" \
  || fail "auth_app could touch Flyway's history: $out"
echo "ok: auth_app refused Flyway's history"

log "T22 D10: auth serves its keys to the gateway namespace; default is refused"
kc create namespace gateway --dry-run=client -o yaml | kc apply -f - >/dev/null  # task 18's; here only a source
for ns in gateway default; do
  "$PY" - "$(get versions.postgres_image)@$(get versions.postgres_image_digest)" "$ns" <<'EOF' | kc apply -f - >/dev/null
import json, sys
print(json.dumps({"apiVersion": "v1", "kind": "Pod", "metadata": {"name": "t22-get", "namespace": sys.argv[2]},
  "spec": {"securityContext": {"runAsNonRoot": True, "runAsUser": 26, "seccompProfile": {"type": "RuntimeDefault"}},
  "containers": [{"name": "c", "image": sys.argv[1], "command": ["sleep", "infinity"],
  "securityContext": {"allowPrivilegeEscalation": False, "capabilities": {"drop": ["ALL"]}}}]}}))
EOF
  kc -n "$ns" wait pod/t22-get --for=condition=Ready --timeout=5m >/dev/null
done
get_jwks() { kc -n "$1" exec t22-get -- timeout 15 bash -c 'exec 3<>/dev/tcp/auth.auth.svc/8080 &&
  printf "GET /oauth2/jwks HTTP/1.0\r\nHost: auth.auth.svc\r\n\r\n" >&3 && cat <&3' 2>&1; }
out=$(get_jwks gateway || true)
grep -q '"kid":"k-t22"' <<<"$out" || fail "gateway did not get auth's JWKS with ESO's kid: ${out:0:300}"
echo "ok: gateway got auth's JWKS, kid k-t22 (the key ESO delivered)"
out=$(get_jwks default || true)
grep -q '"keys"' <<<"$out" && fail "a pod in default got auth's JWKS"
echo "ok: default refused (${out:0:60})"

log "T22 R29: a failing migration holds its service back; the running version keeps serving"
BEFORE=$(kc -n payment get deployment payment -o jsonpath='{.metadata.generation}')
"$PY" - "$W/stage/infra/platform/gitops/apps/payment" <<'EOF'
import glob, os, sys, yaml
d = sys.argv[1]
p = os.path.join(d, "migrate", "generated", "migrate.yaml")
cm, job = list(yaml.safe_load_all(open(p)))
cm["data"]["V9999__t22_broken.sql"] = "SELEC 1;\n"
for x in (cm, job):
    x["metadata"]["name"] = x["metadata"]["name"].rsplit("-", 1)[0] + "-t22broken"
job["spec"]["template"]["spec"]["volumes"][0]["configMap"]["name"] = cm["metadata"]["name"]
open(p, "w").write(yaml.safe_dump_all([cm, job], sort_keys=False))
w = os.path.join(d, "workload.yaml")
docs = list(yaml.safe_load_all(open(w)))
for x in docs:
    if x and x["kind"] == "Deployment":
        x["spec"]["template"]["metadata"].setdefault("annotations", {})["t22/revision"] = "2"
open(w, "w").write(yaml.safe_dump_all(docs, sort_keys=False))
EOF
flux push artifact "oci://$REG:5000/gitops:t17" --path=/w/stage --insecure-registry \
  --source=local --revision="t17@sha1:$(git rev-parse HEAD)-t22broken" >/dev/null
kc -n flux-system annotate --overwrite ocirepository/flux-system reconcile.fluxcd.io/requestedAt="$(date +%s)" >/dev/null
failed=; for _ in $(seq 1 90); do
  st=$(kc -n payment get job payment-migrate-t22broken -o jsonpath='{.status.conditions[?(@.type=="Failed")].status}' 2>/dev/null || true)
  [ "$st" = True ] && { failed=1; break; }; sleep 10; done
[ -n "$failed" ] || { kc -n payment get jobs,pods; fail "the broken migration Job never failed"; }
echo "ok: the broken migration failed"
notready=; for _ in $(seq 1 60); do
  r=$(kc -n flux-system get kustomization apps-payment-migrate -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}')
  [ "$r" = False ] && { notready=1; break; }; sleep 10; done
[ -n "$notready" ] || fail "apps-payment-migrate stayed Ready after a failed migration"
echo "ok: apps-payment-migrate not Ready: $(kc -n flux-system get kustomization apps-payment-migrate -o jsonpath='{.status.conditions[?(@.type=="Ready")].message}' | cut -c1-120)"
kc -n flux-system annotate --overwrite kustomization/apps-payment reconcile.fluxcd.io/requestedAt="$(date +%s)" >/dev/null
sleep 60
rev=$(kc -n payment get deployment payment -o jsonpath='{.spec.template.metadata.annotations.t22/revision}')
gen=$(kc -n payment get deployment payment -o jsonpath='{.metadata.generation}')
[ -z "$rev" ] && [ "$gen" = "$BEFORE" ] || fail "payment's new version applied past a failed migration (revision '$rev', generation $BEFORE -> $gen)"
ready=$(kc -n payment get deployment payment -o jsonpath='{.status.readyReplicas}')
[ "$ready" = "$(get apps.payment.replicas)" ] || fail "payment lost its running copies: $ready Ready"
echo "ok: payment held at generation $gen, $ready copies still Ready"
fi

if has observability; then
log "T23: the observability layers Ready"
for k in observability observability-agents observability-rules observability-routing; do
  kc -n flux-system wait "kustomization/$k" --for=condition=Ready --timeout=20m >/dev/null \
    || { kc -n flux-system get kustomizations,helmreleases -A; kc -n observability get pods,pvc; kc -n observability-agents get pods
       crashing observability; crashing observability-agents
       # Last, inside the annotation's 15 lines (CI run 14: Helm's "invalid label" reason had scrolled off).
       kc get helmreleases -A -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.conditions[?(@.type=="Ready")].status}{" "}{.status.conditions[?(@.type=="Ready")].message}{"\n"}{end}' \
         | grep -v ' True ' | cut -c1-400
       fail "$k is not Ready"; }
  echo "ok: $k Ready"
done
pf() {  # pf <namespace> <service> <port> <local port>: an operator's port-forward (R27: no route)
  kc -n "$1" port-forward "svc/$2" "$4:$3" >/dev/null 2>&1 &
  PF_PIDS="$PF_PIDS $!"
  for _ in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$4/" && return 0; sleep 1; done
  fail "no port-forward to $1/$2"
}
pf observability victoria-metrics-server 8428 18428
pf observability victoria-logs-server 9428 19428
pf observability victoria-logs-audit-server 9428 19429
pf observability vmalert-server 8880 18880
pf observability grafana 80 13000
logq() { curl -s "http://127.0.0.1:$1/select/logsql/query" --data-urlencode "query=$2" --data-urlencode limit=5; }
promq() { curl -s "http://127.0.0.1:18428/api/v1/query" --data-urlencode "query=$1"; }

log "a pod's log line reaches the logs store"
TOKEN="t23-log-$(date +%s)"
kc -n t23-hook run t23-logger --image="$AGNHOST_IMAGE" --restart=Never --command -- sh -c "echo $TOKEN; sleep 3600" >/dev/null
got=; for _ in $(seq 1 36); do out=$(logq 19428 "\"$TOKEN\""); grep -q "$TOKEN" <<<"$out" && { got=1; break; }; sleep 5; done
[ -n "$got" ] || fail "the log line never reached victoria-logs"
grep -q '"kubernetes.pod_namespace":"t23-hook"' <<<"$out" || fail "the line arrived without its namespace: $out"
echo "ok: found with its namespace"

log "an audit line reaches the audit store, and only it"
ATOKEN="t23-audit-$(date +%s)"
N1=$(kind get nodes --name "$NAME" | grep worker | head -1)
docker exec "$N1" sh -c "printf '%s\n' '{\"kind\":\"Event\",\"apiVersion\":\"audit.k8s.io/v1\",\"level\":\"Metadata\",\"auditID\":\"$ATOKEN\",\"verb\":\"get\",\"requestURI\":\"/t23\"}' >> /var/log/kubernetes/audit/audit.log"
got=; for _ in $(seq 1 36); do out=$(logq 19429 "\"$ATOKEN\""); grep -q "$ATOKEN" <<<"$out" && { got=1; break; }; sleep 5; done
[ -n "$got" ] || fail "the audit line never reached victoria-logs-audit"
grep -q "$ATOKEN" <<<"$(logq 19428 "\"$ATOKEN\"")" && fail "the audit line also reached the logs store"
echo "ok: in the audit store, not the logs store"

log "vmalert evaluates every rule; a firing rule reaches the receiver"
got=; for _ in $(seq 1 60); do
  grep -q '"alertname":"T23Watchdog"' <<<"$(kc -n t23-hook logs hook 2>/dev/null || true)" && { got=1; break; }; sleep 5; done
[ -n "$got" ] || { kc -n observability logs statefulset/alertmanager --tail=20 || true; fail "T23Watchdog never reached the receiver"; }
echo "ok: T23Watchdog delivered to the webhook URL from SSM"
curl -s http://127.0.0.1:18880/api/v1/rules > "$W/rules.json"
"$PY" - "$W/rules.json" <<'EOF'
import json, sys
groups = json.load(open(sys.argv[1]))["data"]["groups"]
rules = [r for g in groups for r in g["rules"]]
errors = [(r["name"], r["lastError"]) for r in rules if r.get("lastError")]
assert not errors, errors
assert len(rules) == 28, len(rules)  # 27 from design §4c (test_t23_observability.py) and T23Watchdog
print(f"ok: {len(rules)} rules evaluated, none in error")
EOF

log "the metrics the rules and dashboards read are scraped"
# Present in this stage. Absent by design here: etcd (task 14), Kafka (stage kafka), crypto (suspended), chrony's
# textfile (T12 on real nodes), cert expiry (no Certificate), cloudflared and NGINX (T19), backups (none taken),
# kubelet_volume_stats_* (kind's local-path volumes are hostPath, which reports none: measured, 0 series for a bound,
# written PVC; CI run 16; EBS CSI reports them on the real cluster, where the VolumeUsage rule reads them).
for m in 'up{job="services",namespace="auth"}' 'up{job="services",namespace="payment"}' 'up{job="postgres"}' \
         'up{job="kube-state-metrics"}' 'up{job="node"}' 'up{job="vector"}' 'up{job="kubelet"}' 'up{job="cadvisor"}' \
         'up{job="apiserver"}' 'up{job="cert-manager"}' \
         kube_node_status_condition kube_node_info kube_deployment_status_replicas_unavailable \
         kube_deployment_status_replicas_available kube_pod_container_status_restarts_total \
         node_memory_MemAvailable_bytes node_memory_MemTotal_bytes node_filesystem_avail_bytes node_cpu_seconds_total \
         container_memory_working_set_bytes \
         cnpg_pg_replication_in_recovery cnpg_pg_replication_lag cnpg_pg_replication_streaming_replicas \
         cnpg_pg_stat_archiver_seconds_since_last_archival cnpg_pg_stat_archiver_failed_count \
         cnpg_themistra_outbox_auth_oldest_unpublished_seconds cnpg_themistra_outbox_payment_oldest_unpublished_seconds \
         cnpg_themistra_payments_held_open http_server_requests_seconds_count jvm_memory_used_bytes \
         vector_component_received_events_total ALERTS; do
  ok=; for _ in $(seq 1 24); do
    v=$(promq "max($m)" | "$PY" -c 'import json,sys
try: r = json.load(sys.stdin)["data"]["result"]
except Exception: r = []
print(r[0]["value"][1] if r else "")')
    [ -n "$v" ] && { ok=1; break; }; sleep 5; done
  [ -n "$ok" ] || fail "no series for $m"
  case $m in up*) [ "$v" = 1 ] || fail "$m is $v" ;; esac
  echo "ok: $m = $v"
done

# OutboxBacklogAge groups and names by datname, which the queries select as a LABEL (postgres/monitoring.yaml).
d=$(promq 'max by (datname) (cnpg_themistra_outbox_auth_oldest_unpublished_seconds)' | "$PY" -c 'import json,sys
print(",".join(r["metric"].get("datname", "") for r in json.load(sys.stdin)["data"]["result"]))' 2>/dev/null || true)
[ "$d" = auth ] || fail "the outbox metric carries datname '$d', not auth"
echo "ok: the outbox metric carries datname=auth"

log "Grafana: its datasource and the five dashboards"
T23_GRAFANA_PW=t23-grafana-pw  # the stand-in SSM value above; a variable, so the secrets scan reads no inline credential
gc() { curl -s -u "admin:$T23_GRAFANA_PW" "http://127.0.0.1:13000$1"; }
grep -q '"uid":"victoria-metrics"' <<<"$(gc /api/datasources/uid/victoria-metrics)" || fail "no victoria-metrics datasource"
n=; for _ in $(seq 1 24); do n=$(gc '/api/search?tag=themistra' | "$PY" -c 'import json,sys; print(len(json.load(sys.stdin)))'); [ "$n" = 5 ] && break; sleep 5; done
[ "$n" = 5 ] || fail "Grafana has $n themistra dashboards, not 5"
echo "ok: the datasource, and 5 dashboards"

log "T23: each component's peak working set (sampled at each scrape)"
promq 'max by (namespace, pod, container) (max_over_time(container_memory_working_set_bytes{namespace=~"observability.*",container!="",container!="POD"}[1h]))' \
  | "$PY" -c '
import json, sys
for r in sorted(json.load(sys.stdin)["data"]["result"], key=lambda r: r["metric"]["pod"]):
    m = r["metric"]
    print("measure:", m["pod"], m["container"], int(float(r["value"][1]) / 1048576), "MiB peak working set")'
fi

if has edge; then
log "T19: stand-in backends behind T22's own network policies"
kc -n flux-system get cm platform-values platform-outputs apps-values -o json | "$PY" -c '
import json, sys
for c in json.load(sys.stdin)["items"]:
    for k, v in c["data"].items():
        print(f"{k}={v}")' > "$W/edge.env"   # what the edge layers substitute, apps-values included
# S1's images, same digests, from registries other than Docker Hub: its blob CDN timed out here (run 2, measured).
ECHO=ghcr.io/mendhak/http-https-echo:39@sha256:59e97f8417530cd88c2a4bb7b488153276e88df8a317a86641c575138ad81829
PYIMG=mirror.gcr.io/library/python:3.13-alpine@sha256:2dafa4c95926379dcc636436837cce19e084c7c42cf65f141e011529febca06e
standin() {  # standin <namespace> <name> <port> <image> [command...]: a restricted pod and its Service
  local ns=$1 name=$2 port=$3 image=$4; shift 4
  "$PY" - "$ns" "$name" "$port" "$image" "$@" <<'EOF' | kc apply -f - >/dev/null
import json, sys
ns, name, port, image, *cmd = sys.argv[1:]
c = {"name": name, "image": image, "ports": [{"containerPort": int(port)}],
     "env": [{"name": "HTTP_PORT", "value": port}, {"name": "HTTPS_PORT", "value": str(int(port) + 1)}],
     "readinessProbe": {"tcpSocket": {"port": int(port)}, "periodSeconds": 2},
     "resources": {"requests": {"cpu": "10m", "memory": "96Mi"}, "limits": {"memory": "96Mi"}},
     "securityContext": {"allowPrivilegeEscalation": False, "capabilities": {"drop": ["ALL"]}}}
if cmd:
    c["command"] = cmd
    c["volumeMounts"] = [{"name": "sse", "mountPath": "/sse"}]
labels = {"app.kubernetes.io/name": name}
dep = {"apiVersion": "apps/v1", "kind": "Deployment", "metadata": {"name": name, "namespace": ns},
       "spec": {"replicas": 1, "selector": {"matchLabels": labels},
                "template": {"metadata": {"labels": labels},
                             "spec": {"securityContext": {"runAsNonRoot": True, "runAsUser": 1000,
                                                          "seccompProfile": {"type": "RuntimeDefault"}},
                                      "containers": [c],
                                      "volumes": [{"name": "sse", "configMap": {"name": "t19-sse"}}] if cmd else []}}}}
svc = {"apiVersion": "v1", "kind": "Service", "metadata": {"name": name, "namespace": ns},
       "spec": {"selector": labels, "ports": [{"port": int(port), "targetPort": int(port)}]}}
print(json.dumps({"apiVersion": "v1", "kind": "List", "items": [dep, svc]}))
EOF
}
# notification: chunked text/event-stream, the framing Spring's SseEmitter uses (S1's stand-in was unframed).
kc -n notification create configmap t19-sse --from-literal=sse.py='
import json, time
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def do_GET(self):
        q = {k: float(v[0]) for k, v in parse_qs(urlparse(self.path).query).items()}
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Transfer-Encoding", "chunked")
        self.end_headers()
        def chunk(b):
            self.wfile.write(b"%x\r\n%s\r\n" % (len(b), b)); self.wfile.flush()
        for i in range(int(q.get("n", 5))):
            chunk(("data: " + json.dumps({"i": i, "sent": time.time()}) + "\n\n").encode())
            time.sleep(q.get("gap", 1))
        chunk(b"data: end\n\n"); self.wfile.write(b"0\r\n\r\n"); self.wfile.flush()
    def log_message(self, *a): pass
ThreadingHTTPServer(("", 8082), H).serve_forever()
' >/dev/null
standin auth auth 8080 "$ECHO"; standin crypto crypto 8080 "$ECHO"; standin payment payment 8083 "$ECHO"
standin web frontend 8080 "$ECHO"; standin web landing 8080 "$ECHO"
standin notification notification 8082 "$PYIMG" python3 /sse/sse.py
# T22's policies for the services, and web's, as Flux would substitute them (the stand-ins carry their labels).
for f in gitops/apps/auth/network.yaml gitops/apps/crypto/network.yaml gitops/apps/payment/network.yaml \
         gitops/apps/notification/network.yaml gitops/apps/web/web.yaml; do
  docker run --rm -i --env-file "$W/edge.env" "$FLUX_CLI_IMAGE" envsubst < "$f" | "$PY" -c '
import sys, yaml
docs = [d for d in yaml.safe_load_all(sys.stdin) if d and d["kind"] in ("CiliumNetworkPolicy", "NetworkPolicy")]
print(yaml.safe_dump_all(docs))' | kc apply -f - >/dev/null
done
for ns_dep in auth/auth crypto/crypto payment/payment notification/notification web/frontend web/landing; do
  kc -n "${ns_dep%/*}" rollout status "deployment/${ns_dep#*/}" --timeout=5m >/dev/null || {
    kc -n "${ns_dep%/*}" get pods -o wide; kc -n "${ns_dep%/*}" get events --sort-by=.lastTimestamp | tail -15
    fail "stand-in $ns_dep is not Ready"; }
done
echo "ok: six stand-ins Ready, behind their own CNPs"

log "T19: the edge layers Ready (NGF, the Gateway, routes and policies)"
for k in edge-gateway edge-routes; do
  kc -n flux-system wait "kustomization/$k" --for=condition=Ready --timeout=15m >/dev/null \
    || { kc -n flux-system get kustomizations,helmreleases -A; kc -n gateway get pods,events 2>/dev/null | tail -20; fail "$k is not Ready"; }
  echo "ok: $k Ready"
done
kc -n gateway wait gateway/edge --for=condition=Programmed --timeout=5m >/dev/null || { kc -n gateway describe gateway edge | tail -20; fail "the Gateway is not Programmed"; }
for pol in $(kc -n gateway get ratelimitpolicies,clientsettingspolicies,proxysettingspolicies -o name); do
  st=$(kc -n gateway get "$pol" -o jsonpath='{.status.ancestors[0].conditions[?(@.type=="Accepted")].status}')
  [ "$st" = True ] || fail "$pol is not Accepted: $(kc -n gateway get "$pol" -o jsonpath='{.status}')"
done
echo "ok: every policy Accepted"
DP=$(kc -n gateway get pods -l gateway.networking.k8s.io/gateway-name=edge -o jsonpath='{.items[*].metadata.name}')
DPIPS=$(kc -n gateway get pods -l gateway.networking.k8s.io/gateway-name=edge -o jsonpath='{.items[*].status.podIP}')
[ "$(wc -w <<<"$DP" | tr -d ' ')" = "$(get edge.gateway_copies)" ] || fail "data-plane copies: $DP"
nodes=$(kc -n gateway get pods -l gateway.networking.k8s.io/gateway-name=edge -o jsonpath='{.items[*].spec.nodeName}' | tr ' ' '\n' | sort -u | wc -l | tr -d ' ')
[ "$nodes" = "$(get edge.gateway_copies)" ] || fail "the data-plane copies share a node"
echo "ok: $(get edge.gateway_copies) data-plane copies on separate nodes, under restricted Pod Security"

log "T19: package.md 8, nginx -t on each copy; no [emerg]"
for p in $DP; do
  out=$(kc -n gateway exec "$p" -c nginx -- nginx -t 2>&1) || fail "nginx -t failed on $p: $out"
  grep -q "syntax is ok" <<<"$out" || fail "nginx -t on $p: $out"
  ! grep -q '\[emerg\]' <<<"$(kc -n gateway logs "$p" -c nginx 2>&1)" || fail "$p logged [emerg]"
done
echo "ok: nginx -t passes on each copy, and none logged [emerg]"

log "T19: the checks, from a pod with cloudflared's identity behind cloudflared's own policy"
for f in gitops/infrastructure/edge-cloudflared/namespace.yaml gitops/infrastructure/edge-cloudflared/network.yaml; do
  docker run --rm -i --env-file "$W/edge.env" "$FLUX_CLI_IMAGE" envsubst < "$f" | kc apply -f - >/dev/null
done
kc -n cloudflared create configmap t19-check --from-file=check.py=tools/kind-edge-check.py >/dev/null
GW_SVC=edge-nginx.gateway.svc.cluster.local
kc -n cloudflared apply -f - >/dev/null <<EOF
apiVersion: v1
kind: Pod
metadata: {name: t19-client, labels: {app.kubernetes.io/name: cloudflared}}
spec:
  securityContext: {runAsNonRoot: true, runAsUser: 1000, seccompProfile: {type: RuntimeDefault}}
  containers:
    - name: client
      image: $PYIMG
      command: [sleep, "3600"]
      securityContext: {allowPrivilegeEscalation: false, capabilities: {drop: [ALL]}}
      resources: {requests: {cpu: 10m, memory: 64Mi}, limits: {memory: 64Mi}}
      volumeMounts: [{name: check, mountPath: /check}]
  volumes: [{name: check, configMap: {name: t19-check}}]
EOF
kc -n cloudflared wait pod/t19-client --for=condition=Ready --timeout=3m >/dev/null
kc -n cloudflared exec t19-client -- env GW_SVC="$GW_SVC" GW_POD="${DPIPS%% *}" GW_PODS="$DPIPS" \
  APP=app.t19.invalid VERIFY=verify.t19.invalid BODY_KIB="$(get edge.gateway_limits.verifications.body_kib)" \
  python3 /check/check.py || fail "the edge checks failed (above)"

log "T19 R26: a pod outside cloudflared is refused at the network, whatever header it sends"
kc create namespace t19-untrusted >/dev/null
kc -n t19-untrusted run t19-other --image="$PYIMG" --restart=Never --command -- sleep 3600 >/dev/null
kc -n t19-untrusted wait pod/t19-other --for=condition=Ready --timeout=3m >/dev/null
kc -n t19-untrusted exec t19-other -- python3 -c "import http.client as h; c=h.HTTPConnection('$GW_SVC', 80, timeout=5); c.request('GET', '/', headers={'Host': 'app.t19.invalid', 'X-Forwarded-For': '203.0.113.99'}); print(c.getresponse().status)" >/dev/null 2>&1 \
  && fail "a pod outside cloudflared reached the gateway"
echo "ok: refused"

log "T19: cloudflared's layer is admitted (server dry-run; it cannot reach Cloudflare here)"
kubectl kustomize gitops/infrastructure/edge-cloudflared \
  | docker run --rm -i --env-file "$W/edge.env" "$FLUX_CLI_IMAGE" envsubst --strict \
  | "$PY" -c 'import sys, yaml; print(yaml.safe_dump_all([d for d in yaml.safe_load_all(sys.stdin) if d and d["kind"] != "ExternalSecret"]))' \
  | kc apply --dry-run=server -f - >/dev/null || fail "cloudflared's layer was refused"
echo "ok: admitted under restricted Pod Security"

log "T19: memory"
for p in $DP; do echo "measure: data plane $p $(peak gateway "$p" nginx) MiB peak (limit $(get edge.memory_mib.dataplane))"; done
CP=$(kc -n nginx-gateway get pods -l app.kubernetes.io/name=nginx-gateway-fabric -o jsonpath='{.items[0].metadata.name}' 2>/dev/null || true)
[ -n "$CP" ] && echo "measure: controller $(kc -n nginx-gateway top pod "$CP" --no-headers 2>/dev/null | awk '{print $3}') working set (limit $(get edge.memory_mib.controller) MiB; distroless, no cgroup read)"
fi

log "PASS"
