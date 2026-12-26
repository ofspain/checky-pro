# infra · S02 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | S2 — Data-layer capability proof |
| **Reviewed** | `.ai/prompts/infra/S02/artifacts/10-test-generation.md`, `infra/platform/spikes/s2-data/run.sh`, `infra/platform/spikes/s2-data/topics-users.yaml`, `infra/platform/spikes/s2-data/payment.yaml` |
| **Date** | 2026-12-26 |

Review of the S2 spike tests against the frozen acceptance criteria. No code changes proposed.

---

## Gaps

### S2-T01 — AC7 leadership-moved fix is unverified (High)

- **Why it matters**: Phase 10 reports run 8 ended **38 PASS, 1 FAIL**: the AC7 "leadership moved" check read stale metadata 5 minutes after the kill. The check was fixed in `run.sh` (read immediately after the kill), but the corrected script has not been rerun end-to-end. A test review cannot treat an un-rerun fix as passing evidence.
- **Suggested test**: Rerun the full spike and confirm `AC7 leadership moved off the killed broker` passes.
- **Evidence**: `.ai/prompts/infra/S02/artifacts/10-test-generation.md:5-7`; `infra/platform/spikes/s2-data/run.sh:249-257`.

### S2-T02 — AC7 does not assert R5's producer-stall and consumer-resume targets (Medium)

- **Why it matters**: R5 requires producer p99 stall ≤10 s and consumer resume ≤30 s. AC7 records both values as INFO but only fails on message loss or low counts. A run with a 60 s stall would still PASS.
- **Suggested test**: Add PASS/FAIL thresholds for `producer longest gap ≤10 s` and `consumer first batch after kill ≤30 s`, or explicitly mark them as INFO-only while the owner decides whether R5 applies to Kafka only.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:260-285`; `spec/infra/requirements.md:18-19` (R5).

### S2-T03 — AC2 does not assert R4's 60-second write-failure target (Medium)

- **Why it matters**: R4 says writes fail for at most 60 seconds when the Postgres primary fails. AC2 records the longest write gap but does not fail if it exceeds 60 s. The measured gaps were ~21–23 s, but without an assertion the spec target is not enforced by the spike.
- **Suggested test**: Add an assertion `longest_write_gap ≤ 60` to AC2, or document in the handoff that the 60 s target is a service-level retry bound and the spike only measures the raw Postgres gap.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:160-173`; `spec/infra/requirements.md:16-17` (R4).

### S2-T04 — AC6 only tests payment; auth/crypto producers are assumed identical (Medium)

- **Why it matters**: L19 applies to every service, and the repository understanding shows auth and crypto use the same hand-rolled `KafkaProducerConfig` pattern that ignored `spring.kafka.*`. The spike proves payment needs the fix, but it does not prove auth/crypto would pass the same env-only SASL_SSL probe.
- **Suggested test**: Add a handoff rule that T03 must apply the same producer fix to auth and crypto, or extend AC6 to run the same probe on the auth and crypto images (even a minimal startup probe that checks their consumers join).
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:301-330`; `.ai/prompts/infra/S02/artifacts/00-repository-understanding.md:25-30`.

### S2-T05 — AC5 does not test Read denial on a user's own topic (Low)

- **Why it matters**: The payment user has `Write, Describe` on `payments.*` but no `Read`. A consumer running as payment on `payments.invoice.created` should be refused. The current tests only check cross-service produce and consume; they miss this intra-service permission direction.
- **Suggested test**: Add `consume1 payment payments.invoice.created payment-service` and assert `TopicAuthorizationException`.
- **Evidence**: `infra/platform/spikes/s2-data/topics-users.yaml:60-62`; `infra/platform/spikes/s2-data/run.sh:225-231`.

### S2-T06 — AC5 does not test group-name authorization (Low)

- **Why it matters**: The payment user has `Read` only on group `payment-service`. If a misconfigured pod uses a different group name, it should be denied. The current consume tests reuse the allowed group name.
- **Suggested test**: Consume as `payment` with group `payment-other` and assert `GroupAuthorizationException`.
- **Evidence**: `infra/platform/spikes/s2-data/topics-users.yaml:62`; `infra/platform/spikes/s2-data/run.sh:225-231`.

### S2-T07 — AC6 as-built failure is not asserted (Low)

- **Why it matters**: AC6a is intended to show the as-built image cannot publish over SASL_SSL. The test only asserts that consumers join; it records the producer failure as INFO. If a future change accidentally fixes the producer, the run would still pass and the L19 amendment could be missed.
- **Suggested test**: Make the as-built producer non-publication an assertion: FAIL AC6a if `published_at` is non-null, with a comment that the failure is expected and means L19 still holds.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:318-322`.

### S2-T08 — AC8 does not verify `archive_timeout` or the archiving condition (Low)

- **Why it matters**: R8 requires WAL archived within 5 minutes with `archive_timeout` 60 s. AC8 only counts WAL objects in S3 within 60 s. It does not confirm the timeout is configured to 60 s or that CNPG reports `ContinuousArchiving=True`.
- **Suggested test**: Assert `show archive_timeout` returns `60s` and assert the cluster condition `ContinuousArchiving` is `True`.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:142-146`; `spec/infra/requirements.md:27-28` (R8).

### S2-T09 — No test that the payment pod's verify-full Postgres connection works from inside the pod (Low)

- **Why it matters**: AC4 tests verify-full from the `pgclient` pod. AC6 only proves the payment pod starts. It does not explicitly query Postgres from the payment pod with `sslmode=verify-full` and a mounted CA.
- **Suggested test**: Exec into the running payment pod and run a TLS query, or add a liveness/readiness probe that does so and logs the SSL version.
- **Evidence**: `infra/platform/spikes/s2-data/payment.yaml:36-52`; `infra/platform/spikes/s2-data/run.sh:297-300`.

### S2-T10 — No test for CNPG operator recovery after its own restart (Low)

- **Why it matters**: Run 4 showed that a starved CNPG operator can fail to promote a primary. The final script gives the operator 1 CPU / 512 Mi, but it does not verify that the cluster survives an operator restart or that failover still works with the sized operator.
- **Suggested test**: After the cluster is healthy, delete the CNPG operator pod and confirm the cluster remains Ready; or add this as a drill in T16/T23.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:64-72`, `run.sh:147-157`; `infra/platform/drills/2026-12-26-s2-data.md:31-33`.

### S2-T11 — AC5 does not test a valid SCRAM user with no ACLs (Low)

- **Why it matters**: The `bad` user test only uses a wrong password. A user with a valid SCRAM credential but no ACLs should be denied on every topic/group.
- **Suggested test**: Create a `noacl` KafkaUser and verify produce and consume both return authorization errors.
- **Evidence**: `infra/platform/spikes/s2-data/topics-users.yaml:75-85`; `infra/platform/spikes/s2-data/run.sh:218-223`.

### S2-T12 — AC1 does not assert a target for how long writes stall with no standby (Low)

- **Why it matters**: AC1 measures that `synchronous_standby_names` is rewritten 21–25 s after fencing and that a write then commits. There is no pass/fail target for this delay; it is recorded as INFO. If a regression made it 5 minutes, the spike would still PASS.
- **Suggested test**: Add an assertion that the degraded write commits within a bounded time (e.g., 60 s from fencing), or document that this value is for T16 sizing and not a spec target.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:130-137`; `infra/platform/drills/2026-12-26-s2-data.md:13`.

### S2-T13 — AC7 does not verify the killed broker pod is actually gone before checking leadership move (Low)

- **Why it matters**: The script kills the pod and immediately polls for leadership change. With `--grace-period=0 --force` the pod should be gone quickly, but a race could cause the leadership-move check to run while the old leader is still terminating.
- **Suggested test**: Wait until `kubectl get pod $VICTIM` returns NotFound before starting the leadership-move poll.
- **Evidence**: `infra/platform/spikes/s2-data/run.sh:246-249`.

---

## Coverage summary

| AC | Coverage | Notes |
|---|---|---|
| AC1 / R4 quorum & degraded writes | Good | Could add a time bound |
| AC2 / R4 primary kill | Good | Add ≤60 s assertion |
| AC3 / L7 isolation check | Good | Render-only, as planned |
| AC4 / R20 TLS & roles | Good | Add payment-pod verify-full probe |
| AC5 / R20 KRaft + SCRAM + ACLs | Good | Add Read-on-own-topic and group-name tests |
| AC6 / L19 payment env-only | Good | Extend to auth/crypto in handoff |
| AC7 / R5 broker kill | Partial | Fix unverified; add stall/resume assertions |
| AC8 / R8 WAL archive | Good | Add archive_timeout assertion |
| AC9 memory & pins | Good | Recorded |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The most important open item is **T01**: the AC7 fix must be re-run before the spike is signed off.
