# GitOps (Flux)

Everything inside the cluster after bootstrap (spec/infra L4, L14). `clusters/<env>/` is each environment's Flux
entry (T17). `infrastructure/` holds the platform layers: Cilium, EBS CSI, cert-manager, ESO, pod identity, the
gateway, cloudflared, CNPG, Strimzi and observability (T17–T23). `apps/` holds the services and the two static
sites (T22). Values come from the generated `platform-values` ConfigMap through `postBuild.substituteFrom`.
Versions are never typed here (`tools/check_literals.py`).

## The base layer (T17)

`infrastructure/layers/layers.yaml` holds one Flux `Kustomization` per layer (L14):

| Layer | Contents | Depends on |
|---|---|---|
| `infra-base` | cert-manager, metrics-server, the namespaces | — |
| `infra-identity` | the pod-identity webhook | base |
| `infra-secrets` | External Secrets Operator | identity |
| `infra-secret-store` | the SSM `ClusterSecretStore` | secrets |
| `infra-storage` | the EBS CSI driver and the `gp3` StorageClass | base |

**Where the values come from:**
- `platform-values`: render.py, from config.
- `platform-outputs`: `tools/inventory.py`, from the deploy outputs (the platform key's ARN and the account). It is
  not committed, and task 14 applies it.

**Every namespace created here** is Pod Security `restricted` and default-denies ingress and egress. The operators'
namespaces allow exactly their own connections, as Cilium policies.

**`kube-system` and `flux-system` are not default-denied here** (Kimi T17-IR01). Their components (CoreDNS, Cilium,
the EBS node plugin, metrics-server, Flux's controllers) are installed by task 14 and this layer. Denying them needs
per-component allows that task 14 owns, and a wrong one stops the cluster. Flux's install brings its own
policies. **Open for the owner:** whether R18's "every namespace" includes these two.

**R17:** a cluster-wide Cilium policy (`base/imds-deny.yaml`) denies every pod egress to 169.254.169.254.

**The EBS CSI controller runs on the host network, by design** (L8; Kimi T17-IR03 asked):
- the node role holds the EBS actions, and IMDSv2 at hop limit 1 answers only the host network;
- the price is that the controller shares the node's network namespace and is outside Cilium's pod policies;
- its two copies must sit on different nodes (required anti-affinity), or their ports clash.

**Task 14 must:**
- install Cilium (`versions.base_charts.cilium`) and Flux (`versions.flux`), then bootstrap from
  `clusters/<env>/`;
- apply `platform-outputs`;
- set each kubelet's `--provider-id` to `aws:///<zone>/<instance-id>` (the EBS node plugin reads it);
- set `serverTLSBootstrap` (metrics-server verifies the kubelets' certificates).

**Tested:** `tools/kind-base-layer.sh` (CI job `base-layer`) reconciles every layer but storage in kind with
Cilium, then checks four things:
- Pod Security refuses a privileged pod;
- the default deny refuses a connection, and a policy then allows it;
- the webhook injects a pod's role, token and region;
- ESO's controller has its role.

**[L], on the rehearsal environment:**
- EBS volumes, encrypted with the platform key and retained;
- the EBS controller's use of IMDS;
- ESO reading SSM with real STS credentials;
- metrics-server against signed kubelet certificates;
- the operators' allows under real traffic.

## Postgres (T20)

Two layers: `data-postgres-operator` (CloudNativePG and the Barman Cloud plugin in `cnpg-system`, under
PriorityClass `data-operators`), then `data-postgres` (`themistra-pg` in `postgres`).

**The cluster:**
- three instances, one per zone;
- quorum-synchronous (`any 1`, `dataDurability: preferred`);
- TLS only;
- the isolation check on.

Never set one instance while `synchronous` is set (S2): remove it first.

**Databases and roles:**
- `auth`, `crypto`, `payment` and `notification`;
- each is owned by `<svc>_owner` (its migrations); `<svc>_app` is the runtime role.

**Task 22 must:**
- grant `<svc>_app` `CONNECT` on its database, and its table privileges, from the owner's migration (measured: with
  none, `permission denied for database`);
- add each service's egress to `postgres:5432`;
- read `pg-<svc>-app` in its namespace.

**Passwords:**
- `tools/platform-passwords.py <env>` writes each role's SecureString under `/<project>/<env>/postgres/<role>`, once
  (task 11/14, `AWS_PROFILE`);
- ESO copies them into `postgres` for CNPG, and into each service's namespace.

**Backups:**
- WAL and base backups go to `s3://<backups bucket>/postgres/`, with T09's `postgres-backup` role on the
  instances' service account;
- a daily `ScheduledBackup`;
- retention from config.

**The webhook allows admit `remote-node` and `host`** (Kimi T20-IR03).
- On more than one node, Cilium labels the API server's calls to a pod on another node `remote-node`; the T20
  multi-node run measured it.
- So a webhook's port, and only that port, is open to every node's host network, including the EBS controller and
  the etcd job. Everything else in those namespaces stays denied.
- Accepted: the webhooks answer only admission requests, over TLS.

**For task 22** (Kimi T20-IR02): `postgres` admits 5432 from any pod in the four service namespaces. Those
namespaces deny by default, so only allowed pods run there. Once the services' pods carry a stable label, the
allow should name it too.

**Rotating a password** (Kimi T20-IR13):
1. put a new value in SSM;
2. ESO copies it within its `refreshInterval` (1h);
3. CNPG sets the role's new password from the Secret;
4. restart the service.

Steps 2–4 are [L]: measure them on the first rehearsal.

**For task 23** (Kimi T20-IR14): allow the metrics scraper into `postgres` on 9187 (CNPG's exporter).

**Alerts for task 23** (design §6, R8):

```
CNPGOperatorUnavailable        no available cloudnative-pg replica in cnpg-system for > 2m
WALArchiveAge                  last archived WAL older than 10m
WALArchiveFailing              archive failures increasing
PostgresNoSynchronousStandby   no standby in sync_state quorum/sync
```

**Tested** (`tools/kind-base-layer.sh`, three zoned workers):
- three instances on three zones, with a synchronous standby;
- `auth_owner` connects over TLS with ESO's password, and is refused without TLS and at `payment`;
- WAL reaches an S3 stand-in, and a base backup completes.

**[L]:**
- S3 through IRSA;
- the PITR drill (task 26);
- zone failover under load;
- the alerts.

## Kafka (T21)

Two layers:
- **`data-kafka-operator`:** Strimzi 1.4.0 in `strimzi-system`, watching `kafka`, under its restricted
  pod-security provider. It comes after `data-postgres-operator`, for the PriorityClass.
- **`data-kafka`:** `Kafka` `themistra`, three dual-role KRaft nodes, one per zone:
  - RF 3 and `min.insync.replicas` 2;
  - TLS + SCRAM-SHA-512 on 9093 only;
  - auto-create off.

**Topics and users:**
- **Topics:** one `KafkaTopic` per value in the services' `EventTopics`. A topic added in code needs one here,
  since auto-create is off.
- **Users:** one `KafkaUser` per service. Write + Describe on what it produces, Read + Describe on what its
  `@KafkaListener`s read, Read on its group, all literal. `tools/tests/test_t21_kafka.py` derives these from the
  Java and compares.

**Passwords:**
- `tools/platform-passwords.py <env>` writes `/<project>/<env>/kafka/<svc>` once, alongside the Postgres roles;
- ESO copies each into `kafka` for the User Operator, and into the service's namespace as `kafka-<svc>`
  (`sasl.jaas.config`);
- the cluster CA reaches each namespace as `kafka-ca` (`ca.crt`) through ClusterSecretStore `kafka-ca`, whose
  ServiceAccount may get that one Secret only.

**The operator's NetworkPolicy generation is off.** It would open every listener to every namespace, and allows add
up. `kafka/network.yaml` is the only allow.

**For task 22, each service Deployment sets** (S2 D08's names):

| Variable | Value |
|---|---|
| `KAFKA_BOOTSTRAP_SERVERS` | `themistra-kafka-bootstrap.kafka.svc:9093` |
| `SPRING_KAFKA_SECURITY_PROTOCOL` | `SASL_SSL` |
| `SPRING_KAFKA_PROPERTIES_SASL_MECHANISM` | `SCRAM-SHA-512` |
| `SPRING_KAFKA_PROPERTIES_SASL_JAAS_CONFIG` | Secret `kafka-<svc>`, key `sasl.jaas.config` |
| `SPRING_KAFKA_SSL_TRUST_STORE_TYPE` | `PEM` |
| `SPRING_KAFKA_SSL_TRUST_STORE_CERTIFICATES` | Secret `kafka-ca`, key `ca.crt` |

Plus each service's egress to `kafka:9093`. `acks=all` and idempotence are already in the producers' code.

**For task 23:** `KafkaUnderReplicatedPartitions` and `KafkaOfflinePartitions` (design §6), and scraping the brokers'
metrics (no exporter is deployed yet).

**Memory:** measured in `drills/2026-12-30-t21-kafka-memory.md`, on a saturated laptop.
- CPU is request-only: L17 fixes memory, not CPU.
- T27 re-measures on AWS at the target 2000/s, including heap against non-heap (Kimi T21-IR07, IR14). Until then
  the heap is half the limit.

**Rotating a Kafka password** (Kimi T21-IR05):
1. put a new value in SSM;
2. ESO copies it within the hour;
3. the User Operator sets the new SCRAM credential in Kafka (no broker restart);
4. restart the service, which reads `sasl.jaas.config` at start.

The old credential stops working at step 3, so do steps 3–4 together. [L]

**The cluster CA** (Kimi T21-IR04):
- Strimzi renews it 30 days before it expires, and the brokers keep both certificates until they roll;
- `kafka-ca` follows within the hour, but a service reads `ca.crt` at start;
- so roll the four Deployments in that window. Task 23 should alert on the CA's expiry. [L]

**For task 22** (Kimi T21-IR10): 9093 is admitted per namespace. Once the services carry a stable pod label, the
allow should name it too (as for Postgres).

**Tested** (`KIND_STAGES=kafka tools/kind-base-layer.sh`):
- three nodes on three zones;
- crypto → `chain.tx.seen` → payment as `payment-service`, with ESO's Secrets;
- refused: payment writing crypto's topic, another group, TLS without SCRAM, and a pod in `default`;
- one node deleted during an `acks=all` stream: none of 3000 acknowledged records lost;
- memory under load.

**[L]:**
- R5's p99 stall (≤ 10 s) and consumer resume (≤ 30 s) on AWS;
- WireGuard between nodes (T18).
