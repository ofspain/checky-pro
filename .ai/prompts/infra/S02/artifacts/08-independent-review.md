# infra · S02 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | S2 — Data-layer capability proof |
| **Reviewed** | `infra/platform/spikes/s2-data/*`, `.ai/prompts/infra/S02/artifacts/06-implementation-notes.md`, `.ai/prompts/infra/S02/artifacts/07-self-review.md`, `infra/platform/drills/2026-12-26-s2-data.md` |
| **Date** | 2026-12-26 |

Fresh, adversarial review of the completed S2 implementation. No code changes proposed.

---

## Findings

### S2-R01 — AC7 may kill the wrong broker because the leader lookup has no guard (Medium)

- **Issue**: `run.sh:227-228` extracts the leader of partition 0 from `kafka-topics --describe`. If the command fails or returns no leader (e.g., during a transient metadata blip), `LEADER` is empty and `VICTIM` defaults to `kafka-dual-0`. The test then claims to have killed the leader of partition 0 but may not have, weakening the no-loss/stall measurement.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:227-229`; `infra/platform/drills/2026-12-26-s2-data.md:19` ("producer logged no leader error — the sticky partitioner was likely writing elsewhere").
- **Recommendation**: Fail the run if `LEADER` is empty, or retry the describe until a leader is returned. Record the actual broker ID killed.
- **Confidence**: High.

### S2-R02 — AC7 does not force the producer to write to the victim partition (Medium)

- **Issue**: The producer uses the default sticky partitioner over three partitions. Most messages may never be routed to the broker that is killed, so the test does not measure producer stall on the loss of the producer's own leader. The drill record already notes this as a limitation.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:225-226` (verifiable producer, no key); `infra/platform/drills/2026-12-26-s2-data.md:19`.
- **Recommendation**: Either produce keyed messages to partition 0 (so the victim is the active leader) or target each broker in turn and aggregate the per-broker stalls. Until then, do not report a producer-stall figure for the killed leader.
- **Confidence**: High.

### S2-R03 — `AC1` degraded-write check is weakly asserted (Medium)

- **Issue**: The check that a write succeeds with no standby depends on the last line of `psql` output being `-1` and the absence of a "canceling wait" warning. If `psql` prints `-1` but the insert actually failed, or if a different error is masked, the check can pass incorrectly.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:134-135`.
- **Recommendation**: After the insert, query `spike_writes` for `id = -1` and assert the row exists. Separate the "no cancel" check from the "row committed" check.
- **Confidence**: Medium.

### S2-R04 — AC2 analysis script crashes if the writer produced no "ok" rows (Low)

- **Issue**: `run.sh:158-166` runs a Python script that calls `max(gaps)` on the list of successful write timestamps. If the writer failed immediately (no `ok` rows), `gaps` is empty and `max()` raises `ValueError`. The resulting empty `r` makes the check fail, but the failure reason is opaque.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:164`.
- **Recommendation**: Guard the `max()` call with a default, or emit a clear message like "no successful writes recorded" when the list is empty.
- **Confidence**: Medium.

### S2-R05 — AC6 does not verify `acks=all` for the payment producer (Medium)

- **Issue**: R5 assumes `acks=all`, and the repository understanding flagged that services set no explicit `acks`. The spike proves the producer publishes over SASL_SSL but does not inspect the producer config to confirm `acks=all`/`acks=-1`.
- **Evidence**: `.ai/prompts/infra/S02/artifacts/00-repository-understanding.md:49-50`; `infra/platform/spikes/s2-data/run.sh:273-300`.
- **Recommendation**: Parse the payment logs (or a `kafka-verifiable-producer` config dump) for `acks=-1` and fail AC6 if another value is used. Record the actual value.
- **Confidence**: High.

### S2-R06 — AC5 only tests produce-side ACL refusal, not consume-side (Low)

- **Issue**: The ACL tests verify that `payment` cannot produce to `auth.*` and `auth` cannot produce to `payments.*`. They do not verify that a user cannot consume from a topic it does not own, which is also part of R20's per-service isolation.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:212-217`.
- **Recommendation**: Add a consume attempt (e.g., `payment` consuming `auth.email.requested`) and assert `TopicAuthorizationException`.
- **Confidence**: Medium.

### S2-R07 — Public container images in manifests are pinned by tag, not digest (Low)

- **Issue**: `versions.env` pins operator versions, but the Kubernetes manifests use mutable tags for Strimzi Kafka image (`KAFKA_IMAGE=quay.io/strimzi/kafka:$STRIMZI_VERSION-kafka-$KAFKA_VERSION`), LocalStack (`3.8`), and Flyway (`11.7.2-alpine`). `agents.md` requires pinned versions.
- **Evidence**: `infra/platform/spikes/s2-data/versions.env:10-11`; `infra/platform/spikes/s2-data/kafka-client.yaml:8`; `infra/platform/spikes/s2-data/s3-client.yaml:12`; `infra/platform/spikes/s2-data/payment.yaml:13`.
- **Recommendation**: Resolve the runtime digests in `pins.txt` and copy them back into the source manifests, or use a digest variable in `versions.env` that `sub()` substitutes.
- **Confidence**: High.

### S2-R08 — The default `NODE_MEM=3600m` is below the measured requirement (Medium)

- **Issue**: The script defaults the kind node to 3600 MiB, but the drill record recommends `NODE_MEM=6500m` and notes that run 4 thrashed at the lower bound. A user running with the default is likely to hit OOM and false negatives.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:12`; `infra/platform/drills/2026-12-26-s2-data.md:6-7`.
- **Recommendation**: Change the default to `6500m` (or the smallest measured successful value) and document that the local stack must be stopped first.
- **Confidence**: High.

### S2-R09 — Fetching manifests from the network is not retried on corrupt/partial files (Low)

- **Issue**: `fetch()` skips a file if it exists and is non-empty. If a previous run left a truncated or corrupt manifest, the spike will fail on apply without re-downloading.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:34` (`[ -s "$MAN/$1" ] || curl ...`).
- **Recommendation**: Validate each fetched manifest with `kubectl --dry-run=client` or compute a checksum, or delete cached manifests older than the run date at the start.
- **Confidence**: Medium.

### S2-R10 — `payment-producer-fix.patch` is an unused dead file (Low)

- **Issue**: The actual producer fix is applied by `apply-producer-fix.py` in a throwaway worktree. `payment-producer-fix.patch` contains only a diff header and is not referenced by `run.sh`.
- **Evidence**: `infra/platform/spikes/s2-data/payment-producer-fix.patch`; `infra/platform/spikes/s2-data/run.sh:42-48`.
- **Recommendation**: Remove `payment-producer-fix.patch` or replace it with a working patch and a test that applies it.
- **Confidence**: High.

### S2-R11 — The payment image build can silently reuse stale local images (Low)

- **Issue**: `run.sh:42` only rebuilds `payment-s2:asbuilt` and `payment-s2:fix` if they are not present locally. An image left from an earlier run or a different commit will be reused, but `pins.txt` records the current HEAD, creating a misleading audit trail.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:42-49`.
- **Recommendation**: Add a `--rebuild` flag, or always build and tag with the current HEAD short SHA, or record the image ID and the HEAD it was built from and warn if they mismatch.
- **Confidence**: Medium.

### S2-R12 — AC4 `verify-full` INFO check is not a hard assertion (Low)

- **Issue**: The test records that `verify-full` needs a root-certificate file as INFO. This is a design-level finding (L19 / R20) that affects how production will mount the CA. Leaving it as INFO means the spike does not enforce a decision before T17.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:110-111`; `infra/platform/drills/2026-12-26-s2-data.md:16`.
- **Recommendation**: Decide whether `sslmode=require` is acceptable for production or whether a CA file must be mounted. If the latter, add a failing check until the mount mechanism is designed; if the former, record the accepted trade-off explicitly in the handoff.
- **Confidence**: Medium.

### S2-R13 — `kafka-client.yaml` has no readiness/liveness probe (Low)

- **Issue**: The `kafkaclient` pod is waited on with `kubectl wait --for=condition=Ready pod/kafkaclient`, which succeeds as soon as the container starts, before the Kafka CLI tools are usable. If the pod crash-loops on a missing secret, the wait may still report Ready transiently.
- **Evidence**: `infra/platform/spikes/s2-data/kafka-client.yaml`.
- **Recommendation**: Add an `exec` readiness probe that runs `kafka-broker-api-versions.sh --bootstrap-server ... --command-config /tmp/spike-admin.properties` once the properties are created, or at least verify the secrets exist before declaring the pod ready.
- **Confidence**: Low.

### S2-R14 — No check that a PLAINTEXT connection to Kafka is refused (Low)

- **Issue**: R20 requires SCRAM-SHA-512 over TLS. AC5 verifies the TLS listener exists and SCRAM works, but it does not verify that a PLAINTEXT connection attempt is rejected.
- **Evidence**: `infra/platform/spikes/s2-data/kafka.yaml:21` (only `tls` listener); `infra/platform/spikes/s2-data/run.sh:204-217`.
- **Recommended test**: Add a check that produces without SASL/SSL to the same bootstrap and receives an authentication or protocol error.
- **Confidence**: Low.

### S2-R15 — Phase-B Postgres shrink error is silently ignored (Low)

- **Issue**: `run.sh:173` patches the CNPG cluster to one instance and drops synchronous replication. If the patch is rejected (as it was in runs 5–6 because `number` must be < `instances`), the error goes to `phase-b-shrink.txt` and execution continues. The run may then carry three Postgres instances into the Kafka phase, increasing memory pressure.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:173`; `infra/platform/drills/2026-12-26-s2-data.md:34-36`.
- **Recommendation**: After the patch, assert that the cluster spec reports `instances: 1` and `synchronous: null`, or restructure the patch so the synchronous field is removed before scaling down.
- **Confidence**: Medium.

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The main spec-level tensions are correctly handed off to the owner in the drill record:

- Write stall of ~21–25 s on Postgres standby/primary loss vs R5's 10 s producer budget.
- L19 vs the producer fix required for SASL_SSL.
- CNPG operator sizing/priority for production.
