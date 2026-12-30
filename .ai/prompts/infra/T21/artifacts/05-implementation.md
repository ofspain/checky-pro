# infra · T21 · Phase 5 — Implementation

## Deliverable

**`gitops/infrastructure/kafka-operator/`** (layer `data-kafka-operator`, after `infra-secret-store`,
`infra-storage` and `data-postgres-operator` for the PriorityClass, D03):
- namespaces `strimzi-system` and `kafka`: restricted, default deny. `kafka` is created here because the chart
  binds the operator's roles in each watched namespace at install;
- the operator's egress policy;
- the OCI HelmRepository `strimzi`;
- HelmRelease `strimzi-kafka-operator` 1.4.0 with:
  - `watchNamespaces: [kafka]`;
  - `STRIMZI_POD_SECURITY_PROVIDER_CLASS=restricted`;
  - one image by digest for the operator, the topic and user operators and the init container
    (`helm template` checked);
  - `generateNetworkPolicy: false`;
  - `data-operators`;
  - memory from config.

**`gitops/infrastructure/kafka/`** (layer `data-kafka`):
- `cluster.yaml`:
  - `KafkaNodePool` `dual`: 3 dual-role nodes, required zone anti-affinity, gp3 kept on delete, request = limit,
    explicit heap;
  - `Kafka` `themistra`: the broker image by digest, the TLS 9093 SCRAM-SHA-512 listener only, simple
    authorization, rack awareness, RF 3 / ISR 2 including the internal topics, auto-create off, the entity operator
    sized and under `data-operators`.
- `topics.yaml`: 12 `KafkaTopic`s, one per `EventTopics` value.
- `users.yaml`: 4 `KafkaUser`s with literal ACLs from the code (D05), passwords from `kafka-<svc>-password`.
- `credentials.yaml`, 12 ExternalSecrets:
  - the password in `kafka`;
  - `kafka-<svc>` (`sasl.jaas.config`) and `kafka-ca` (`ca.crt`) in each service namespace.
- `ca-store.yaml`: ClusterSecretStore `kafka-ca` (Kubernetes provider) through ServiceAccount `kafka-ca-reader`,
  whose Role may get only `themistra-cluster-ca-cert`.
- `network.yaml`:
  - brokers: 9093 from the four services; 9090/9091 among the nodes; 9090/9091/8443 from `strimzi-system`; 9091
    from the entity operator; egress to the nodes, the API server and DNS;
  - the entity operator: egress to 9091, the API server and DNS.

**Elsewhere:**
- **Config:**
  - `data.kafka.{heap_mib, cpu_request, operator_memory_mib, operator_cpu_request, entity_operator_memory_mib,
    topic_partitions}`;
  - `versions.kafka_image`;
  - `versions.data_charts.strimzi_kafka_operator`, which replaces `versions.strimzi`;
  - `versions.data_images.strimzi_operator`;
  - the schema and render.
- **`tools/platform-passwords.py`**, renamed from `postgres-passwords.py`: it also writes `/<project>/<env>/kafka/<svc>`.

## Found while building

`generateNetworkPolicy` defaults to true. The operator would then write NetworkPolicies opening each listener to
every namespace, and since allows add up, 9093 would be open to all. It is off, so our policies are the only allows
(the kind run checks a pod in `default` is refused).

## Test scaffolding

- **`tools/kind-base-layer.sh`:**
  - `KIND_STAGES`;
  - the Kafka stage (D09, D10);
  - the fake SSM store gains the Kafka passwords;
  - `standard` for `gp3`.
- **CI:** the base-layer job runs once per stage (matrix), and the skip list gains the Strimzi kinds.
- **`tools/tests/test_t21_kafka.py`:** topics, ACLs and groups derived from the Java sources.
- **Widened:** the T17 namespace list; T20's secret count is scoped to `pg-`. The password test is renamed and
  widened.
