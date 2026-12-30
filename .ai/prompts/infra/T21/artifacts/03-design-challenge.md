# infra · T21 — Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T21 — Kafka on Strimzi |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim from `spec/infra/tasks.md`):**
> **Kafka.** Strimzi operator; three dual-role KRaft nodes, one per zone; RF 3, `min.insync.replicas` 2; TLS listener with SCRAM-SHA-512 users and ACLs per service (R5, R20); `KafkaTopic` resources from each service's `EventTopics`. Measure Kafka's memory under load (design §4e).

---

## Scope and method

Adversarial review of the Phase 2 task implementation brief for T21, informed by the S2 spike manifests (`infra/platform/spikes/s2-data/`), the `EventTopics.java` and `@KafkaListener` sources, the current config/schema, and the standing rules in `spec/infra/agents.md`. No code was changed.

The brief correctly scopes the major components (operator, KRaft cluster, topics, users, layers, kind stage). The findings below are the unresolved assumptions, ordering hazards, and contract gaps that should be frozen before implementation.

---

## Findings

### 1. Strimzi operator sizing is cited from S2 but not actually measured
**Issue ·** The brief states the operator is "sized explicitly (S2: limits 1 CPU / 512 Mi)", but the S2 Kafka spike (`spikes/s2-data/kafka.yaml`) sets no operator resources at all; that figure comes from the CNPG operator findings, not Strimzi.  
**Severity ·** Medium — risk of wrong-sized operator or a misleading brief.  
**Evidence ·** `spikes/s2-data/kafka.yaml` only configures `KafkaNodePool` and `Kafka` resources. The S2 drill write-up (`infra/platform/drills/2026-12-26-s2-data.md`) mentions operator starvation only for CNPG, not Strimzi. `agents.md` requires measuring before writing capacity down.  
**Recommended brief amendment ·** Change the claim to "initial values, to be validated during the T21 kind run". Add config keys `data.kafka.operator_cpu_request`, `data.kafka.operator_cpu_limit`, `data.kafka.operator_memory_mib`, and `data.kafka.operator_heap_mib`. Freeze the values only after the kind measurement.

---

### 2. PriorityClass dependency is missing from the layer graph
**Issue ·** The brief lists `PriorityClass data-operators (T20)` as a dependency, but the proposed `layers.yaml` dependencies for `data-kafka-operator` are only `infra-secret-store` and `infra-storage`. The PriorityClass is created inside T20's `data-postgres-operator` layer.  
**Severity ·** High — ordering hazard; Strimzi pods will fail to schedule if the PriorityClass does not exist.  
**Evidence ·** T20 creates the PriorityClass in `gitops/infrastructure/postgres-operator/priority-class.yaml`, which is part of the `data-postgres-operator` Flux Kustomization. The T21 brief does not include that layer as a dependency.  
**Recommended brief amendment ·** Add `data-postgres-operator` (or a new shared `data-operators` layer) to the `dependsOn` list for `data-kafka-operator` in `layers.yaml`. Also state whether the Kafka brokers and entity operator use the same PriorityClass or a separate workload class.

---

### 3. ACL model omits the cluster-level `IdempotentWrite` Kafka producers need
**Issue ·** The brief's constraints say "ACLs limited to its topics and its group" and "no prefixes, no `*`." Spring Kafka producers default to `enable.idempotence=true`; with `acks=all` (required for R5) they need `IdempotentWrite` on the cluster resource. Without it, producers will fail with a CLUSTER_AUTHORIZATION_FAILED error.  
**Severity ·** High — R5 cannot be satisfied without either granting the cluster ACL or explicitly disabling idempotence.  
**Evidence ·** S2 spike `topics-users.yaml` gives `spike-admin` `IdempotentWrite` on `kafka-cluster`. Spring Boot autoconfigures idempotent producers unless `spring.kafka.producer.enable-idempotence=false`. The services' tests set `acks=1` for speed, but production must use `acks=all` for R5.  
**Recommended brief amendment ·** Either (a) add `operations: [IdempotentWrite, Describe]` on `resource: {type: cluster, name: kafka-cluster}` to every service user that produces, or (b) explicitly decide to disable idempotence and document the impact on ordering/duplicates. Option (a) is preferred for R5.

---

### 4. Kafka ingress policy "9093 from the four services only" blocks Strimzi itself
**Issue ·** AC7/R18 says 9093 is reachable only from `auth`, `crypto`, `payment`, and `notification`. The Strimzi operator and the entity operator (deployed by Strimzi into the `kafka` namespace) also need to reach the brokers on 9093 for reconciliation, health checks, and topic/user operations.  
**Severity ·** High — the cluster would appear Ready but the entity operator would fail.  
**Evidence ·** Strimzi's entity operator connects to the Kafka `tls` listener to manage topics and users; the operator itself performs readiness/health checks against brokers. The S2 spike did not model Cilium, so this was not visible there.  
**Recommended brief amendment ·** Add ingress on 9093 from `strimzi-system` (operator pods, by label) and from the `kafka` namespace itself (entity operator), in addition to the four service namespaces. Keep the default-deny in place.

---

### 5. Operator webhook admission policy is not addressed
**Issue ·** The Strimzi operator runs admission webhooks on port 9443. On a multi-node cluster with Cilium, API-server calls from other nodes appear as `remote-node` (and possibly `host`), exactly as T20 found for CNPG. The brief does not state how the operator network policy will admit these calls.  
**Severity ·** Medium — same Cilium attribution problem as T20; will block Kafka CR admission if mis-modeled.  
**Evidence ·** T20 Phase 9 accepted `remote-node`/`host` admission on the CNPG webhook port as a measured necessity; Strimzi uses the same webhook pattern.  
**Recommended brief amendment ·** Document the same trade-off in the operator network policy: admit `kube-apiserver`, `remote-node`, and `host` on the webhook port only, default-deny everything else, and explain why this is accepted.

---

### 6. CA delivery via ESO's Kubernetes provider lacks RBAC and store details
**Issue ·** OQ1 recommends ESO's Kubernetes provider to copy the Strimzi CA from `kafka` into each service namespace, but it does not specify `ClusterSecretStore` vs namespaced `SecretStore`, the Role/RoleBinding, the service account, or refresh interval.  
**Severity ·** High — without these details the ESO sync will fail with RBAC errors.  
**Evidence ·** ESO Kubernetes provider docs require a `Role` in the remote namespace (`kafka`) bound to the store's service account. Strimzi creates the CA in `themistra-cluster-ca-cert`. The current T20 pattern uses SSM-backed `ClusterSecretStore`.  
**Recommended brief amendment ·** Lock the design to: a `ClusterSecretStore` named `kubernetes` (or a per-service `SecretStore`) using the ESO controller's service account, plus a `Role` in `kafka` namespace granting `get` on Secret `themistra-cluster-ca-cert` only. Set `refreshInterval: 1h` and document rotation handling.

---

### 7. The contract with task 22 for Kafka env vars is undefined
**Issue ·** The brief says "credentials and the CA in each service's namespace" but does not define the Secret keys or the environment variables task 22 must inject into the Spring Boot pods.  
**Severity ·** Medium — without a contract, task 22 cannot wire the services and the kind test cannot verify the delivered Secrets.  
**Evidence ·** Services currently use `KAFKA_BOOTSTRAP_SERVERS` only; TLS/SCRAM properties are not set in `application.properties`. `agents.md` says the platform supplies values as environment variables.  
**Recommended brief amendment ·** Freeze the per-service Secret keys and the env vars task 22 must set, e.g.:
- `KAFKA_BOOTSTRAP_SERVERS=themistra-kafka-bootstrap.kafka.svc:9093`
- `KAFKA_USERNAME=<service>`
- `KAFKA_PASSWORD` (from Secret key `password`)
- `KAFKA_CA_CERT` (PEM, from Secret key `ca.crt`)
- Or a single `KAFKA_SASL_JAAS_CONFIG` key plus `KAFKA_TRUSTSTORE_LOCATION`.

---

### 8. Kafka broker image digest pinning is not specified
**Issue ·** The brief says Kafka is "by digest" and the config has `versions.kafka_image_digest`, but it does not say how that digest is consumed in the `Kafka` CR.  
**Severity ·** Medium — a miss here means the broker image is not actually pinned.  
**Evidence ·** Strimzi supports `spec.kafka.image` to override the broker image. The S2 spike replaced `KAFKA_VERSION` and did not use a digest in the manifest; `run.sh` recorded the resolved digest separately.  
**Recommended brief amendment ·** Specify `spec.kafka.image: ${versions_kafka_image}@${versions_kafka_image_digest}` (or equivalent registry/repo/tag/digest keys) in the `Kafka` CR. Add the required registry/repository keys to config/schema if they are not already present.

---

### 9. Strimzi operator image digest config key is missing from the schema
**Issue ·** The brief calls for `versions.data_images.strimzi_operator`, but the current `config/schema.json` has no such key; it only has `versions.strimzi` (chart) and `versions.kafka_image_digest` (broker).  
**Severity ·** Medium — implementation cannot render a value that does not exist in schema.  
**Evidence ·** `grep strimzi` in `infra/platform/config/schema.json` shows only `versions.strimzi` and `versions.kafka_image_digest`.  
**Recommended brief amendment ·** Add `versions.data_images.strimzi_operator` (or `versions.strimzi_operator_image` and digest) to the schema and both `config/prod.yaml` and `config/rehearsal.yaml`. Specify whether the chart pins the image or the HelmRelease values override it.

---

### 10. Kind stage split and CI job changes are unspecified
**Issue ·** The brief states "Postgres and Kafka stages run separately (`KIND_STAGES`)" and "CI runs one job per stage," but it does not say how `tools/kind-base-layer.sh` or `.github/workflows/infra.yml` will be changed.  
**Severity ·** Medium — without this the kind test cannot run reliably within 7.8 GiB.  
**Evidence ·** The current workflow has a single `base-layer` job that runs `tools/kind-base-layer.sh`. The T20 extensions already run Postgres inside that job.  
**Recommended brief amendment ·** Define the stage selection mechanism (e.g., env var `KIND_STAGE=postgres|kafka` or separate `kind-postgres.sh` / `kind-kafka.sh` scripts). Add a `kafka` job to `infra.yml` that runs only the Kafka stage, and refactor `kind-base-layer.sh` into shared setup + stage-specific functions.

---

### 11. Memory measurement load is not defined
**Issue ·** AC8 requires measuring Kafka memory under load and updating design §4e, but the brief does not define the load profile, tool, or reporting format.  
**Severity ·** Medium — a vague measurement is not reproducible and agents.md says "measure before you write it down."  
**Evidence ·** `design.md` §4e currently lists Kafka as a placeholder (3 × 1280 MiB) and says "to be measured in T21 and T27." The S2 drill measured peak node memory but not per-broker working set.  
**Recommended brief amendment ·** Specify the measurement: use `kafka-producer-perf-test` / `kafka-consumer-perf-test` or a small load client, with a fixed throughput (e.g., 10k msgs/s), message size (e.g., 1 KiB), and duration (e.g., 10 min). Record peak working set per broker in `infra/platform/drills/` and use it to set `data.kafka.memory_mib`.

---

### 12. Entity operator resources are not config-driven
**Issue ·** The brief mentions operator resources but never addresses the entity operator (topic + user operators) that Strimzi deploys inside the `kafka` namespace.  
**Severity ·** Low — could lead to OOM or wasted memory in kind/prod.  
**Evidence ·** S2 spike `kafka.yaml` sets `entityOperator.topicOperator.resources.limits.memory: 320Mi` and `userOperator.resources.limits.memory: 320Mi`. These are hardcoded.  
**Recommended brief amendment ·** Either add config keys `data.kafka.entity_operator_memory_mib` and `data.kafka.user_operator_memory_mib`, or explicitly hardcode the values and document the rationale. Prefer config keys to follow R35.

---

### 13. `test_t17_gitops` namespace list will need updating
**Issue ·** The static namespace test asserts an exact list of restricted/default-deny namespaces. Adding `strimzi-system` and `kafka` without updating the test will fail CI.  
**Severity ·** Low — easy fix, but omitted from the brief.  
**Evidence ·** `tools/tests/test_t17_gitops.py` line 46-48 lists `[cert-manager, pod-identity, external-secrets, auth, crypto, payment, notification, postgres, cnpg-system]`.  
**Recommended brief amendment ·** Add `strimzi-system` and `kafka` to the expected namespace list in `test_t17_gitops.py`, and ensure both new namespaces have `default-deny` NetworkPolicies and PSA `restricted` labels.

---

### 14. Derivation of topics and ACLs from source is under-specified
**Issue ·** The brief says static tests parse `EventTopics.java` and `@KafkaListener`, but it does not define the derivation rules for which topics a service may read/write or how produced-but-unconsumed topics are handled.  
**Severity ·** Medium — the test cannot be implemented without clear rules.  
**Evidence ·**
- `auth.security.audit` is produced by `auth` but has no `@KafkaListener` consumer in the current code.
- `chain.provider.degraded` is produced by `crypto` but not consumed by `payment`.
- `payment` consumes `chain.tx.*` topics that are produced by `crypto`, not by `payment`'s own `EventTopics`.
  
**Recommended brief amendment ·** Freeze the rules:
- A service's `KafkaUser` gets `Write` + `Describe` on every topic in its own `EventTopics.java`.
- A service's `KafkaUser` gets `Read` + `Describe` on every topic referenced by its `@KafkaListener` methods.
- A service's `KafkaUser` gets `Read` on every `groupId` value used in its `@KafkaListener` methods.
- Produced-but-unconsumed topics still get `Write`; consumed-but-not-produced topics still get `Read`.

---

### 15. Group ACLs for auth and crypto are undefined
**Issue ·** The brief says one `KafkaUser` per service, but `auth` and `crypto` have no `@KafkaListener` group ids in the current code, so their ACLs should not include a group.  
**Severity ·** Low — if the generator assumes every user has a group ACL, auth/crypto will get invalid or unnecessary grants.  
**Evidence ·** `grep` for `spring.kafka.consumer.group-id` shows only `payment-service` and `notification-service`. `auth` and `crypto` only produce events.  
**Recommended brief amendment ·** State explicitly that `auth` and `crypto` users have no group ACL because they do not consume; the static test must allow users without group grants.

---

### 16. `acks=all` and producer idempotence are not contracted with task 22
**Issue ·** R5 (one broker lost → no acknowledged message lost) depends on producers using `acks=all`. The services do not set this today.  
**Severity ·** High — without `acks=all`, R5 is not satisfied regardless of RF/ISR.  
**Evidence ·** `services/*/application.properties` do not set `spring.kafka.producer.acks`; test profiles set `acks=1`. The S2 drill used `acks=-1` (all) after the producer fix.  
**Recommended brief amendment ·** Add a contract item for task 22: each service must receive `spring.kafka.producer.acks=all` and `spring.kafka.producer.enable-idempotence=true` (or the equivalent env vars), plus `security.protocol=SASL_SSL`, `sasl.mechanism=SCRAM-SHA-512`, and TLS verification.

---

## Summary

The brief should be frozen only after resolving the high-severity items:

1. **PriorityClass layer dependency** (#2) — add `data-postgres-operator` or a shared `data-operators` layer to `dependsOn`.
2. **Cluster ACL for idempotent producers** (#3) — decide and document `IdempotentWrite`.
3. **Kafka network policy must admit Strimzi components** (#4) — add `strimzi-system` and `kafka` ingress.
4. **Task 22 Kafka property contract** (#16) — mandate `acks=all` and TLS/SCRAM settings.
5. **ESO CA delivery details** (#6) — define store type, RBAC, refresh interval.

The remaining items are amendments that make implementation and testing unambiguous but are not blockers.
