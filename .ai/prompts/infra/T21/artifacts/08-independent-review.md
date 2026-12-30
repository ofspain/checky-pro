# infra · T21 — Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T21 — Kafka on Strimzi |
| **Spec section** | Cluster platform (Flux), `R5`, `R20`, `design.md` §4e |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

**Task statement (verbatim):**
> **Kafka.** Strimzi operator; three dual-role KRaft nodes, one per zone; RF 3, `min.insync.replicas` 2; TLS listener with SCRAM-SHA-512 users and ACLs per service (R5, R20); `KafkaTopic` resources from each service's `EventTopics`. Measure Kafka's memory under load (design §4e).

---

## Method

Independent review of the T21 implementation (`gitops/infrastructure/kafka*/`, `infra/platform/tools/platform-passwords.py`, `infra/platform/tools/tests/test_t21_kafka.py`, `infra/platform/tools/kind-base-layer.sh` Kafka stage, `infra/platform/drills/2026-12-30-t21-kafka-memory.md`, and the CI workflow) against the frozen brief, the S2 spike, and the self-review. No code was changed.

The implementation is close to the brief: the operator is pinned by digest and watches only `kafka`, the KRaft cluster is TLS+SCRAM only, topics/users are derived from the Java sources, the kind test exercises TLS, ACLs, R5 loss, and memory measurement. The findings below are the remaining issues before sign-off.

---

## Findings

### IR01 — Broker pods do not use the `data-operators` PriorityClass
**Issue ·** Only the operator and entity operator set `priorityClassName: data-operators`. The Kafka broker pods created by the `KafkaNodePool` have no priority class, so they can be preempted by lower-priority workloads.  
**Evidence ·** `gitops/infrastructure/kafka/cluster.yaml` sets `template.pod.affinity` under the `KafkaNodePool` but no `priorityClassName`. The operator (`kafka-operator/operator.yaml`) and entity operator (`cluster.yaml` entityOperator.template.pod) both use `data-operators`.  
**Recommendation ·** Add `template.pod.priorityClassName: data-operators` to the `KafkaNodePool` spec so the brokers are also protected during scheduling/preemption.  
**Confidence ·** High.

---

### IR02 — Kafka users lack cluster-level `IdempotentWrite`
**Issue ·** The `KafkaUser` ACLs are limited to topic and group resources. Producers with `enable.idempotence=true` (used in the kind test and required for R5 ordering) normally need `IdempotentWrite` on the cluster resource. The kind test passed, but the gap is a latent regression risk if Kafka/Strimzi behavior changes or if the test did not actually exercise idempotence.  
**Evidence ·** `gitops/infrastructure/kafka/users.yaml` has only `topic` and `group` ACLs. `tools/tests/test_t21_kafka.py` asserts `operations ⊆ {Write, Read, Describe}` and never sees a cluster ACL. `kind-base-layer.sh` runs `kafka-console-producer.sh ... --producer-property enable.idempotence=true`.  
**Recommendation ·** Either add a cluster ACL `{type: cluster, name: kafka-cluster, patternType: literal}` with `operations: [IdempotentWrite, Describe]` to each producing service user, or document (with a Kafka version reference) why it is not required and add a static test that enforces the chosen policy.  
**Confidence ·** Medium.

---

### IR03 — Operator image pinning relies on a chart helper trick
**Issue ·** The Strimzi HelmRelease sets `image.name: ""` and `image.digest` expecting the chart helper to render `<registry>/<repository>@<digest>`. This is chart-internal behavior; a future chart update could change the helper and silently drop the digest.  
**Evidence ·** `gitops/infrastructure/kafka-operator/operator.yaml` lines 32-39 include the comment "With name empty and a digest, _helpers.tpl:45-49 writes <registry>/<repository>@<digest>".  
**Recommendation ·** Verify the rendered Helm template in CI (e.g., `helm template` with rendered values) or switch to an explicit full image reference in the chart values if the chart supports it.  
**Confidence ·** Medium.

---

### IR04 — CA certificate rotation does not restart service pods
**Issue ·** ESO refreshes the `kafka-ca` Secret hourly, but existing service pods mount the Secret at startup and will not trust a renewed CA until they are restarted. Strimzi renews the cluster CA 30 days before expiry, so this is not an emergency, but it is an un-documented operational step.  
**Evidence ·** `gitops/infrastructure/kafka/credentials.yaml` and `ca-store.yaml` set `refreshInterval: 1h`. No rollout trigger or restart policy is wired to the service Deployments.  
**Recommendation ·** Document the CA rotation runbook: after Strimzi renews the CA, roll the service Deployments (task 22) so the new `ca.crt` is mounted. Consider reducing the refresh interval for the CA store to 5–15 minutes.  
**Confidence ·** Medium.

---

### IR05 — SCRAM password rotation does not restart brokers or service pods
**Issue ·** ESO refreshes password Secrets hourly. The Strimzi user operator will update the Kafka SCRAM credential, but existing connections and cached JAAS configurations in service pods will continue using the old password until restart.  
**Evidence ·** `credentials.yaml` uses `refreshInterval: 1h`. `platform-passwords.py` never overwrites existing SSM parameters, but a deliberate rotation will not be fully effective without restarts.  
**Recommendation ·** Document the rotation procedure: update SSM, wait for ESO/user operator sync, then roll Kafka brokers and the service Deployments.  
**Confidence ·** Medium.

---

### IR06 — The R5 loss test can miss acked records if partitions are uneven
**Issue ·** The R5 check reads `--from-beginning --max-messages $n` from the topic and compares the set of acked values with the set of read values. Because the topic has 3 partitions, the first `$n` messages consumed may not include every acked message if unacked/late messages precede some acked ones in partition order. The test passed in run 2, but the logic is fragile.  
**Evidence ·** `kind-base-layer.sh` lines 518-534 use `kafka-verifiable-producer.sh` with default partitioning and a `kafka-console-consumer.sh` limited by `--max-messages`.  
**Recommendation ·** Harden the check: use `kafka-verifiable-consumer` (or read per partition to high watermark / verified offsets) and compare by offset rather than by value count. Alternatively, run the producer with a single partition for the loss test.  
**Confidence ·** Low.

---

### IR07 — Memory measurement is from a saturated laptop, not production hardware
**Issue ·** The design §4e values are derived from a kind run on a laptop with Docker limited to 7.8 GiB. The laptop saturated at ~917 records/sec and p99 latency of 97 s, so the measured peaks bound a stressed heap, not a steady production load.  
**Evidence ·** `infra/platform/drills/2026-12-30-t21-kafka-memory.md` records the saturated figures and explicitly warns "a saturated laptop, not r7g.large on gp3."  
**Recommendation ·** Treat the current `data.kafka.memory_mib` and `entity_operator_memory_mib` as initial values. Create a T27 follow-up item to re-measure on AWS under the target throughput (2000/s) and update config/design §4e.  
**Confidence ·** High.

---

### IR08 — Operator sizing in config no longer matches the original brief claim
**Issue ·** The Phase 2 brief claimed "limits 1 CPU / 512 Mi" for the operator, but the implementation uses `data_kafka_operator_memory_mib: 384` and only a CPU request (`operator_cpu_request: 100m`) with no CPU limit. The measured peak was 265 MiB, so 384 MiB is reasonable, but the brief/implementation drift is not explained.  
**Evidence ·** `config/rehearsal.yaml` lines 90-91; `gitops/infrastructure/kafka-operator/operator.yaml` resources block. The drill file records operator peak 265 MiB.  
**Recommendation ·** Update the README/brief to reflect the measured sizing and the decision not to set a CPU limit. If a CPU limit is desired, add it; otherwise document that CPU is request-only per `agents.md`.  
**Confidence ·** Low.

---

### IR09 — Operator egress to Kafka is allowed by namespace, not by pod label
**Issue ·** The `brokers` CiliumNetworkPolicy allows ingress on ports 9090/9091/8443 from any pod in `strimzi-system`. Since Strimzi is the only workload in that namespace, this is acceptable, but it is coarser than necessary.  
**Evidence ·** `gitops/infrastructure/kafka/network.yaml` lines 35-42.  
**Recommendation ·** Tighten the ingress selector to match the operator pod label (`name=strimzi-cluster-operator`) for defense in depth.  
**Confidence ·** Low.

---

### IR10 — Service-namespace ingress to 9093 is allowed by namespace only
**Issue ·** The brokers' 9093 listener admits any pod from `auth`, `crypto`, `payment`, or `notification`. Those namespaces are default-denied, so only explicitly allowed pods run there, but the policy is coarser than "only the service pods."  
**Evidence ·** `gitops/infrastructure/kafka/network.yaml` lines 14-25.  
**Recommendation ·** Once task 22 stabilizes a service pod label (e.g., `app.kubernetes.io/part-of: payment`), tighten the ingress selectors to match the label in addition to the namespace. Document the chosen label in the README.  
**Confidence ·** Low.

---

### IR11 — No static test for the operator HelmRelease values
**Issue ·** `test_t21_kafka.py` covers the cluster, topics, users, and CA reader, but it does not assert that the operator chart version, image digest, `watchNamespaces`, `generateNetworkPolicy: false`, or `STRIMZI_POD_SECURITY_PROVIDER_CLASS` are present. A regression in `operator.yaml` would only be caught by kind.  
**Evidence ·** `tools/tests/test_t21_kafka.py` does not load or inspect `kafka-operator/operator.yaml`.  
**Recommendation ·** Add a static test that loads `operator.yaml` and asserts:
- `watchNamespaces == ["kafka"]`;
- `generateNetworkPolicy == false`;
- `extraEnvs` contains `STRIMZI_POD_SECURITY_PROVIDER_CLASS=restricted`;
- `image.digest` is present and references a rendered config variable.  
**Confidence ·** Low.

---

### IR12 — `platform-passwords.py` has no test coverage for the Kafka users
**Issue ·** The password tool is shared between T20 (Postgres) and T21 (Kafka), but the tool tests only exercised Postgres names. A regression that broke Kafka user discovery would not be caught by the static suite.  
**Evidence ·** `tools/tests/test_t20_passwords.py` only checks Postgres roles. There is no `test_t21_passwords.py`.  
**Recommendation ·** Add a test (or extend the existing one) that asserts `platform-passwords.py` returns the four Kafka user parameter names (`/.../kafka/auth`, `/.../kafka/crypto`, `/.../kafka/payment`, `/.../kafka/notification`) and that `write()` creates them once without overwriting.  
**Confidence ·** Low.

---

### IR13 — No must-fail fixture for the data-layer digest check
**Issue ·** The kind script extends the digest check to `strimzi-system` and `kafka`, but there is no fixture that proves the check would catch an unpinned image. Other checks in CI have must-fail fixtures.  
**Evidence ·** `kind-base-layer.sh` lines 317-318 add the Kafka namespaces to the digest check. There is no corresponding negative test.  
**Recommendation ·** Add a must-fail static or kind test that temporarily creates a pod with an unpinned image in one of the checked namespaces and asserts the digest-check logic rejects it.  
**Confidence ·** Low.

---

### IR14 — The broker `heap_mib` is fixed at exactly half of `memory_mib` without measurement
**Issue ·** `data.kafka.heap_mib` is 640 (half of 1280). The drill notes that smaller brokers need a heap measurement first and that the current heap was not varied. This could leave headroom too tight or waste memory.  
**Evidence ·** `config/rehearsal.yaml` line 88; drill file line 36-37.  
**Recommendation ·** Add a T27 item to measure heap vs. non-heap usage at the target throughput and adjust `heap_mib` independently of `memory_mib`.  
**Confidence ·** Low.

---

### IR15 — Kind stage re-creates the whole cluster for each matrix job
**Issue ·** The CI matrix runs `postgres` and `kafka` as separate jobs, each executing `kind-base-layer.sh` from scratch. This provides isolation but doubles wall-clock time and resource use compared to a shared base layer.  
**Evidence ·** `.github/workflows/infra.yml` lines 178-196.  
**Recommendation ·** Accept the trade-off for isolation, but monitor total CI time. If it becomes a bottleneck, consider a job that creates the base cluster and artifacts it for the data-stage jobs.  
**Confidence ·** Low.

---

## Non-findings (acknowledged as correct or acceptable)

- **Layering:** `data-kafka-operator` depends on `infra-secret-store`, `infra-storage`, and `data-postgres-operator` (for the PriorityClass); `data-kafka` depends on `data-kafka-operator`. Satisfies the brief.
- **Operator scope:** `watchNamespaces: [kafka]` and `generateNetworkPolicy: false` ensure the operator does not open its own broad policies.
- **Listener/auth:** only one listener (9093, TLS, SCRAM-SHA-512) with `authorization.type: simple`; `auto.create.topics.enable: false`.
- **Replication settings:** RF 3 and min ISR 2 are set at cluster level and per topic.
- **Topics and ACLs:** `test_t21_kafka.py` verifies 12 topics from `EventTopics.java`, correct produce/read/group ACLs per service, literal names only, and SCRAM passwords from SSM.
- **CA delivery:** ESO Kubernetes provider with a dedicated `kafka-ca-reader` ServiceAccount/Role/RoleBinding limited to `themistra-cluster-ca-cert`.
- **kind tests:** TLS+SCRAM produce/consume, cross-topic denial, cross-group denial, no-SASL metadata denial, default-namespace denial, R5 broker-kill loss check, and memory measurement all passed in run 2.
- **Lint/render:** `render --check`, `check_literals`, `check_workflow_pins`, kubeconform, kube-linter, conftest, shellcheck, and the Python/CDK suites are clean.
- **Self-review risks SR1/SR2/SR3/SR4/SR5:** accepted as documented trade-offs or future measurements.

---

## Summary

T21 is in good shape. The three items that should be addressed before sign-off are:

1. **IR01** — add `priorityClassName: data-operators` to the broker `KafkaNodePool`.
2. **IR02** — decide and document the `IdempotentWrite` cluster ACL (or why it is unnecessary).
3. **IR07** — schedule the T27 AWS re-measurement and do not treat the kind peaks as final.

The remaining findings are hardening, test-coverage, and documentation items. Once IR01 and IR02 are resolved, the implementation satisfies the acceptance criteria.
