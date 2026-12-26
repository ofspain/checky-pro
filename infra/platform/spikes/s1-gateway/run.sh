#!/bin/sh
# S1 — gateway capability proof. Creates a throwaway kind cluster, installs NGINX Gateway Fabric at the pinned
# version, runs check.py for variant a (key on CF-Connecting-IP) and variant b (X-Forwarded-For rewrite from
# trusted peers), saves captures, and deletes the cluster (unless --keep). Exit status: 0 only if every check passed.
set -eu
NGF_VERSION=2.9.2
CLUSTER=s1-gateway
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=${OUT:-$HERE/../../drills/$(date +%F)-s1-gateway}
KEEP=no; [ "${1:-}" = "--keep" ] && KEEP=yes
mkdir -p "$OUT"; rm -f "$OUT"/*
K="kubectl --context kind-$CLUSTER"
cleanup() { [ "$KEEP" = yes ] && echo "kept cluster $CLUSTER" || kind delete cluster --name "$CLUSTER" >/dev/null 2>&1 || true; }
trap cleanup EXIT
SEL=gateway.networking.k8s.io/gateway-name=edge
capture() {
  for p in $($K -n edge get pods -l $SEL -o name); do
    n=${p#pod/}; $K -n edge exec "$n" -c nginx -- nginx -T > "$OUT/nginx-T-$1-$n.txt" 2>&1 || true
  done
  $K -n edge get ratelimitpolicies,clientsettingspolicies,proxysettingspolicies -o yaml > "$OUT/policy-status-$1.yaml" 2>&1 || true
}
wait_programmed() {
  # Every parent of every HTTPRoute Accepted and every ancestor of every policy Programmed, AND the expected number
  # of each present (an empty list must not pass). S1 showed Programmed can be wrong after a refused reload; the
  # [emerg] check at the end covers that case.
  routes=$(grep -c '"kind": "HTTPRoute"' "$HERE/routes.yaml"); policies=$(grep -c '^kind: .*Policy$' "$1")
  i=0
  while :; do
    r=$($K -n edge get httproutes -o jsonpath='{range .items[*]}{range .status.parents[*]}{.conditions[?(@.type=="Accepted")].status}{"\n"}{end}{end}')
    p=$($K -n edge get ratelimitpolicies,clientsettingspolicies,proxysettingspolicies -o jsonpath='{range .items[*]}{range .status.ancestors[*]}{.conditions[?(@.type=="Programmed")].status}{"\n"}{end}{end}')
    rn=$($K -n edge get httproutes -o name | wc -l | tr -d ' '); pn=$($K -n edge get ratelimitpolicies,clientsettingspolicies,proxysettingspolicies -o name | wc -l | tr -d ' ')
    rt=$(printf '%s\n' "$r" | grep -c '^True$' || true); pt=$(printf '%s\n' "$p" | grep -c '^True$' || true)
    rb=$(printf '%s\n' "$r" | grep -v '^$' | grep -cv '^True$' || true); pb=$(printf '%s\n' "$p" | grep -v '^$' | grep -cv '^True$' || true)
    if [ "$rn" -eq "$routes" ] && [ "$pn" -eq "$policies" ] && [ "$rt" -ge "$routes" ] && [ "$pt" -ge "$policies" ] && [ "$rb" -eq 0 ] && [ "$pb" -eq 0 ]; then
      echo "programmed: $rn routes ($rt accepted parents), $pn policies ($pt programmed ancestors)"; return 0
    fi
    i=$((i+1)); [ $i -gt 60 ] && { echo "not programmed after 120 s: routes $rn/$routes ($rt ok, $rb not), policies $pn/$policies ($pt ok, $pb not)" >&2; exit 1; }
    sleep 2
  done
}

kind get clusters 2>/dev/null | grep -qx "$CLUSTER" || kind create cluster --config "$HERE/kind.yaml" --wait 120s
$K kustomize "https://github.com/nginx/nginx-gateway-fabric/config/crd/gateway-api/standard?ref=v$NGF_VERSION" | $K apply -f - >/dev/null
helm upgrade --install ngf oci://ghcr.io/nginx/charts/nginx-gateway-fabric --version "$NGF_VERSION" \
  --kube-context "kind-$CLUSTER" --create-namespace -n nginx-gateway --set nginx.service.type=ClusterIP --wait --timeout 5m >/dev/null
# Two data-plane copies (AC2b). The chart names its NginxProxy ngf-proxy-config; fail loudly if that changes.
$K -n nginx-gateway get nginxproxy ngf-proxy-config >/dev/null 2>&1 || { echo 'NginxProxy ngf-proxy-config not found: the chart changed its name' >&2; exit 1; }
$K -n nginx-gateway patch nginxproxy ngf-proxy-config --type merge -p '{"spec":{"kubernetes":{"deployment":{"replicas":2}}}}'

$K apply -f "$HERE/backends.yaml" -f "$HERE/gateway.yaml" -f "$HERE/routes.yaml" -f "$HERE/policies-a.yaml" >/dev/null
$K -n edge create configmap check --from-file=check.py="$HERE/check.py" --dry-run=client -o yaml | $K apply -f - >/dev/null
for p in client untrusted; do
  $K -n edge get pod $p >/dev/null 2>&1 || $K -n edge run $p --image=python:3.13-alpine@sha256:2dafa4c95926379dcc636436837cce19e084c7c42cf65f141e011529febca06e --restart=Never \
    --overrides='{"spec":{"containers":[{"name":"'$p'","image":"python:3.13-alpine@sha256:2dafa4c95926379dcc636436837cce19e084c7c42cf65f141e011529febca06e","command":["sleep","3600"],"volumeMounts":[{"name":"c","mountPath":"/c"}]}],"volumes":[{"name":"c","configMap":{"name":"check"}}]}}' >/dev/null
done
$K -n edge wait --for=condition=Available deploy --all --timeout=180s >/dev/null
$K -n edge wait --for=condition=Ready pod/client pod/untrusted --timeout=120s >/dev/null
until [ "$($K -n edge get pods -l $SEL --field-selector=status.phase=Running -o name | wc -l | tr -d ' ')" -ge 2 ]; do sleep 3; done
$K -n edge wait --for=condition=Ready pod -l $SEL --timeout=120s >/dev/null
GW_SVC=$($K -n edge get svc -l $SEL -o jsonpath='{.items[0].metadata.name}').edge.svc.cluster.local
GW_POD=$($K -n edge get pods -l $SEL -o jsonpath='{.items[0].status.podIP}')
GW_PODS=$($K -n edge get pods -l $SEL -o jsonpath='{.items[*].status.podIP}')
CLIENT_IP=$($K -n edge get pod client -o jsonpath='{.status.podIP}')
echo "gateway service $GW_SVC; one copy $GW_POD; client pod $CLIENT_IP"
wait_programmed "$HERE/policies-a.yaml"

# Routes Accepted and every policy Programmed (S1 showed Programmed can be wrong after a refused reload; the
# [emerg] check at the end covers that case).
run() { $K -n edge exec "$1" -- env GW_SVC="$GW_SVC" GW_POD="$GW_POD" GW_PODS="$GW_PODS" python /c/check.py "$2" "$3" || true; }
run client a main 2>&1 | tee "$OUT/variant-a.txt"
capture a

# Variant b: trust only the client pod's address for X-Forwarded-For; key on the rewritten remote address.
$K -n nginx-gateway patch nginxproxy ngf-proxy-config --type merge -p \
  '{"spec":{"rewriteClientIP":{"mode":"XForwardedFor","setIPRecursively":true,"trustedAddresses":[{"type":"IPAddress","value":"'"$CLIENT_IP"'"}]}}}'
# New policy names: NGINX refuses a reload that gives an existing limit_req zone a different key, keeps the
# old config running, and NGF still reports the policy Programmed (measured in the first S1 run).
$K delete -f "$HERE/policies-a.yaml" >/dev/null
$K apply -f "$HERE/policies-b.yaml" >/dev/null
wait_programmed "$HERE/policies-b.yaml"
{ run client b main; run untrusted b untrusted; } 2>&1 | tee "$OUT/variant-b.txt"
capture b

# Captures (D12) and memory (AC6).
DP=$($K -n edge get pods -l $SEL -o jsonpath='{.items[0].metadata.name}')
for p in $($K -n edge get pods -l $SEL -o name); do
  $K -n edge logs "$p" -c nginx 2>/dev/null | grep -E "\[emerg\]" | sed "s|^|$p |" >> "$OUT/reload-errors.txt" || true
done
$K -n edge logs "$DP" --all-containers --tail=200 > "$OUT/dataplane.log" 2>&1 || true
$K -n nginx-gateway logs deploy/ngf-nginx-gateway-fabric --tail=200 > "$OUT/controller.log" 2>&1 || true
docker exec "$CLUSTER-control-plane" crictl stats > "$OUT/memory.txt" 2>&1 || true
docker exec "$CLUSTER-control-plane" crictl ps -o json 2>/dev/null \
  | python3 -c 'import json,sys; [print(c["metadata"]["name"], c["image"]["image"], c.get("imageRef","")) for c in json.load(sys.stdin)["containers"]]' \
  > "$OUT/images.txt" 2>&1 || true
docker exec "$CLUSTER-control-plane" crictl images --digests > "$OUT/image-digests.txt" 2>&1 || true
kind version > "$OUT/versions.txt"; $K version >> "$OUT/versions.txt" 2>&1; echo "NGF $NGF_VERSION" >> "$OUT/versions.txt"
# The verdict comes from the saved output: a pipeline would swallow an exit status.
for p in $($K -n edge get pods -l $SEL -o name); do
  $K -n edge logs "$p" -c nginx 2>/dev/null | grep '\[error\]' | grep -v -e 'open() "/etc/nginx/html/' -e '/etc/nginx/html/.*is not found' -e 'limiting requests, excess' -e 'client intended to send too large body' -e 'upstream timed out' | sed "s|^|$p |" >> "$OUT/unexpected-errors.txt" || true
done
$K -n nginx-gateway logs deploy/ngf-nginx-gateway-fabric 2>/dev/null | grep '"level":"error"' >> "$OUT/unexpected-errors.txt" || true
echo "INFO unexpected [error] lines (404 file lookups, rate-limit refusals, the 413 and the read-timeout test excluded): $(wc -l < "$OUT/unexpected-errors.txt" | tr -d ' ')"
if [ -s "$OUT/reload-errors.txt" ] || grep -q '^FAIL' "$OUT"/variant-a.txt "$OUT"/variant-b.txt || ! grep -q 'RESULT \[b/untrusted\]' "$OUT"/variant-b.txt; then exit 1; fi
exit 0
