# infra · T21 · Phase 1 — Specification Extraction

## Business rules

- **R5:** when one broker fails, no acknowledged message is lost (RF 3, `min.insync.replicas` 2, producers
  `acks=all`). Producers resume with p99 stall ≤ 10 s; consumers within 30 s. [L]
- **R20:** Kafka clients authenticate with SCRAM-SHA-512 over TLS, one user per service, with ACLs limited to that
  service's topics. (WireGuard is T18's.) [S][L]
- **R18:** every namespace is default-deny; only design §4c's flows. Each of payment, crypto, auth and notification
  → kafka. [S][L]
- **R19:** every workload pod meets the `restricted` profile under PSA. [S][K]
- **R35:** every value (versions, replicas, sizes, resources, partitions) comes from config. [S]
- **R1:** with one node stopped, each workload keeps a Ready copy. Two Kafka members on two nodes (L17). [L]

## Locked decisions

- **L7:** Strimzi in KRaft mode, three dual-role nodes, one per AZ, gp3 EBS bound to its zone
  (`WaitForFirstConsumer`).
- **L13:** secrets in SSM (SecureString, the platform key), delivered by ESO.
- **L14:** one Flux Kustomization per layer, explicit `dependsOn`.
- **L17:** memory request = limit, with a measured request (§4e: Kafka 3 × 1280 MiB, placeholder; "to be measured
  in T21"); the minimum fits on two nodes.
- **L19:** the producers already build from Spring Boot's Kafka properties (done in T3); this task changes no
  service.

## Files involved

**Read or extend:**
- `config/{prod,rehearsal}.yaml`, `schema.json`, `tools/render.py`;
- `gitops/infrastructure/layers/layers.yaml`;
- `tools/kind-base-layer.sh`;
- `.github/workflows/infra.yml`;
- `spikes/s2-data/*`;
- the three `EventTopics.java` and the `@KafkaListener` consumers.

**New** (design §330 names `infrastructure/strimzi/`; T20 used `postgres-operator/` + `postgres/`):
- `gitops/infrastructure/kafka-operator/`;
- `gitops/infrastructure/kafka/`.

## Dependencies

- the base layers;
- ESO with the ClusterSecretStore `ssm` (T17);
- the `gp3` StorageClass (T17);
- the PriorityClass `data-operators` (T20);
- `platform-values`;
- the services' Spring Kafka environment variables (L19 / S2 D08: `KAFKA_BOOTSTRAP_SERVERS`,
  `SPRING_KAFKA_SECURITY_PROTOCOL`, `…_SASL_MECHANISM`, `…_SASL_JAAS_CONFIG`, `…_SSL_TRUST_STORE_TYPE=PEM`,
  `…_SSL_TRUST_STORE_CERTIFICATES`). Wiring them into the Deployments is task 22.

## Acceptance criteria

- **AC1** (L7, L14): the Strimzi operator by digest, in its own layer before the Kafka layer.
- **AC2** (L7, R5, L17):
  - `Kafka` plus a `KafkaNodePool` of three dual-role KRaft nodes, one per zone (required anti-affinity, rack
    awareness);
  - gp3 volumes from config, kept on delete;
  - `default.replication.factor` 3, `min.insync.replicas` 2, internal topics RF 3 / ISR 2;
  - auto-create off;
  - memory request = limit from config.
- **AC3** (R20): only a TLS listener with SCRAM-SHA-512; simple authorization; no plaintext port.
- **AC4** (the task): one `KafkaTopic` per topic in the three `EventTopics`, RF 3, ISR 2; partitions from config.
- **AC5** (R20):
  - one `KafkaUser` per service;
  - ACLs: Write + Describe on the topics it produces, Read + Describe on the topics it consumes, Read on its own
    consumer group;
  - nothing else.
- **AC6** (R20, L13): each service's credentials and the cluster CA reach its own namespace.
- **AC7** (R18, R19): the Kafka namespaces are restricted and default-deny; 9093 is admitted from the four services
  only, with inter-node and operator flows.
- **AC8** (L17, design §4e): Kafka's memory is measured under load; config and §4e are updated with the result.

## Tests required

- **kind**:
  - three nodes on three zones, Ready;
  - TLS + SCRAM produce/consume as a service user;
  - refused without TLS/SASL, at another service's topic, and with a wrong group;
  - one broker stopped: acknowledged messages not lost, and `min.insync.replicas` holds;
  - the memory measurement under load.
- **Static:** the topic manifests equal the `EventTopics` sources (read from Java), and the ACLs equal the
  producers/consumers in the code.
- **Lint:** kubeconform (skip list plus the Strimzi kinds), kube-linter, conftest.

## Open questions

- **OQ1, credential and CA delivery across namespaces:** not specified. Options:
  - (a) SSM → ESO, as T20 did (passwords set on the `KafkaUser` from a Secret); the CA by ESO's Kubernetes
    provider;
  - (b) copy Strimzi's Secrets;
  - (c) cert-manager for the listener certificate.
  A blocker for AC6: phase 3 should challenge it.
- **OQ2, the kind memory budget:** separate stages (see 00 §5). Not a spec question.
