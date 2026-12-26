# infra · S02 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | S2 — Data-layer capability proof |
| **Target** | `.ai/prompts/infra/S02/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-26 |

Adversarial review of the S2 brief before freeze. No redesign, no implementation.

---

## Findings

### S2-D01 — Dependency versions are ranges, not pinned (Medium)

- **Issue**: The brief says versions are the output, but the dependencies are listed as ranges (`CNPG 1.31.x`, `Strimzi 1.2.x / Kafka 4.3.x`). `agents.md` requires pinned versions, and a spike that starts from a range may measure behavior that changes with the next patch release.
- **Evidence**: `.ai/prompts/infra/S02/artifacts/02-task-implementation-brief.md:17-18`; `spec/infra/agents.md` ("Pin versions in the config file").
- **Recommended brief amendment**: Choose and state candidate pinned versions before running (e.g., CloudNativePG operator `1.31.0`, Strimzi operator `1.2.0`, Kafka image `4.3.0`). Record the exact digests in the drill record and `versions.yaml`.

### S2-D02 — L12 Barman Cloud plugin is not in scope despite being a locked decision (Medium)

- **Issue**: `L12` chooses the Barman Cloud plugin over the deprecated in-tree `barmanObjectStore`. The brief explicitly excludes Barman backups to S3 as "T20" and only mentions cert-manager "for the plugin's presence check only." It does not make the plugin presence or CRD availability an acceptance criterion.
- **Evidence**: `spec/infra/design.md:63-65` (L12); `.ai/prompts/infra/S02/artifacts/02-task-implementation-brief.md:10` (Out: Barman backups); `.ai/prompts/infra/S02/artifacts/00-repository-understanding.md:38-42` (1.31 last minor with native Barman Cloud; plugin needs CNPG ≥1.26 and cert-manager).
- **Recommended brief amendment**: Add an AC that installs the Barman Cloud plugin CRDs/cert-manager dependency and verifies the `BarmanObjectStore` (or equivalent plugin CR) can be created and reconciled at the chosen CNPG version. Record whether 1.31.x is required or if a later patch still ships the plugin.

### S2-D03 — AC2 does not define the replication state in which the primary is killed (High)

- **Issue**: R4 promises no committed transaction lost "while a standby was synchronous." AC2 says "deleting the primary pod promotes a standby; a writer committing in a loop loses no committed row." It does not say whether the test runs with one synchronous standby alive, with both standbys alive, or with none. If the primary is killed while no standby is synchronous (the degraded mode from AC1), committed transactions can be lost, and the test would incorrectly fail.
- **Evidence**: `spec/infra/requirements.md:16-17` (R4); `.ai/prompts/infra/S02/artifacts/01-specification-extraction.md:5-6` (R4 wording); `.ai/prompts/infra/S02/artifacts/01-specification-extraction.md:34-37` (AC2).
- **Recommended brief amendment**: Define AC2 preconditions explicitly: "with at least one synchronous standby active, kill the primary pod; record write gap and verify zero committed-row loss." Document that killing the primary while AC1's degraded mode holds is expected to risk loss and is not part of AC2.

### S2-D04 — AC1 conflates "both standbys stopped" with "no synchronous standby" without verifying sync behavior in normal state (Medium)

- **Issue**: AC1 must show one synchronous standby in normal state and none synchronous when both standbys are stopped. The brief only lists the two extremes; it does not say how to observe `pg_stat_replication.sync_state` or how long to wait after stopping standbys before declaring "none synchronous."
- **Evidence**: `.ai/prompts/infra/S02/artifacts/01-specification-extraction.md:34-35` (AC1).
- **Recommended brief amendment**: Add explicit measurement steps: query `pg_stat_replication` before and after; define a timeout; assert `sync_state = 'quorum'` for one replica in normal state and no row with `sync_state` set after both are stopped.

### S2-D05 — One topic is not enough to test ACL refusal (Medium)

- **Issue**: AC5 requires that a user's ACL refuses a topic it does not own. The brief says "one topic, two SCRAM users with ACLs." With only one topic, there is no unowned topic to attempt, so the ACL refusal cannot be demonstrated.
- **Evidence**: `.ai/prompts/infra/S02/artifacts/02-task-implementation-brief.md:9-10` (one topic, two users); `.ai/prompts/infra/S02/artifacts/01-specification-extraction.md:41-43` (AC5).
- **Recommended brief amendment**: Create at least two topics (e.g., `payments.foo` and `auth.foo`). Test that the payment user can produce/consume its own topic and is refused on the auth topic, and vice versa.

### S2-D06 — No consume loop is defined, so R5 "consumers resume" is not measured (Medium)

- **Issue**: R5 requires that consumers resume without losing an acknowledged message and within 30 s. The brief mentions "a writer loop, a produce loop" but does not define a consumer loop. AC7 only says "one broker deleted during a produce loop: no acknowledged message lost; stall recorded." Without a consumer, message loss on the consumer side and consumer resume time cannot be measured.
- **Evidence**: `spec/infra/requirements.md:18-19` (R5); `.ai/prompts/infra/S02/artifacts/01-specification-extraction.md:7-8` (R5); `.ai/prompts/infra/S02/artifacts/01-specification-extraction.md:45-46` (AC7).
- **Recommended brief amendment**: Add a continuous consumer loop committing offsets, running during the broker failure. Measure: (a) no duplicate processing beyond at-least-once, (b) consumer resume time ≤30 s, (c) no acknowledged message lost.

### S2-D07 — Payment image may require more topics than the spike creates (High)

- **Issue**: The brief plans "one topic" for Kafka, but the payment service's `EventTopics` references `payments.invoice.created`, `payments.payment.seen`, `payments.payment.finalized`, and `payments.receipt.issued`. Starting the real payment image with only one topic may crash-loop because it cannot subscribe to the topics it expects.
- **Evidence**: `.ai/prompts/infra/S02/artifacts/00-repository-understanding.md:10-12` (topics used); `.ai/prompts/infra/S02/artifacts/02-task-implementation-brief.md:10` (one topic).
- **Recommended brief amendment**: Either (a) create all topics the payment service expects and use them for the ACL/produce tests, or (b) start the payment image in a mode that disables its listeners (if supported), or (c) replace the real payment image with a minimal Spring Kafka client for AC6 and use it only to prove env-var-based SASL_SSL/SCRAM connectivity.

### S2-D08 — AC6 does not specify how Kafka truststore and SCRAM credentials reach the pod (Medium)

- **Issue**: L19 requires that Kafka TLS/SCRAM settings reach the service through environment variables only. The brief does not say how the Strimzi-generated SCRAM password and cluster CA certificate are injected. If the payment image needs a mounted truststore file or a `jaas.config` file, L19 is violated.
- **Evidence**: `spec/infra/design.md:86-90` (L19); `.ai/prompts/infra/S02/artifacts/02-task-implementation-brief.md:42-43` (open question on payment image).
- **Recommended brief amendment**: List the exact environment variables to set (e.g., `SPRING_KAFKA_BOOTSTRAP_SERVERS`, `SPRING_KAFKA_PROPERTIES_SECURITY_PROTOCOL=SASL_SSL`, `SPRING_KAFKA_PROPERTIES_SASL_MECHANISM=SCRAM-SHA-512`, `SPRING_KAFKA_PROPERTIES_SASL_JAAS_CONFIG`, `SPRING_KAFKA_PROPERTIES_SSL_TRUSTSTORE_CERTIFICATES`, `SPRING_KAFKA_PROPERTIES_SSL_TRUSTSTORE_TYPE=PEM`). State that Secrets are referenced via `env.valueFrom.secretKeyRef` so the values still arrive as environment variables.

### S2-D09 — AC4 "role per service" is not tested if only the payment role is created (Medium)

- **Issue**: The brief uses the payment image as the real client. AC4 says a role per service works. Creating only a `payment` database/role proves one role, not the per-service isolation the spec requires.
- **Evidence**: `spec/infra/requirements.md:58-60` (R20: Postgres TLS with one role per service); `.ai/prompts/infra/S02/artifacts/01-specification-extraction.md:40-41` (AC4).
- **Recommended brief amendment**: Create at least two databases/roles (e.g., `payment_app` and `auth_app`) and verify that each role can connect to its own database over TLS and cannot connect to the other's database. This proves the per-service role model.

### S2-D10 — Memory sizing for one kind node is unspecified and likely too tight (Medium)

- **Issue**: The constraint is one kind node with ~3.5 GiB free, running CNPG 3 instances, Strimzi 3 dual-role nodes, the payment image, cert-manager, and the two operators. The brief says "instances sized down" but gives no numbers. If the spike OOMs, the result is a false negative.
- **Evidence**: `.ai/prompts/infra/S02/artifacts/02-task-implementation-brief.md:38-39`; `.ai/prompts/infra/S02/artifacts/00-repository-understanding.md:51-52` (unknown idle memory).
- **Recommended brief amendment**: Set explicit small requests/limits in the manifests (e.g., CNPG 256 MiB/instance, Kafka 512 MiB/node) and calculate the total before the run. Add an AC that records actual idle memory and a fallback to reduce replicas if the total exceeds the budget.

### S2-D11 — AC3 isolation check is only a spec-render check, not a live test (Low)

- **Issue**: AC3 says "the isolation check is enabled in the rendered instance spec." The actual behavior of the isolation check (stopping an isolated primary) is R47 and deferred. This is acceptable, but the brief should make clear that S2 does not prove the check works, only that it is configured.
- **Evidence**: `.ai/prompts/infra/S02/artifacts/01-specification-extraction.md:38-39` (AC3); `spec/infra/design.md:36-38` (L7 isolation check).
- **Recommended brief amendment**: Keep AC3 as a static render check, but add a note that a live partition test is planned for R47/T23 drills.

### S2-D12 — No explicit Postgres TLS mode (`sslmode`) is chosen (Low)

- **Issue**: AC4 says Postgres connections require TLS. The payment service's `DB_URL` default has no `sslmode`. The brief does not specify whether to use `require`, `verify-ca`, or `verify-full`. Each mode has different certificate requirements; `verify-full` needs the CNPG CA cert, which may not be deliverable by environment variable alone.
- **Evidence**: `.ai/prompts/infra/S02/artifacts/00-repository-understanding.md:27-28` (no `sslmode` in services); `.ai/prompts/infra/S02/artifacts/01-specification-extraction.md:40-41` (AC4).
- **Recommended brief amendment**: Choose `sslmode=require` for the spike (proves TLS is enforced) and record whether `verify-full` is feasible with env-only configuration. If `verify-full` is required, document the certificate injection mechanism.

### S2-D13 — No handoff rule for what happens if AC6 fails (Medium)

- **Issue**: The open question says "If the payment image cannot reach SASL_SSL Kafka from environment variables alone, L19 needs the owner." But the brief does not make this a structured outcome. If AC6 fails, the spike could be misinterpreted as a failure of Strimzi rather than a needed spec/service change.
- **Evidence**: `.ai/prompts/infra/S02/artifacts/02-task-implementation-brief.md:42-43`.
- **Recommended brief amendment**: Add an explicit AC6-failure mode: record the exact missing property or file, classify it as "L19 amendment required," and stop before T17.

### S2-D14 — The brief does not say how to build/load the payment image into kind (Low)

- **Issue**: AC6 depends on the payment image. The brief lists "payment image built locally (arm64)" as a dependency but gives no build or kind-load step. On a fresh checkout the spike cannot run.
- **Evidence**: `.ai/prompts/infra/S02/artifacts/02-task-implementation-brief.md:18`.
- **Recommended brief amendment**: Add a pre-run step: `docker build -f services/payment/Dockerfile -t payment-service:s2 .` and `kind load docker-image payment-service:s2 --name s2-data` (or build directly in kind). Pin the base images by digest.

### S2-D15 — Strimzi/Kafka version in TIB does not match `tasks.md` wording (Low)

- **Issue**: `spec/infra/tasks.md:14-15` says "Strimzi ≥ 0.46 KRaft," while the brief says "Strimzi 1.2.x / Kafka 4.3.x." The versions are not contradictory, but the brief should align its wording with the task statement and justify the jump from "≥0.46" to "1.2.x."
- **Evidence**: `spec/infra/tasks.md:14-15`; `.ai/prompts/infra/S02/artifacts/02-task-implementation-brief.md:17-18`.
- **Recommended brief amendment**: State that the spike pins the newest stable line that supports KRaft-only operation and Kafka 4.3.x, and reference the measured release notes.

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated by the brief. The central open question is whether the real payment image can connect to SASL_SSL Kafka and TLS Postgres from environment variables alone; the brief correctly surfaces this as an owner decision.
