# infra · T21 · Phase 2 — Task Implementation Brief

## Task

T21, Kafka on Strimzi.

## Purpose

The services' event bus in production (R5, R20). Every topic the code produces is declared, and every service
reaches only its own topics.

## Scope

**In:**
- the Strimzi operator (Helm 1.4.0, by digest);
- `Kafka` plus a `KafkaNodePool` (three dual-role KRaft nodes);
- one `KafkaTopic` per `EventTopics` entry (12);
- one `KafkaUser` per service (4);
- credentials and the CA in each service's namespace;
- the namespaces and network policies;
- two Flux layers;
- the kind test stage;
- measuring memory under load, with config and design §4e updated.

**Out:**
- the services' Deployments and their Kafka environment variables (task 22);
- the alerts `KafkaUnderReplicatedPartitions` and `KafkaOfflinePartitions` and the metrics scraping (task 23);
- WireGuard (T18);
- R5's live p99 stall drill (task 27 / [L]).

## Business rules

- **R5:** RF 3, `min.insync.replicas` 2; one broker lost → no acknowledged message lost.
- **R20:** SCRAM-SHA-512 over TLS only; one user per service; ACLs limited to its topics and its group.
- **R18:** default-deny; 9093 from auth, crypto, payment and notification only.
- **R19:** `restricted` for every pod.
- **R35:** every value from config.
- **R1 / L17:** two members suffice on two nodes.

## Locked decisions

L7, L13, L14, L17, L19 (no service changes).

## Dependencies

- the layers `infra-secret-store` (ESO, `ssm`) and `infra-storage` (`gp3`);
- PriorityClass `data-operators` (T20);
- `platform-values`;
- the S2 spike manifests (proven shapes).

## Inputs

- **Config:**
  - `data.kafka` {nodes, volume_gb, memory_mib} plus new keys (topic partitions, operator memory, heap, CPU
    request);
  - `versions.kafka` and its digest;
  - new `versions.data_charts.strimzi` and `versions.data_images.strimzi_operator`.
- **Code:**
  - the three `EventTopics.java` (topics);
  - the `@KafkaListener` sources (consumed topics, group ids `payment-service` and `notification-service`).

## Outputs

**`gitops/infrastructure/kafka-operator/`:**
- namespace `strimzi-system`;
- the HelmRelease watching `kafka`, with `STRIMZI_POD_SECURITY_PROVIDER_CLASS=restricted`;
- the operator's network policy.

**`gitops/infrastructure/kafka/`:**
- namespace `kafka`;
- `Kafka` `themistra` with:
  - TLS 9093 SCRAM listener only;
  - simple authorization;
  - RF/ISR and internal-topic settings;
  - auto-create off;
  - rack awareness on `topology.kubernetes.io/zone`;
  - the entity operator;
- `KafkaNodePool` `dual`: 3, required zone anti-affinity, gp3, `deleteClaim: false`, request = limit, explicit
  heap;
- the `KafkaTopic`s and `KafkaUser`s;
- the ExternalSecrets;
- the network policies.

**Elsewhere:**
- `layers.yaml`: `data-kafka-operator` (→ infra-secret-store, infra-storage) and `data-kafka`
  (→ data-kafka-operator);
- the kind stage;
- config, schema and render.

## State changes

None outside the cluster. SSM gains four SCRAM passwords (`/<project>/<env>/kafka/<svc>`), written once by a tool
(as T20's).

## Files to create

- the two gitops directories above;
- `tools/kafka-passwords.py`, or T20's tool generalised (phase 3 to decide);
- `tools/tests/test_t21_kafka.py`.

## Files to modify

- `config/{prod,rehearsal}.yaml`, `schema.json`, `tools/render.py` (if new keys need rendering);
- `layers.yaml`;
- `tools/kind-base-layer.sh`;
- `.github/workflows/infra.yml` (skip list plus stage jobs);
- `gitops/README.md`;
- `spec/infra/design.md` §4e (the measured figure).

## Files NOT to modify

- `services/**` (L19);
- T20's Postgres manifests;
- `spikes/**`;
- `infra/deploy/secrets/**`.

## Acceptance criteria

AC1–AC8 as in 01. In short:
- **AC1:** operator by digest, own layer;
- **AC2:** 3 KRaft dual-role nodes on 3 zones, RF 3 / ISR 2, gp3 kept, request = limit;
- **AC3:** TLS + SCRAM only;
- **AC4:** topics = `EventTopics`;
- **AC5:** ACLs = produce/consume/group from the code;
- **AC6:** credentials and the CA in each service namespace;
- **AC7:** restricted, default-deny, 9093 from the four only;
- **AC8:** memory measured under load, config and §4e updated.

## Required tests

**kind** (stage `kafka`):
- ready on three zones;
- produce and consume as `payment` with TLS + SCRAM, from the payment namespace, using the delivered Secrets;
- refusals:
  - plaintext/no-SASL;
  - `payment` writing to `chain.tx.seen`;
  - `payment` reading with another group;
  - a pod in `default` reaching 9093;
- one broker deleted while producing `acks=all`: every acknowledged record is read back;
- memory under a perf-test load, peak working set per broker recorded.

**Static:**
- the topics and ACLs equal what the Java sources declare (parsed from `EventTopics.java` and `@KafkaListener`,
  not from the manifests);
- config keys used in the manifests exist.

**Lint:** kubeconform (plus Strimzi kinds), kube-linter, conftest; the existing suites.

## Constraints

- **Security:**
  - no password in git;
  - SCRAM passwords from SSM under the platform key;
  - ACLs literal by topic name (no prefixes, no `*`);
  - no plaintext listener;
  - Strimzi's restricted pod-security provider.
- **Capacity:** request = limit; heap explicit, leaving non-heap room.
- **kind:** Docker has 7.8 GiB, so the Postgres and Kafka stages run separately (`KIND_STAGES`), and CI runs one job
  per stage. Kafka's real sizing is used for the measurement, never a squeezed one.

## Open questions

**OQ1, credential and CA delivery** (a blocker for AC6). Recommended:
- **Passwords:** SSM → ESO into `kafka` (each `KafkaUser` sets `authentication.password.valueFrom`) and into each
  service namespace. There, an ESO template renders `sasl.jaas.config`.
- **The CA:** ESO's Kubernetes provider. A store reading only `themistra-cluster-ca-cert` in `kafka`, through a
  Role on that one Secret name. This follows Strimzi's CA renewals hourly.

Phase 3 to challenge, phase 4 to freeze.
