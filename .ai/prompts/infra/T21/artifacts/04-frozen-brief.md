# infra · T21 · Phase 4 — Frozen Brief

Frozen on the recommended defaults. Kimi's phase-3 findings were checked against the source.

## Kimi's phase 3: verdicts

| # | Verdict | Note |
|---|---|---|
| 1 operator sizing "from S2" | **Partly wrong; accept the key** | 02 claimed no S2 Strimzi figure; it named config keys. Accepted: `data.kafka.operator_memory_mib`, `operator_cpu_request`, initial values checked in the kind run (D10) |
| 2 PriorityClass ordering | **Accept** | D03 |
| 3 cluster `IdempotentWrite` | **Reject, measured** | KIP-679 (Kafka 3.0+): Write on a topic allows idempotent produce. S2's `payment` user had topic Write + Describe only, produced with `enable.idempotence=true` (`services/payment/.../KafkaProducerConfig.java:38`), and passed AC5. kind measures it again (D09) |
| 4 Strimzi must reach the brokers | **Accept, corrected** | The operators use the internal replication listener (9091, mTLS) and the broker agent (8443), not 9093. D07 |
| 5 Strimzi webhook | **Reject** | The 1.4.0 chart has no `*WebhookConfiguration` template (checked `templates/`). No webhook port to admit |
| 6 CA store details | **Accept** | D06 |
| 7 the task-22 contract | **Accept, with S2's names** | D08: the variable names S2 D08 proved against the code, not new ones |
| 8 Kafka image digest | **Accept** | D02 |
| 9 operator digest key | **Accept** (`versions.strimzi` is the chart; no operator digest exists) | D02 |
| 10 the kind stages | **Accept** | D09 |
| 11 the load profile | **Accept** | D10 |
| 12 entity operator sizing | **Accept** | D04 |
| 13 the namespace test | **Accept** | Part of the build |
| 14 derivation rules | **Accept** (as intended in 02) | D05 |
| 15 no group for auth and crypto | **Accept** | D05 |
| 16 `acks=all` not set | **Reject, wrong** | All three producers set `acks=all` and idempotence in code (`KafkaProducerConfig.java`: auth:43–44, crypto:37–38, payment:37–38; L19, T3). Nothing for task 22 to add |

## Decisions

**D01 Layout.**
- `gitops/infrastructure/kafka-operator/`: namespace `strimzi-system`; HelmRepository OCI `quay.io/strimzi-helm`;
  HelmRelease `strimzi-kafka-operator` 1.4.0 with `watchNamespaces: [kafka]` and
  `STRIMZI_POD_SECURITY_PROVIDER_CLASS=restricted`.
- `gitops/infrastructure/kafka/`: namespace `kafka`; `Kafka` `themistra`; `KafkaNodePool` `dual`; topics; users;
  ExternalSecrets; network.
- Layers: `data-kafka-operator` and `data-kafka`.

**D02 Pins.**
- `versions.data_charts.strimzi` replaces `versions.strimzi`. All users are updated.
- New `versions.data_images.strimzi_operator` {repository, tag, digest}. The chart's `image.digest` applies, and the
  same digest goes to `topicOperator`, `userOperator` and `kafkaInit` (one image; `_helpers.tpl:45-49` writes
  `@digest`).
- The broker: `Kafka.spec.kafka.image: quay.io/strimzi/kafka@<versions.kafka_image_digest>` with
  `version: <versions.kafka>`. The S2 digest is checked again at build.

**D03 Ordering and priority.**
- `data-kafka-operator` depends on `infra-secret-store`, `infra-storage` and `data-postgres-operator`. The last one
  holds PriorityClass `data-operators`, so T20 needs no change.
- The operator and the entity operator use `data-operators`. The brokers use none, as T20's instances.

**D04 Sizing (config, R35).**
- `data.kafka`:
  - `memory_mib` (brokers, request = limit);
  - `heap_mib` (`-Xms` = `-Xmx`);
  - `cpu_request`;
  - `operator_memory_mib`, `operator_cpu_request`;
  - `entity_operator_memory_mib` (each of the topic and user operators);
  - `topic_partitions` (3).
- Initial values are 1280 / 640 / 100m / 384 / 100m / 256 / 3, then set from D10's measurement.

**D05 Topics and ACLs, derived from the code.**
- One `KafkaTopic` per `EventTopics` value: RF 3, `min.insync.replicas` 2, partitions from config.
- Each service's `KafkaUser` (`auth`, `crypto`, `payment`, `notification`) gets:
  - Write + Describe on each topic in its own `EventTopics`;
  - Read + Describe on each topic in its `@KafkaListener`s;
  - Read on each `groupId` it uses: `payment-service` and `notification-service` (the resolved
    `spring.kafka.consumer.group-id`).
- auth and crypto get no group. Everything is literal: no prefixes and no `*`.
- The static test derives the same sets from the Java sources and compares them.

**D06 Credentials and the CA** (OQ1: (a)).
- **Passwords:** `tools/postgres-passwords.py` is generalised to `tools/platform-passwords.py` (Postgres roles plus
  Kafka users; same rules: SecureString, the platform key, never overwrites). SSM
  `/<project>/<env>/kafka/<svc>`.
- **ESO into `kafka`:** Secret `kafka-<svc>-password`, read by `KafkaUser.spec.authentication.password.valueFrom`.
- **ESO into `<svc>`:** Secret `kafka-<svc>` with key `sasl.jaas.config`, templated
  `org.apache.kafka.common.security.scram.ScramLoginModule required username="<svc>" password="…";`.
- **The CA:**
  - ClusterSecretStore `kafka-ca`, Kubernetes provider, `remoteNamespace: kafka`, the server CA from
    `kube-root-ca.crt`;
  - auth through ServiceAccount `kafka-ca-reader` (namespace `kafka`), with a Role granting `get` on Secret
    `themistra-cluster-ca-cert` only;
  - each service has an ExternalSecret `kafka-ca` (key `ca.crt`), `refreshInterval: 1h`.
- **Rotation:** Strimzi renews the CA 30 days before expiry and trusts both meanwhile; hourly copies are well inside
  that.

**D07 Network (R18).**
- **`kafka` brokers:**
  - ingress 9093 from auth, crypto, payment and notification;
  - 9090/9091 from each other;
  - 9091 and 8443 from `strimzi-system` and the entity operator;
  - egress to each other, DNS, and the API server (the rack init container reads its node's zone).
- **The entity operator:** egress to the brokers on 9091, the API server and DNS.
- **`strimzi-system`:** egress to the API server, DNS, and `kafka` on 9091 and 8443. No ingress.
- **ESO:** egress to the API server already exists (T17).

**D08 The task-22 contract** (S2 D08's names, checked against the code then).

Each service Deployment sets:

| Variable | Value |
|---|---|
| `KAFKA_BOOTSTRAP_SERVERS` | `themistra-kafka-bootstrap.kafka.svc:9093` |
| `SPRING_KAFKA_SECURITY_PROTOCOL` | `SASL_SSL` |
| `SPRING_KAFKA_PROPERTIES_SASL_MECHANISM` | `SCRAM-SHA-512` |
| `SPRING_KAFKA_PROPERTIES_SASL_JAAS_CONFIG` | Secret `kafka-<svc>` key `sasl.jaas.config` |
| `SPRING_KAFKA_SSL_TRUST_STORE_TYPE` | `PEM` |
| `SPRING_KAFKA_SSL_TRUST_STORE_CERTIFICATES` | Secret `kafka-ca` key `ca.crt` |

Recorded in `gitops/README.md`.

**D09 kind.**
- `KIND_STAGES` (default `postgres kafka`) selects the data stages. The base checks always run.
- CI gets two jobs, `base-postgres` and `base-kafka`, each with one stage.
- **The kafka stage:**
  - Ready on three zones;
  - `payment`'s delivered Secrets, from a pod in `payment`: produce to `payments.invoice.created` and consume
    `chain.tx.seen` as group `payment-service` (idempotent, `acks=all`);
  - refused: no SASL, write to `chain.tx.seen`, read with group `other`, and from `default`;
  - one broker deleted during an `acks=all` stream to a test topic, and every acknowledged record read back. The
    test topic is created by the test only.

**D10 Memory** (AC8).
- **Load:** `kafka-producer-perf-test` (in the broker image) as a test user, 1 KiB records, 2000/s for 5 minutes,
  `acks=all`, to a 3-partition test topic, with a consumer reading meanwhile.
- **Measured:** each broker's peak cgroup `memory.peak`, and the operators' peaks.
- **Recorded** in `infra/platform/drills/<date>-t21-kafka-memory.md`. Config and design §4e are set from it: peak
  plus 25%, rounded to 128 MiB, with the heap at most half.
- The kind result is a laptop figure; T27 measures on AWS.

**D11 Lean** (owner 2026-12-30): the build, the kind stage, the static topic/ACL test, lint, and the suites. No
mutation rows or fixtures.
