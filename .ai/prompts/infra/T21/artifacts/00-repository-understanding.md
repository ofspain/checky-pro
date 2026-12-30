# infra · T21 · Phase 0 — Repository Understanding

## 1. Architecture

- **Layers:** Flux reconciles `infra/platform/gitops/` in layers (L14, `infrastructure/layers/layers.yaml`):
  - `infra-base` → `infra-identity` → `infra-secrets` → `infra-secret-store`;
  - `infra-storage`;
  - T20's `data-postgres-operator` → `data-postgres`.
- **Values:** come from `platform-values` (rendered from config) and `platform-outputs` (from the CDK outputs, task
  14) through `postBuild.substituteFrom`.
- **Kafka today:** none is deployed. Locally (`infra/local/compose.yaml`) it is one plaintext broker with
  `KAFKA_AUTO_CREATE_TOPICS_ENABLE: "true"`, so no topic is declared anywhere outside the S2 spike.

## 2. What this task touches

**Exists:**
- `config/{prod,rehearsal}.yaml` `data.kafka` {nodes 3, volume_gb 20, memory_mib 1280} and `versions.kafka`
  4.3.2 with `kafka_image_digest` (S2), plus `schema.json`;
- `layers.yaml`;
- `base/namespaces/applications.yaml` (auth, crypto, payment, notification, postgres; no `kafka`);
- `tools/kind-base-layer.sh` (404 lines; base plus T20's data stage);
- the CI job `base-layer` (75 minutes);
- the spike `spikes/s2-data/{kafka,topics-users,payment}.yaml`. Strimzi 1.4.0, KRaft, 3 dual-role nodes,
  SCRAM-SHA-512 TLS listener on 9093, simple authorization, RF 3 / ISR 2, auto-create off, entity operator. It was
  measured PASS for R20 (S2 12: TLS only, 9092 closed, produce/consume/group/no-ACL refusals).

**New:**
- the Strimzi operator, the `Kafka` and `KafkaNodePool`, the `KafkaTopic`s and `KafkaUser`s;
- delivering credentials and the CA to the services' namespaces;
- the network allows;
- the layers.

**Topics, from the code** (`services/<svc>/src/main/java/com/themistra/<svc>/events/EventTopics.java`):

| Producer | Topics |
|---|---|
| auth | `auth.user.lifecycle`, `auth.security.audit`, `auth.email.requested` |
| crypto | `chain.tx.seen`, `chain.tx.confirmed`, `chain.tx.finalized`, `chain.tx.reorged`, `chain.provider.degraded` |
| payment | `payments.invoice.created`, `payments.payment.seen`, `payments.payment.finalized`, `payments.receipt.issued` |

**Consumers** (`@KafkaListener`):
- **payment** (group `payment-service`): the four `chain.tx.*` topics;
- **notification** (group `notification-service`): the four `payments.*` topics, `auth.email.requested` and
  `auth.user.lifecycle`.

notification produces nothing. Nobody consumes `auth.security.audit` or `chain.provider.degraded`. No dead-letter
or retry topics and no Kafka transactions exist in the code.

## 3. Patterns to follow (T17, T20)

- Operators and their CRs live in separate layers.
- Charts are pinned with `tag@digest`.
- Namespaces are restricted, default-deny, with a CiliumNetworkPolicy per workload. Webhook allows admit
  `[kube-apiserver, remote-node, host]` (T20).
- Credentials come from SSM through ESO (T20's `passwords.yaml` plus `tools/postgres-passwords.py`).
- Every value comes from config.
- The lean test rule (owner 2026-12-30): the deliverable, one real behavioural test (kind), lint, and the existing
  suites.

## 4. Testing conventions

- Python tests in `tools/tests/` and `cdk/tests/`.
- kubeconform with a skip list for custom kinds, kube-linter and conftest in CI.
- The kind script is the behavioural test.
- An expected value never comes from the module under test, so the topic list is read from the Java sources, not
  from the manifests.

## 5. Gaps and unknowns

- **How the CA and credentials reach the services:** in the spike, payment ran in the Kafka namespace and read
  Strimzi's `<user>` and `kafka-cluster-ca-cert` Secrets directly. In production, the services run in their own
  namespaces. I do not know which delivery the design intends; the spec does not say.
- **Docker memory:** Docker here has 7.8 GiB. T20's stage (3 × 768 MiB Postgres + LocalStack) plus three Kafka
  nodes at 1280 MiB do not fit in one kind run.
- **The Strimzi Helm chart's digest fields:** I have not checked them yet.
