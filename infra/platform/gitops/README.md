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
- `tools/postgres-passwords.py <env>` writes each role's SecureString under `/<project>/<env>/postgres/<role>`, once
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
