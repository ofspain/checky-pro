#!/usr/bin/env bash
# T14 D10: the API server with task 14's own files, in a one-node kind cluster. The kubeadm role's templates are
# rendered from the rehearsal config (with a random key) and mounted where kubeadm.yaml.j2 points the API server:
#   - Secret encryption (L13, R13): a new Secret is stored in etcd sealed by secretbox, not in the clear;
#   - the audit policy (R23): a Secret read and a write are logged at Metadata, with no body; leases and Events
#     are not;
#   - the Pod Security default: a namespace with no labels refuses a privileged pod;
#   - the audit log's growth, idle, measured for OQ-T14-1 / OQ-T23-2 beside the lease writes the policy leaves out.
# The three-node init, join, Cilium and Flux run on rehearsal ([L]); kind runs kubeadm itself here.
set -euo pipefail

cd "$(dirname "$0")/.."
PY=${PYTHON:-python3}
set -a
eval "$(grep -v '^#' tools/ci-versions.env)"
set +a
get() { "$PY" tools/render.py --get rehearsal "$1"; }
NAME=t14-cp
W=$(mktemp -d)
cleanup() { kind delete cluster --name "$NAME" >/dev/null 2>&1 || true; rm -rf "$W"; }
trap cleanup EXIT
fail() { echo "FAIL: $*" >&2; [ "${GITHUB_ACTIONS:-}" = true ] && printf '::error title=kind control-plane::%s\n' "$*"; exit 1; }
kc() { kubectl --context "kind-$NAME" "$@"; }
IDLE=${T14_IDLE_SECONDS:-300}

echo "== the role's three files, rendered from config"
mkdir -p "$W/encryption" "$W/audit" "$W/admission" "$W/audit-log"
"$PY" - "$W" <<'EOF'
import base64, os, sys, yaml, jinja2
w = sys.argv[1]
role = "ansible/roles/kubeadm"
v = yaml.safe_load(open("ansible/generated/rehearsal/group_vars/all.yml"))
v.update(yaml.safe_load(open(f"{role}/vars/main.yml")))
v["kubeadm_encryption_key"] = base64.b64encode(os.urandom(32)).decode()
env = jinja2.Environment(loader=jinja2.FileSystemLoader(f"{role}/templates"), undefined=jinja2.StrictUndefined)
for src, dst in (("encryption-config.yaml.j2", "encryption/config.yaml"), ("audit-policy.yaml.j2", "audit/policy.yaml"),
                 ("admission-config.yaml.j2", "admission/config.yaml")):
    open(os.path.join(w, dst), "w").write(env.get_template(src).render(**v))
EOF
chmod 0600 "$W/encryption/config.yaml"

# The API server's arguments and mounts, exactly as kubeadm.yaml.j2 writes them (read from it, not retyped).
"$PY" - "$W" <<'EOF' > "$W/kind.yaml"
import json, re, sys, yaml
w = sys.argv[1]
tpl = open("ansible/roles/kubeadm/templates/kubeadm.yaml.j2").read()
v = yaml.safe_load(open("ansible/roles/kubeadm/vars/main.yml"))
g = yaml.safe_load(open("ansible/generated/rehearsal/group_vars/all.yml"))
names = ("encryption-provider-config", "audit-policy-file", "audit-log-path", "admission-control-config-file")
args = []
for n in names:
    m = re.search(r"\{name: %s, value: \{\{ (\w+) \}\}(/[\w.]+)\}" % re.escape(n), tpl)
    assert m, n
    args.append({"name": n, "value": v[m.group(1)] + m.group(2)})
for n, key in (("audit-log-maxsize", "kubernetes_audit_log_max_size_mb"), ("audit-log-maxbackup", "kubernetes_audit_log_max_backups"),
               ("audit-log-maxage", "kubernetes_audit_log_max_age_days")):
    args.append({"name": n, "value": str(g[key])})
dirs = {"encryption": v["kubeadm_encryption_dir"], "audit": v["kubeadm_audit_dir"], "admission": v["kubeadm_admission_dir"],
        "audit-log": v["kubeadm_audit_log_dir"]}
vols = [{"name": k, "hostPath": d, "mountPath": d, "readOnly": k != "audit-log", "pathType": "DirectoryOrCreate"}
        for k, d in dirs.items()]
patch = {"apiVersion": "kubeadm.k8s.io/v1beta4", "kind": "ClusterConfiguration",
         "apiServer": {"extraArgs": args, "extraVolumes": vols}}
print(json.dumps({"kind": "Cluster", "apiVersion": "kind.x-k8s.io/v1alpha4",
                  "nodes": [{"role": "control-plane",
                             "extraMounts": [{"hostPath": f"{w}/{k}", "containerPath": d} for k, d in dirs.items()]}],
                  "kubeadmConfigPatches": [yaml.safe_dump(patch)]}))
EOF

echo "== kind $(get versions.kind_node.image), with them"
kind create cluster --name "$NAME" --config "$W/kind.yaml" \
  --image "$(get versions.kind_node.image)@$(get versions.kind_node.digest)" --wait 5m >/dev/null
N="$NAME-control-plane"
cmd=$(kc -n kube-system get pod "kube-apiserver-$N" -o jsonpath='{.spec.containers[0].command}')
grep -q encryption-provider-config <<<"$cmd" || fail "the API server did not take the arguments"

echo "== L13, R13: a Secret in etcd"
kc create secret generic t14-sealed --from-literal=v=t14-plain-marker >/dev/null
kc -n kube-system exec "etcd-$N" -- etcdctl --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key get /registry/secrets/default/t14-sealed --print-value-only > "$W/etcd.bin"
[ -s "$W/etcd.bin" ] || fail "etcd has no value for the Secret"
raw=$(LC_ALL=C tr -c '[:print:]' '.' < "$W/etcd.bin")
case "$raw" in k8s:enc:secretbox:v1:key1:*) ;; *) fail "the Secret is not sealed by secretbox: ${raw:0:40}" ;; esac
grep -q t14-plain-marker <<<"$raw" && fail "the Secret's value is in etcd in the clear"
echo "ok: stored as k8s:enc:secretbox:v1:key1, its value not in etcd's bytes"
[ "$(kc get secret t14-sealed -o jsonpath='{.data.v}' | base64 -d)" = t14-plain-marker ] || fail "the Secret does not read back"
echo "ok: it reads back through the API"

echo "== R23: the audit log"
kc get secret t14-sealed >/dev/null
kc create configmap t14-write --from-literal=a=b >/dev/null
sleep 5
docker exec "$N" cat /var/log/kubernetes/audit/audit.log > "$W/audit.jsonl"
"$PY" - "$W/audit.jsonl" <<'EOF' || fail "the audit log does not say what R23 needs"
import json, sys
ev = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
def find(verb, res, name):
    return [e for e in ev if e.get("verb") == verb and e.get("objectRef", {}).get("resource") == res
            and e.get("objectRef", {}).get("name") == name]
ok = True
for verb, res, name in (("create", "secrets", "t14-sealed"), ("get", "secrets", "t14-sealed"), ("create", "configmaps", "t14-write")):
    got = find(verb, res, name)
    if not got or any(e["level"] != "Metadata" or "requestObject" in e or "responseObject" in e for e in got):
        print(f"missing or not at Metadata: {verb} {res}/{name}"); ok = False
    else:
        print(f"ok: {verb} {res}/{name} logged at Metadata, with no body")
if "t14-plain-marker" in open(sys.argv[1]).read():
    print("the Secret's value is in the audit log"); ok = False
for res in ("leases", "events"):
    n = sum(1 for e in ev if e.get("objectRef", {}).get("resource") == res)
    if n: print(f"{n} {res} events were logged"); ok = False
    else: print(f"ok: no {res} logged")
if any(e.get("stage") == "RequestReceived" for e in ev):
    print("RequestReceived is logged"); ok = False
sys.exit(0 if ok else 1)
EOF

echo "== the Pod Security default"
kc create namespace t14-nolabel >/dev/null
if out=$(kc -n t14-nolabel run t14-priv --image="$(get versions.pause_image.image)" --restart=Never \
    --overrides='{"spec":{"containers":[{"name":"p","image":"'"$(get versions.pause_image.image)"'","securityContext":{"privileged":true}}]}}' 2>&1); then
  fail "a privileged pod was admitted in a namespace with no labels"
fi
grep -q 'violates PodSecurity "baseline' <<<"$out" || fail "refused, but not by Pod Security baseline: $out"
echo "ok: refused by PodSecurity baseline, the cluster default"

echo "== the audit log's growth, idle for ${IDLE}s, beside the lease writes it leaves out"
leases() { kc get --raw /metrics | awk '/^apiserver_request_total\{/ && /resource="leases"/ && /verb="(PUT|PATCH)"/ {s += $NF} END {printf "%d", s}'; }
b0=$(docker exec "$N" stat -c %s /var/log/kubernetes/audit/audit.log); l0=$(leases)
sleep "$IDLE"
b1=$(docker exec "$N" stat -c %s /var/log/kubernetes/audit/audit.log); l1=$(leases)
awk -v b=$((b1 - b0)) -v l=$((l1 - l0)) -v s="$IDLE" 'BEGIN {
  printf "measure: audit log %.0f bytes/s idle, %.1f MiB/day (one node, kind)\n", b / s, b / s * 86400 / 1048576
  printf "measure: lease writes left out: %.2f/s, %d a day\n", l / s, l / s * 86400 }'
echo "PASS"
