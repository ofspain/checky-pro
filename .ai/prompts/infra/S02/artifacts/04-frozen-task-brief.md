<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# infra · S02 · Phase 4 — Frozen Brief

**Frozen on the defaults** (owner practice). One finding made while checking the review goes to the owner after the
run, with measurements: **L19 cannot hold for Kafka producers** (§2).

## 1 · Kimi's findings (03-design-challenge.md), each checked

| ID | Verdict | Amendment |
|---|---|---|
| D01 ranges | **Accepted** | candidate pins stated before the run: CloudNativePG **1.31.0** (released 2026-12-10), Barman Cloud plugin and cert-manager at their newest releases, Strimzi **1.2.0**, Kafka **4.3.1** (images listed in the 1.2.0 release); exact versions and digests recorded after |
| D02 plugin out of scope | **Accepted** | the plugin and cert-manager are installed; an `ObjectStore` points at a MinIO in the cluster; the CNPG cluster archives WAL through the plugin and a WAL file is seen in the bucket within 60 s of a forced switch (R8's mechanism; retention and base backups stay T20) |
| D03 kill state | **Accepted** | AC2 precondition: `pg_stat_replication` shows one row `sync_state = quorum` before the kill; the degraded case is AC1's alone |
| D04 sync measurement | **Accepted** | AC1 queries `pg_stat_replication` before and after stopping both standbys, waiting up to 60 s |
| D05 one topic | **Accepted** | topics `payments.*` and `auth.*` (below); payment's user is refused on `auth.email.requested`, and vice versa |
| D06 no consumer | **Accepted** | AC7 runs a producer and a committing consumer; measured: acknowledged ≤ consumed (no loss), duplicates counted, consumer resume time |
| D07 payment's topics | **Accepted (a)** | every topic payment produces (`payments.invoice.created`, `payments.payment.seen`, `payments.payment.finalized`, `payments.receipt.issued`) or consumes (`chain.tx.seen/confirmed/finalized/reorged`) exists as a `KafkaTopic`; payment's ACLs: write on `payments.*`, read on `chain.*`, its group `payment-service` |
| D08 env vars | **Accepted, and checked against the code — see §2** | env: `KAFKA_BOOTSTRAP_SERVERS`, `SPRING_KAFKA_SECURITY_PROTOCOL=SASL_SSL`, `SPRING_KAFKA_PROPERTIES_SASL_MECHANISM=SCRAM-SHA-512`, `SPRING_KAFKA_PROPERTIES_SASL_JAAS_CONFIG`, `SPRING_KAFKA_SSL_TRUST_STORE_TYPE=PEM`, `SPRING_KAFKA_SSL_TRUST_STORE_CERTIFICATES` (the Strimzi cluster CA, PEM, as a value), each from `secretKeyRef` |
| D09 one role | **Accepted** | databases `payment` and `auth` with roles `payment_app` and `auth_app`; each connects to its own over TLS and is refused on the other's |
| D10 memory | **Accepted** | explicit sizes and two phases so the peak fits beside the local stack (3.85 GiB used of 7.75 GiB, measured): **phase A** CNPG (3 × 256 MiB) + plugin + cert-manager + MinIO; **phase B** CNPG reduced to 1 instance, Strimzi (3 × 640 MiB, heap 256 MiB), payment (768 MiB). Idle memory recorded per pod |
| D11 isolation | **Accepted** | AC3 is a render check only; live partition is R47 |
| D12 sslmode | **Accepted** | `sslmode=require` for the spike; whether `verify-full` works from env alone (pgjdbc reads `sslrootcert` as a **file path**) is recorded |
| D13 AC6 failure | **Accepted** | AC6 records the exact missing property and classifies it "L19 amendment required"; T17 does not start until the owner decides |
| D14 image | **Accepted** | the local stack's `themistra-local-payment:latest` (arm64, built today from this branch) loaded with `kind load docker-image`; its image ID recorded |
| D15 wording | **Accepted** | tasks.md says "Strimzi ≥ 0.46"; 1.2.0 is the newest release, KRaft-only, `v1` API only (measured from its release page) |

## 2 · Found while checking D08: producers ignore Spring Boot's Kafka settings

auth, crypto and payment each define their own `KafkaProducerConfig`. Each builds the producer from a bare map:
bootstrap servers, serializers, `acks=all`, idempotence (`services/payment/.../events/KafkaProducerConfig.java`;
auth and crypto the same, lines 27–37). None of `spring.kafka.security.*`, `spring.kafka.ssl.*` or
`spring.kafka.properties.*` reaches it. **So no environment variable can make these producers use SASL_SSL: R20
(SCRAM over TLS) and L19 (no service change) cannot both hold.** Consumers are Spring Boot's auto-configured ones
and should honour the settings.

Good news in the same files: `acks=all` and idempotence are explicit, so R5's assumption holds.

The spike therefore measures: **AC6a** the payment image as built (expected: consumer connects, producer cannot);
**AC6b** the same image with a scratch fix (the producer map started from Spring Boot's producer properties, then
the four explicit settings) built in a throwaway worktree, never committed — to show the owner that the fix works.

## 3 · Frozen acceptance criteria

- **AC1** quorum sync: one `quorum` row normally; both standbys stopped → writes still succeed, no sync row.
- **AC2** with one `quorum` standby: primary pod deleted during a commit loop → promotion, zero committed rows lost,
  write gap recorded.
- **AC3** isolation check rendered on (static).
- **AC4** TLS-only Postgres (`hostssl`); `payment_app` and `auth_app` each on their own database only.
- **AC5** Strimzi KRaft 3 dual-role nodes; RF 3, min ISR 2; SCRAM-SHA-512 over TLS; cross-ACL refusals both ways.
- **AC6a / AC6b** as §2.
- **AC7** broker deleted under a produce + consume loop: no acknowledged message lost, duplicates counted, producer
  stall and consumer resume times recorded (targets R5: ≤ 10 s, ≤ 30 s).
- **AC8** WAL through the Barman Cloud plugin reaches MinIO within 60 s of a switch.
- **AC9** idle memory per pod, versions and digests in `infra/platform/config/versions.yaml` and the drill record.
