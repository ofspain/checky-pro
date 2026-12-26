#!/usr/bin/env bash
# S2 data-layer spike: CloudNativePG + Barman Cloud plugin, Strimzi KRaft, and the real payment image, in one kind
# node. Usage: run.sh [--keep]. Writes infra/platform/drills/<date>-s2-data/. Exit 0 only if no check FAILs.
#
# Safety: the kind node's memory is capped (NODE_MEM) so an out-of-memory inside the spike cannot reach the
# local stack's containers. Passwords are random per run and live only in the cluster's Secrets.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../../../.." && pwd)
# shellcheck disable=SC1091
. "$HERE/versions.env"
KEEP=${1:-}; SKIP_PG=${SKIP_PG:-};   # SKIP_PG=1: one Postgres instance, Postgres checks skipped (Kafka + AC6 only)
 CLUSTER=s2-data; CTX=kind-$CLUSTER; NODE=$CLUSTER-control-plane; NODE_MEM=${NODE_MEM:-6500m}   # R08: measured need; stop the local stack first
OUT=$ROOT/infra/platform/drills/$(date +%F)-s2-data; mkdir -p "$OUT"; : > "$OUT/results.txt"
KAFKA_IMAGE=quay.io/strimzi/kafka:$STRIMZI_VERSION-kafka-$KAFKA_VERSION@$KAFKA_IMAGE_DIGEST
K() { kubectl --context "$CTX" "$@"; }
say() { echo "$1 $2 — $3" | tee -a "$OUT/results.txt"; }   # say PASS|FAIL|INFO "<check>" "<evidence>"
check() { if [ "$1" = 0 ]; then say PASS "$2" "$3"; else say FAIL "$2" "$3"; fi; }
cleanup() { [ "$KEEP" = --keep ] || kind delete cluster --name "$CLUSTER" >/dev/null 2>&1 || true; }
trap cleanup EXIT
sub() { sed -e "s|PG_IMAGE|$PG_IMAGE|g; s|S3_IMAGE|$S3_IMAGE|g; s|FLYWAY_IMAGE|$FLYWAY_IMAGE|g; s|KAFKA_VERSION|$KAFKA_VERSION|g; s|KAFKA_IMAGE|$KAFKA_IMAGE|g; s|PAYMENT_IMAGE|$1|g" "$2"; }
mem() {  # per-container memory inside the node, for the record
  echo "== $1" >> "$OUT/memory.txt"
  docker exec "$NODE" crictl stats -o json 2>/dev/null | python3 -I -c '
import json,sys
d=json.load(sys.stdin)["stats"]
rows=sorted(((int(s.get("memory",{}).get("workingSetBytes",{}).get("value",0))//1048576, s["attributes"]["labels"].get("io.kubernetes.pod.namespace","?")+"/"+s["attributes"]["labels"].get("io.kubernetes.pod.name","?")+"/"+s["attributes"]["metadata"]["name"]) for s in d), reverse=True)
for m,n in rows: print(f"{m:6d} MiB  {n}")
print(f"{sum(m for m,_ in rows):6d} MiB  total (containers)")' >> "$OUT/memory.txt" || true
  docker stats --no-stream --format '{{.MemUsage}}  node container' "$NODE" >> "$OUT/memory.txt"
}

# ---- manifests: fetched once, with retries, before anything runs (run 7: a DNS blip mid-run cost the run)
MAN=${TMPDIR:-/tmp}/s2-manifests; mkdir -p "$MAN"
# R09: download to .part and rename, so an interrupted fetch never leaves a truncated manifest behind.
fetch() { [ -s "$MAN/$1" ] || { curl -fsSL --retry 6 --retry-all-errors --retry-delay 5 -o "$MAN/$1.part" "$2" && mv "$MAN/$1.part" "$MAN/$1"; }; }
fetch cert-manager-$CERT_MANAGER_VERSION.yaml "https://github.com/cert-manager/cert-manager/releases/download/$CERT_MANAGER_VERSION/cert-manager.yaml"
fetch cnpg-$CNPG_VERSION.yaml "https://github.com/cloudnative-pg/cloudnative-pg/releases/download/v$CNPG_VERSION/cnpg-$CNPG_VERSION.yaml"
fetch barman-$BARMAN_PLUGIN_VERSION.yaml "https://github.com/cloudnative-pg/plugin-barman-cloud/releases/download/$BARMAN_PLUGIN_VERSION/manifest.yaml"
fetch strimzi-$STRIMZI_VERSION.yaml "https://github.com/strimzi/strimzi-kafka-operator/releases/download/$STRIMZI_VERSION/strimzi-cluster-operator-$STRIMZI_VERSION.yaml"
[ "${FETCH_ONLY:-}" = 1 ] && { ls -la "$MAN"; exit 0; }

# ---- images: payment as built (AC6a) and with the producer fix (AC6b), both from HEAD in a throwaway worktree
SHA=$(git -C "$ROOT" rev-parse --short HEAD)   # R11: tags name the commit, so a stale image cannot be reused
if ! docker image inspect payment-s2:asbuilt-$SHA >/dev/null 2>&1 || ! docker image inspect payment-s2:fix-$SHA >/dev/null 2>&1; then
  WT=$(mktemp -d)/wt; git -C "$ROOT" worktree add -q --detach "$WT" HEAD
  docker build -q -f "$WT/services/payment/Dockerfile" -t payment-s2:asbuilt-$SHA "$WT" >/dev/null
  python3 -I "$HERE/apply-producer-fix.py" "$WT"
  docker build -q -f "$WT/services/payment/Dockerfile" -t payment-s2:fix-$SHA "$WT" >/dev/null
  git -C "$ROOT" worktree remove --force "$WT"
fi
{ echo "HEAD $(git -C "$ROOT" rev-parse --short HEAD)"; for i in payment-s2:asbuilt-$SHA payment-s2:fix-$SHA; do echo "$i $(docker image inspect -f '{{.Id}}' $i)"; done; } > "$OUT/pins.txt"

# ---- cluster
kind get clusters 2>/dev/null | grep -qx "$CLUSTER" || kind create cluster --config "$HERE/kind.yaml" --wait 120s
docker update --memory "$NODE_MEM" --memory-swap "$NODE_MEM" "$NODE" >/dev/null
# Public images are pulled by the node: `kind load` of a multi-platform image fails here ("content digest not
# found", Docker's store holds only the arm64 layers). The two local single-platform builds load fine (~2 min each).
for i in payment-s2:asbuilt-$SHA payment-s2:fix-$SHA; do
  docker exec "$NODE" crictl images | grep -q "payment-s2 *${i#*:} " || kind load docker-image --name "$CLUSTER" "$i" >/dev/null
done
{ echo "kind $(kind version | cut -d' ' -f2) node $(K version -o json | python3 -I -c 'import json,sys;print(json.load(sys.stdin)["serverVersion"]["gitVersion"])')"; cat "$HERE/versions.env" | grep -v '^#'; } >> "$OUT/pins.txt"

# ---- phase A: Postgres
K apply -f "$MAN/cert-manager-$CERT_MANAGER_VERSION.yaml" >/dev/null
K apply --server-side -f "$MAN/cnpg-$CNPG_VERSION.yaml" >/dev/null
K -n cert-manager wait --for=condition=Available deploy --all --timeout=300s >/dev/null
# Failover is the operator's job. Run 4: at the default 100m CPU / 200Mi its probes timed out on a busy node,
# it was restarted 8 times, and the deleted primary was never replaced. Production sizes it explicitly (T16).
K -n cnpg-system set resources deploy/cnpg-controller-manager --limits=cpu=1,memory=512Mi --requests=cpu=200m,memory=256Mi >/dev/null
K -n cnpg-system rollout status deploy/cnpg-controller-manager --timeout=300s >/dev/null
K apply -f "$MAN/barman-$BARMAN_PLUGIN_VERSION.yaml" >/dev/null
K -n cnpg-system wait --for=condition=Available deploy/barman-cloud --timeout=300s >/dev/null
K create ns data --dry-run=client -o yaml | K apply -f - >/dev/null
for r in payment_owner:pg-payment-owner payment_app:pg-payment-app auth_app:pg-auth-app; do
  K -n data create secret generic "${r#*:}" --type=kubernetes.io/basic-auth --from-literal=username="${r%%:*}" \
    --from-literal=password="$(openssl rand -hex 16)" --dry-run=client -o yaml | K apply -f - >/dev/null
done
# LocalStack accepts any key pair; these are not credentials.
K -n data create secret generic s3-creds --from-literal=ACCESS_KEY_ID=test --from-literal=ACCESS_SECRET_KEY=test \
  --dry-run=client -o yaml | K apply -f - >/dev/null
sub x "$HERE/s3-client.yaml" | K apply -f - >/dev/null
K -n data rollout status deploy/s3 --timeout=300s >/dev/null
K -n data exec deploy/s3 -- awslocal s3 mb s3://backups >/dev/null
if [ -n "$SKIP_PG" ]; then sub x "$HERE/pg.yaml" | sed -e "s/instances: 3/instances: 1/" -e "/synchronous: {/d"; else sub x "$HERE/pg.yaml"; fi | K apply -f - >/dev/null
K -n data wait --for=condition=Ready cluster/pg --timeout=900s >/dev/null
K -n data wait --for=condition=Ready pod/pgclient --timeout=120s >/dev/null
for db in payment auth; do K -n data wait --for=jsonpath='{.status.applied}'=true database/$db --timeout=120s >/dev/null; done
mem "phase A, Postgres ready (3 instances)"
pw() { K -n data get secret "$1" -o jsonpath='{.data.password}' | base64 -d; }
PW_OWNER=$(pw pg-payment-owner); PW_APP=$(pw pg-payment-app); PW_AUTH=$(pw pg-auth-app)
pq() {  # pq <db> <user> <password> <sslmode> <sql>
  K -n data exec pgclient -- env PGPASSWORD="$3" PGCONNECT_TIMEOUT=5 \
    psql "host=pg-rw.data.svc dbname=$1 user=$2 sslmode=$4" -qAtX -v ON_ERROR_STOP=1 -c "$5" 2>&1
}
primary() { K -n data get cluster pg -o jsonpath='{.status.currentPrimary}'; }
su() { K -n data exec "$(primary)" -c postgres -- psql -qAtX -c "$1" 2>&1; }
repl() { su "select application_name||':'||sync_state from pg_stat_replication order by 1" | tr '\n' ' '; }

set +e   # from here a failing check is recorded, not fatal
if [ -z "$SKIP_PG" ]; then
# AC4 — TLS only; one role per database
r=$(pq payment payment_app "$PW_APP" disable "select 1" || true)
echo "$r" | grep -q "no pg_hba.conf entry\|rejects connection" ; check $? "AC4 a plaintext connection is refused" "$(echo "$r" | grep -m1 FATAL | cut -c1-160)"
r=$(pq payment payment_app "$PW_APP" require "select 1" || true)
echo "$r" | grep -q 'permission denied for database "payment"'; check $? "AC4 before its migration grants CONNECT, payment_app cannot connect (a Database CR grants PUBLIC nothing)" "$(echo "$r" | grep FATAL | cut -c1-140)"
r=$(pq auth auth_app "$PW_AUTH" require "select current_database()" || true)
[ "$r" = auth ]; check $? "AC4 auth_app reaches auth over TLS" "$r"
r=$(pq auth payment_app "$PW_APP" require "select 1" || true)
echo "$r" | grep -q "rejects connection\|no pg_hba"; check $? "AC4 payment_app is refused on auth" "$(echo "$r" | grep -m1 FATAL | cut -c1-160)"
r=$(pq payment auth_app "$PW_AUTH" require "select 1" || true)
echo "$r" | grep -q "rejects connection\|no pg_hba"; check $? "AC4 auth_app is refused on payment" "$(echo "$r" | grep -m1 FATAL | cut -c1-160)"

# AC3 — isolation check rendered on (static; the live partition test is R47 in T23)
r=$(K -n data get cluster pg -o jsonpath='{.spec.probes.liveness.isolationCheck.enabled}')
[ "$r" = true ]; check $? "AC3 the primary isolation check is enabled (render only; live test is R47)" "isolationCheck.enabled=$r"
say INFO "AC3 synchronous_standby_names" "$(su 'show synchronous_standby_names')"

# AC1 — quorum sync normally; both standbys stopped -> writes still succeed, no sync standby
pq payment payment_owner "$PW_OWNER" require "create table if not exists spike_writes (id bigint primary key, at timestamptz not null default now())" >/dev/null
before=$(repl)
echo "$before" | grep -q ":quorum"; check $? "AC1 normally a standby is synchronous (quorum)" "pg_stat_replication: $before"
P=$(primary); STANDBYS=$(K -n data get pods -l cnpg.io/cluster=pg,cnpg.io/instanceRole=replica -o jsonpath='{.items[*].metadata.name}')
K -n data annotate cluster pg cnpg.io/fencedInstances="[\"${STANDBYS// /\",\"}\"]" --overwrite >/dev/null
for i in $(seq 1 30); do now=$(repl); [ -z "${now// /}" ] && break; sleep 2; done
[ -z "${now// /}" ]; check $? "AC1 with both standbys fenced, no standby is connected" "pg_stat_replication: '${now}' after $((i*2)) s"
say INFO "AC1 synchronous_standby_names while degraded" "'$(su 'show synchronous_standby_names')'"
# Run 4 (2026-12-26): the first such write returned only when a 15 s statement_timeout cancelled the sync wait,
# with synchronous_standby_names still naming both fenced standbys. So: how long until the operator drops them,
# and does a write then commit without waiting? A cancelled wait (the WARNING) fails the check.
fenced=$(date +%s)
ssn0=$(su 'show synchronous_standby_names')
for i in $(seq 1 60); do ssn=$(su 'show synchronous_standby_names'); [ "$ssn" != "$ssn0" ] && break; sleep 2; done
say INFO "AC1 synchronous_standby_names after fencing" "'$ssn' $(( $(date +%s) - fenced )) s after the fence"
t0=$(date +%s); r=$(pq payment payment_owner "$PW_OWNER" require "set statement_timeout='60s'; insert into spike_writes(id) values (-1) returning id" || true); t1=$(date +%s)
! echo "$r" | grep -q "canceling wait for synchronous replication"; check $? "AC1 with no standby the write did not need a cancelled sync wait (dataDurability: preferred)" "$(echo "$r" | tr '\n' ' ' | cut -c1-200) in $((t1-t0)) s"
took=$(( t1 - fenced ))
check "$([ $took -le 60 ]; echo $?)" "AC1 the degraded write committed within R4's 60 s of losing both standbys (T12)" "$took s from the fence"
r=$(pq payment payment_owner "$PW_OWNER" require "select count(*) from spike_writes where id = -1")   # R03
[ "$r" = 1 ]; check $? "AC1 the degraded write is committed (row present)" "rows with id -1: $r"
K -n data annotate cluster pg cnpg.io/fencedInstances- >/dev/null
for i in $(seq 1 60); do now=$(repl); echo "$now" | grep -q ":quorum" && break; sleep 3; done
echo "$now" | grep -q ":quorum"; check $? "AC1 after unfencing, a standby is synchronous again" "$now after $((i*3)) s"

# AC8 — WAL archived through the Barman Cloud plugin
pq payment payment_owner "$PW_OWNER" require "insert into spike_writes(id) values (-2)" >/dev/null; su "select pg_switch_wal()" >/dev/null
for i in $(seq 1 30); do n=$(K -n data exec deploy/s3 -- awslocal s3 ls s3://backups/ --recursive 2>/dev/null | grep -c "/wals/" || true); [ "$n" -gt 0 ] && break; sleep 2; done
[ "$n" -gt 0 ]; check $? "AC8 WAL reaches the object store through the plugin within 60 s" "$n WAL objects after $((i*2)) s"
r=$(K -n data get cluster pg -o jsonpath='{.status.conditions[?(@.type=="ContinuousArchiving")].status}')
check "$([ "$r" = True ]; echo $?)" "AC8 CNPG reports ContinuousArchiving True (T08)" "$r"
r=$(su 'show archive_timeout'); check "$([ "$r" = 1min ]; echo $?)" "AC8 archive_timeout is 60 s (R8; CNPG's default is 5 min) (T08)" "$r"

# AC2 — with a quorum standby, the primary pod is deleted during a commit loop
before=$(repl); echo "$before" | grep -q ":quorum"; check $? "AC2 precondition: a quorum standby before the kill" "$before"
W='end=$(( $(date +%s) + 75 )); i=0; while [ $(date +%s) -lt $end ]; do i=$((i+1));
  if psql "host=pg-rw.data.svc dbname=payment user=payment_owner sslmode=require connect_timeout=2" -qAtX -c "insert into spike_writes(id) values ($i)" >/dev/null 2>&1;
  then echo "ok $i $(date +%s.%N)"; else echo "err $i $(date +%s.%N)"; fi; done'
K -n data exec pgclient -- env PGPASSWORD="$PW_OWNER" sh -c "$W" > "$OUT/ac2-writer.txt" &
WRITER=$!
sleep 20; OLD=$(primary); K -n data delete pod "$OLD" --grace-period=0 --force >/dev/null 2>&1; killed=$(python3 -I -c "import time;print(time.time())")   # macOS date has no %N
wait $WRITER || true
for i in $(seq 1 60); do NEW=$(primary); [ -n "$NEW" ] && [ "$NEW" != "$OLD" ] && break; sleep 2; done
K -n data wait --for=condition=Ready cluster/pg --timeout=600s >/dev/null || true
pq payment payment_owner "$PW_OWNER" require "select id from spike_writes where id > 0 order by id" > "$OUT/ac2-present.txt"
r=$(python3 -I - "$OUT/ac2-writer.txt" "$OUT/ac2-present.txt" "$killed" <<'EOF'
import sys
rows=[l.split() for l in open(sys.argv[1]) if l.strip()]
ok=[(int(i),float(t)) for s,i,t in rows if s=="ok"]; err=sum(1 for r in rows if r[0]=="err")
present={int(l) for l in open(sys.argv[2]) if l.strip().isdigit()}
lost=[i for i,_ in ok if i not in present]
ts=[t for _,t in ok]; gaps=[(b-a,a) for a,b in zip(ts,ts[1:])]
if not gaps: print(f"1 no successful writes recorded ({len(ok)} ok, {err} failed)"); sys.exit()   # R04
g,at=max(gaps)
print(f"{len(lost)} {len(ok)} acknowledged, {err} failed attempts, {len(lost)} lost {lost[:5]}, longest write gap {g:.1f} s starting {at-float(sys.argv[3]):+.1f} s from the kill")
EOF
)
[ "${r%% *}" = 0 ]; check $? "AC2 primary deleted mid-loop: no acknowledged commit lost" "${r#* }; $OLD -> $NEW"
g=$(echo "$r" | sed -n 's/.*longest write gap \([0-9.]*\) s.*/\1/p')
check "$(python3 -I -c "import sys; sys.exit(0 if 0 < float('${g:-999}') <= 60 else 1)"; echo $?)" "AC2 writes fail for at most 60 s (R4) (T03)" "longest gap ${g:-?} s"

fi
# T10: the operator restarted (not starved): the cluster keeps serving and the operator comes back.
K -n cnpg-system delete pod -l app.kubernetes.io/name=cloudnative-pg --wait=false >/dev/null
pq payment payment_owner "$PW_OWNER" require "create table if not exists spike_writes (id bigint primary key, at timestamptz not null default now())" >/dev/null
r=$(pq payment payment_owner "$PW_OWNER" require "insert into spike_writes(id) values (-3) returning id")
K -n cnpg-system rollout status deploy/cnpg-controller-manager --timeout=180s >/dev/null; rc=$?
check "$([ "$r" = -3 ] && [ $rc = 0 ]; echo $?)" "T10 a write commits while the CNPG operator restarts, and the operator returns" "write '$r', rollout rc $rc"
# ---- phase B: shrink Postgres, then Kafka. Postgres keeps one instance for the payment image.
K -n data patch cluster pg --type merge -p '{"spec":{"instances":1,"postgresql":{"synchronous":null}}}' > "$OUT/phase-b-shrink.txt" 2>&1   # runs 5-6: rejected (sync number must be < instances), so 3 stayed
r=$(K -n data get cluster pg -o jsonpath='{.spec.instances} sync={.spec.postgresql.synchronous}')
check "$([ "$r" = "1 sync=" ]; echo $?)" "phase B: Postgres shrunk to one instance without sync (R15)" "$r; $(cat "$OUT/phase-b-shrink.txt")"
K -n data delete deploy/s3 >/dev/null 2>&1   # archiving will now fail; AC8 is done
sleep 20; K -n data wait --for=condition=Ready cluster/pg --timeout=600s >/dev/null
sed 's/namespace: myproject/namespace: data/' "$MAN/strimzi-$STRIMZI_VERSION.yaml" | K -n data apply --server-side -f - >/dev/null
K -n data wait --for=condition=Available deploy/strimzi-cluster-operator --timeout=300s >/dev/null
sub x "$HERE/kafka.yaml" | K apply -f - >/dev/null
K -n data wait --for=condition=Ready kafka/kafka --timeout=900s >/dev/null
K apply -f "$HERE/topics-users.yaml" >/dev/null
K -n data wait --for=condition=Ready kafkatopic --all --timeout=300s >/dev/null
K -n data wait --for=condition=Ready kafkauser --all --timeout=300s >/dev/null
sub x "$HERE/kafka-client.yaml" | K apply -f - >/dev/null
K -n data wait --for=condition=Ready pod/kafkaclient --timeout=300s >/dev/null
mem "phase B, Kafka ready (Postgres 1 instance)"
B=kafka-kafka-bootstrap.data.svc:9093
KC() { K -n data exec kafkaclient -- "$@"; }
KCP() { props >/dev/null 2>&1; KC "$@"; }   # properties first: /tmp is lost if the pod restarts
props() { KC bash -c 'for u in payment auth spike-admin noacl; do printf "security.protocol=SASL_SSL\nsasl.mechanism=SCRAM-SHA-512\nssl.truststore.type=PEM\nssl.truststore.location=/ca/ca.crt\nsasl.jaas.config=%s\nmax.block.ms=15000\nrequest.timeout.ms=10000\ndelivery.timeout.ms=20000\n" "$(cat /u/$u/sasl.jaas.config)" > /tmp/$u.properties; done
  sed "s/password=\"[^\"]*\"/password=\"wrong\"/" /tmp/payment.properties > /tmp/bad.properties'; }
props
send1() {  # send1 <user> <topic> -> success|error:<exception>
  KCP /opt/kafka/bin/kafka-verifiable-producer.sh --bootstrap-server $B --topic "$2" --max-messages 1 --acks -1 \
    --command-config "/tmp/$1.properties" 2>&1 | python3 -I -c '
import json,sys
for l in sys.stdin:
    try: e=json.loads(l)
    except ValueError: continue
    if e.get("name")=="producer_send_success": print("success"); break
    if e.get("name")=="producer_send_error": print("error:"+e.get("exception","?").split(".")[-1]); break
else: print("no-result")'
}

# AC5 — KRaft, three dual-role nodes, RF 3 / min ISR 2, SCRAM over TLS, ACLs both ways
# Strimzi 1.x is KRaft-only and no longer reports kafkaMetadataState; KRaft is shown by the controller role below.
r=$(K -n data get kafka kafka -o jsonpath='{.status.kafkaVersion} listeners={.status.listeners[*].name}')
[ "$r" = "$KAFKA_VERSION listeners=tls" ]; check $? "AC5 Kafka $KAFKA_VERSION, TLS listener only" "$r"
r=$(K -n data get kafkanodepool dual -o jsonpath='{.status.replicas} {.status.roles}')
check "$([ "$r" = '3 ["controller","broker"]' ]; echo $?)" "AC5 three dual-role nodes" "$r"
r=$(KCP /opt/kafka/bin/kafka-topics.sh --bootstrap-server $B --command-config /tmp/spike-admin.properties --describe --topic spike.loss 2>/dev/null | head -1)
echo "$r" | grep -q "ReplicationFactor: 3" && echo "$r" | grep -q "min.insync.replicas=2"; check $? "AC5 topic RF 3, min ISR 2" "$(echo "$r" | tr '\t' ' ' | cut -c1-160)"
for t in "payment payments.invoice.created success" "payment auth.email.requested error:TopicAuthorizationException" \
         "auth auth.email.requested success" "auth payments.invoice.created error:TopicAuthorizationException" \
         "bad payments.invoice.created error:SaslAuthenticationException"; do
  set -- $t; r=$(send1 "$1" "$2")
  check "$([ "$r" = "$3" ]; echo $?)" "AC5 user $1 producing to $2 -> $3" "$r"
done

consume1() {  # consume1 <user> <topic> -> authorization outcome
  KCP /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server $B --topic "$2" --from-beginning --max-messages 1 --timeout-ms 15000 \
    --command-config "/tmp/$1.properties" --group "$3" 2>&1 | grep -o "TopicAuthorizationException\|GroupAuthorizationException\|Processed a total of [0-9]* messages" | head -1
}
r=$(consume1 payment auth.email.requested payment-service); check "$(echo "$r" | grep -q TopicAuthorization; echo $?)" "AC5 payment consuming auth.email.requested is refused (R06)" "$r"
r=$(consume1 auth payments.invoice.created auth-spike); check "$(echo "$r" | grep -q TopicAuthorization; echo $?)" "AC5 auth consuming payments.invoice.created is refused (R06)" "$r"
r=$(consume1 payment payments.invoice.created payment-service); check "$(echo "$r" | grep -q TopicAuthorization; echo $?)" "AC5 payment cannot READ its own write-only topic (T05)" "$r"
r=$(consume1 payment chain.tx.seen payment-other); check "$(echo "$r" | grep -q GroupAuthorization; echo $?)" "AC5 payment is refused a consumer group it does not own (T06)" "$r"
for t in "noacl payments.invoice.created" "noacl auth.email.requested"; do set -- $t; r=$(send1 "$1" "$2")
  check "$([ "$r" = error:TopicAuthorizationException ]; echo $?)" "AC5 a valid SCRAM user with no ACLs cannot produce to $2 (T11)" "$r"; done
r=$(consume1 noacl chain.tx.seen noacl-group); check "$(echo "$r" | grep -q "Authorization"; echo $?)" "AC5 a valid SCRAM user with no ACLs cannot consume (T11)" "$r"
r=$(consume1 payment chain.tx.seen payment-service); check "$(echo "$r" | grep -q "Processed a total"; echo $?)" "AC5 payment may consume chain.tx.seen as its own group" "$r"
r=$(KC bash -c 'for p in 9092 9093; do (exec 3<>/dev/tcp/kafka-kafka-bootstrap.data.svc/$p) 2>/dev/null && echo "$p:open" || echo "$p:closed"; done' | tr '\n' ' ')
check "$([ "$r" = "9092:closed 9093:open " ]; echo $?)" "AC5 no plaintext listener: only the TLS port answers (R14)" "$r"

# AC7 — a broker deleted under a produce + consume loop
# Both loops run inside the pod (nohup, files in /tmp): in run 5 the kubectl exec streams dropped at the kill.
props; KC bash -c "sed 's/^delivery.timeout.ms=.*/delivery.timeout.ms=120000/' /tmp/spike-admin.properties > /tmp/loss.properties
  nohup /opt/kafka/bin/kafka-verifiable-consumer.sh --bootstrap-server $B --topic spike.loss --group-id s2-loss \
    --command-config /tmp/spike-admin.properties --reset-policy earliest --max-messages 3000 > /tmp/cons.jsonl 2>/tmp/cons.err &
  sleep 5
  nohup /opt/kafka/bin/kafka-verifiable-producer.sh --bootstrap-server $B --topic spike.loss --max-messages 3000 --throughput 50 \
    --acks -1 --command-config /tmp/loss.properties > /tmp/prod.jsonl 2>/tmp/prod.err &"
sleep 25; for t in 1 2 3 4 5; do LEADER=$(KCP /opt/kafka/bin/kafka-topics.sh --bootstrap-server $B --command-config /tmp/spike-admin.properties --describe --topic spike.loss 2>/dev/null | awk '/Partition: 0/{for(i=1;i<=NF;i++) if($i=="Leader:") print $(i+1)}'); [ -n "$LEADER" ] && break; sleep 2; done
[ -n "$LEADER" ]; check $? "AC7 the leader of spike.loss (one partition) is known before the kill (R01)" "leader node '$LEADER'"
VICTIM=kafka-dual-${LEADER:-unknown}   # node ids follow the pod ordinal
UID0=$(K -n data get pod "$VICTIM" -o jsonpath='{.metadata.uid}')
K -n data delete pod "$VICTIM" --grace-period=0 --force >/dev/null 2>&1; killed=$(python3 -I -c 'import time;print(int(time.time()*1000))')
for t in $(seq 1 20); do u=$(K -n data get pod "$VICTIM" -o jsonpath='{.metadata.uid}' 2>/dev/null); [ "$u" != "$UID0" ] && break; sleep 0.5; done
check "$([ "$u" != "$UID0" ]; echo $?)" "AC7 the victim pod is gone or replaced before the leadership poll (T13)" "uid ${UID0:0:8} -> ${u:0:8}"
# Run 8: read 5 minutes later, the restarted broker had its leadership back (preferred-leader election), so the
# lookup must be taken right after the kill.
for t in 1 2 3 4 5 6; do sleep 2; LEADER2=$(KCP /opt/kafka/bin/kafka-topics.sh --bootstrap-server $B --command-config /tmp/spike-admin.properties --describe --topic spike.loss 2>/dev/null | awk '/Partition: 0/{for(i=1;i<=NF;i++) if($i=="Leader:") print $(i+1)}'); [ -n "$LEADER2" ] && [ "$LEADER2" != "$LEADER" ] && break; done
for i in $(seq 1 60); do KC bash -c 'case "$(< /tmp/prod.jsonl)" in *shutdown_complete*) exit 0;; esac; exit 1' 2>/dev/null && break; sleep 5; done
sleep 30
for f in prod.jsonl prod.err cons.jsonl cons.err; do KC cat /tmp/$f > "$OUT/ac7-$f" 2>/dev/null; done
say INFO "AC7 client pod restarts (run 6: lost /tmp at the kill)" "$(K -n data get pod kafkaclient -o jsonpath='{.status.containerStatuses[0].restartCount} {.status.containerStatuses[0].lastState.terminated.reason}')"
cp "$OUT/ac7-prod.jsonl" "$OUT/ac7-producer.jsonl"; cp "$OUT/ac7-cons.jsonl" "$OUT/ac7-consumer.jsonl"
KCP /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server $B --topic spike.loss --from-beginning --timeout-ms 20000 \
  --command-config /tmp/spike-admin.properties --group s2-reread 2>"$OUT/ac7-topic.err" > "$OUT/ac7-topic.txt" || true
check "$([ -n "$LEADER2" ] && [ "$LEADER2" != "$LEADER" ]; echo $?)" "AC7 leadership moved off the killed broker (read within 12 s)" "leader $LEADER -> $LEADER2"
n=$(grep -c producer_send_error "$OUT/ac7-producer.jsonl" 2>/dev/null)
check "$([ "${n:-0}" -gt 0 ]; echo $?)" "AC7 the producer lost its own leader (send errors seen, then retried)" "$n send errors"
r=$(python3 -I - "$OUT/ac7-producer.jsonl" "$OUT/ac7-consumer.jsonl" "$OUT/ac7-topic.txt" "$killed" <<'EOF'
import json,sys
def ev(p):
    for l in open(p):
        try: yield json.loads(l)
        except ValueError: pass
pe=list(ev(sys.argv[1])); kill=int(sys.argv[4])
acked=[e for e in pe if e.get("name")=="producer_send_success"]; errs=[e for e in pe if e.get("name")=="producer_send_error"]
vals=set(e["value"] for e in acked)
topic=[l.strip() for l in open(sys.argv[3]) if l.strip()]
lost=sorted(vals-set(topic), key=int); dup=len(topic)-len(set(topic))
ts=sorted(e["timestamp"] for e in acked if "timestamp" in e)
stall=max(((b-a),a) for a,b in zip(ts,ts[1:])) if len(ts)>1 else (0,0)
ce=[e for e in ev(sys.argv[2]) if e.get("name")=="records_consumed"]
cts=sorted(e["timestamp"] for e in ce if "timestamp" in e and e["timestamp"]>=kill)
consumed=sum(e.get("count",0) for e in ce)
resume=(cts[0]-kill)/1000 if cts else -1
cg=max(((b-a)/1000) for a,b in zip(cts,cts[1:])) if len(cts)>1 else 0
print(f"{len(lost)} {len(acked)} acknowledged, {len(errs)} send errors, {len(lost)} lost {lost[:5]}, {dup} duplicates in the topic; "
      f"producer longest gap {stall[0]/1000:.1f} s at {(stall[1]-kill)/1000:+.1f} s from the kill; "
      f"consumer: {consumed} consumed, first batch {resume:.1f} s after the kill, longest gap after it {cg:.1f} s")
EOF
)
acked=$(echo "$r" | awk '{print $2}'); consumed=$(echo "$r" | sed -n 's/.*consumer: \([0-9]*\) consumed.*/\1/p')
[ "${r%% *}" = 0 ] && [ "${acked:-0}" -ge 2900 ] && [ "${consumed:-0}" -ge 2900 ]; check $? "AC7 broker $VICTIM (leader of partition 0) deleted: no acknowledged message lost" "${r#* }"
pg=$(echo "$r" | sed -n 's/.*producer longest gap \([0-9.]*\) s.*/\1/p'); cr=$(echo "$r" | sed -n 's/.*first batch \(-\{0,1\}[0-9.]*\) s after.*/\1/p'); cg=$(echo "$r" | sed -n 's/.*longest gap after it \([0-9.]*\) s.*/\1/p')
check "$(python3 -I -c "import sys; sys.exit(0 if float('${pg:-999}') <= 10 else 1)"; echo $?)" "AC7 producer stall <= 10 s (R5) (T02)" "${pg:-?} s"
check "$(python3 -I -c "import sys; r=float('${cr:-999}'); g=float('${cg:-999}'); sys.exit(0 if 0 <= r <= 30 and g <= 30 else 1)"; echo $?)" "AC7 consumer resumes within 30 s (R5) (T02)" "first batch ${cr:-?} s after the kill, longest gap ${cg:-?} s"
K -n data wait --for=condition=Ready kafka/kafka --timeout=600s >/dev/null || true

# AC6 — the real payment image over SASL_SSL and TLS Postgres, configured by environment variables only
K -n data create configmap payment-migrations --from-file="$ROOT/services/payment/src/main/resources/db/migration" \
  --dry-run=client -o yaml | K apply -f - >/dev/null
sub x "$HERE/payment.yaml" | awk '/^kind: Job/{p=1} /^---/{if(p) exit} p' | (echo "apiVersion: batch/v1"; cat) | K apply -f - >/dev/null
K -n data wait --for=condition=Complete job/migrate-payment --timeout=300s >/dev/null
check $? "AC6 Flyway migrates payment over TLS as the database owner" "$(K -n data logs job/migrate-payment | grep -i 'successfully applied\|up to date' | tail -1)"
r=$(pq payment payment_app "$PW_APP" require "select ssl::text||' '||version from pg_stat_ssl where pid=pg_backend_pid()" || true)
echo "$r" | grep -q "^true TLSv1.3"; check $? "AC4 after migration, payment_app reaches payment over TLS 1.3" "$r"
# R12: verify-full against CNPG's CA, mounted as a file; the hostname must match the server certificate.
r=$(K -n data exec pgclient -- env PGPASSWORD="$PW_APP" psql "host=pg-rw.data.svc dbname=payment user=payment_app sslmode=verify-full sslrootcert=/pg-ca/ca.crt" -qAtXc "select 'verified'" 2>&1 || true)
[ "$r" = verified ]; check $? "AC4 verify-full with the mounted CNPG CA succeeds for pg-rw.data.svc" "$(echo "$r" | tail -1 | cut -c1-160)"
r=$(K -n data exec pgclient -- env PGPASSWORD="$PW_APP" psql "host=pg-rw.data.svc dbname=payment user=payment_app sslmode=verify-full sslrootcert=system" -qAtXc "select 1" 2>&1 || true)
echo "$r" | grep -qi "certificate verify failed\|self-signed\|unable to get local issuer"; check $? "AC4 verify-full with the wrong CA is refused" "$(echo "$r" | grep -m1 -i error | cut -c1-160)"
probe() {  # probe <image-label> <aggregate id>
  sub "$1" "$HERE/payment.yaml" | awk 'f; /^---/{f=1}' | K apply -f - >/dev/null
  K -n data rollout status deploy/payment --timeout=300s >/dev/null || true
  for i in $(seq 1 100); do K -n data logs deploy/payment 2>/dev/null | grep -q "Started PaymentServiceApplication in " && break; sleep 3; done
  sleep 20   # let the listeners join
  mem "AC6 payment running ($1)"
  KCP /opt/kafka/bin/kafka-consumer-groups.sh --bootstrap-server $B --command-config /tmp/spike-admin.properties \
    --describe --group payment-service --members > "$OUT/ac6-members-$1.txt" 2>&1
  members=$(grep -c "consumer-payment-service" "$OUT/ac6-members-$1.txt" || true)
  pq payment payment_owner "$PW_OWNER" require "insert into payments.outbox(aggregate_type,aggregate_id,event_type,payload) values ('invoice','$2','invoice.created','{\"probe\":\"$2\"}')" >/dev/null
  for i in $(seq 1 20); do pub=$(pq payment payment_owner "$PW_OWNER" require "select coalesce(published_at::text,'') from payments.outbox where aggregate_id='$2'"); [ -n "$pub" ] && break; sleep 2; done
  K -n data logs deploy/payment > "$OUT/ac6-payment-${1#*:}.log" 2>&1 || true
  K -n data logs deploy/payment --previous > "$OUT/ac6-payment-${1#*:}-previous.log" 2>/dev/null || true
  say INFO "AC6 payment ($1) restarts / last termination" "$(K -n data get pods -l app=payment -o jsonpath='{range .items[*]}{.metadata.name} {.status.containerStatuses[0].restartCount} {.status.containerStatuses[0].lastState.terminated.reason}{"; "}{end}')" >&2
  say INFO "AC6 payment ($1) OutOfMemoryError lines" "$(cat "$OUT/ac6-payment-${1#*:}"*.log | grep -c OutOfMemoryError)" >&2   # stdout is probe's return value
  echo "$members|$pub"
}
r=$(probe payment-s2:asbuilt-$SHA s2-asbuilt); members=${r%%|*}; pub=${r#*|}
check "$([ "$members" -gt 0 ]; echo $?)" "AC6a payment as built: its consumers join over SASL_SSL from env alone" "$members member lines in group payment-service"
# T07: asserted, so a change that silently fixes (or re-breaks) the producer is noticed. PASS means L19 still conflicts.
check "$([ -z "$pub" ]; echo $?)" "AC6a payment as built: the outbox producer does NOT publish over SASL_SSL (expected; L19 vs R20)" "published_at '${pub}'"
if [ -z "$pub" ]; then say INFO "AC6a why" \
  "$(grep -m1 -o 'Failed to relay outbox event[^;]*\|Node -1 disconnected\|SaslAuthenticationException\|disconnected[^.]*' "$OUT/ac6-payment-asbuilt-$SHA.log" || echo 'published_at still null after 40 s')"; fi
r=$(probe payment-s2:fix-$SHA s2-fix); members=${r%%|*}; pub=${r#*|}
r=$(pq payment payment_app "$PW_APP" require "select count(*) filter (where s.ssl) || '/' || count(*) from pg_stat_activity a join pg_stat_ssl s using (pid) where a.usename = 'payment_app' and a.application_name like 'PostgreSQL JDBC%'")
check "$(echo "$r" | awk -F/ '{exit !($2 > 0 && $1 == $2)}'; echo $?)" "AC6b the payment pod's own Postgres sessions (DB_URL verify-full) are all TLS (T09)" "TLS sessions / JDBC sessions: $r"
r=$(grep -h "acks = " "$OUT"/ac6-payment-fix-$SHA*.log | sort -u | tr -d '\t' | tr '\n' ' ')
check "$([ "$r" = "acks = -1 " ]; echo $?)" "AC6b every payment producer uses acks=all (R05)" "$r"
check "$([ "$members" -gt 0 ]; echo $?)" "AC6b with the fix, the consumers still join" "$members member lines"
check "$([ -n "$pub" ]; echo $?)" "AC6b with the producer started from Spring's properties, the outbox publishes over SASL_SSL" "published_at '$pub'"
r=$(KCP /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server $B --topic payments.invoice.created --from-beginning --timeout-ms 15000 \
  --command-config /tmp/spike-admin.properties --group s2-ac6 --property print.key=true 2>"$OUT/ac6-topic.err" | grep -c "^s2-fix" || true)
check "$([ "$r" -ge 1 ]; echo $?)" "AC6b the event is on payments.invoice.created" "$r record(s) keyed s2-fix"

# ---- record
K get pods -A -o jsonpath='{range .items[*]}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u >> "$OUT/pins.txt"
fails=$(grep -c '^FAIL' "$OUT/results.txt" || true); passes=$(grep -c '^PASS' "$OUT/results.txt" || true)
echo "RESULT $passes PASS, $fails FAIL" | tee -a "$OUT/results.txt"
[ "$fails" = 0 ]
