# infra · T22 · Phase 5 — Implementation

Built to the frozen brief (D01–D12), lean (D12): the deliverable, one real behavioural test (the kind `apps`
stage), the derived static test, lint and the existing suites.

## Deliverable

**Config** (`config/{prod,rehearsal}.yaml`, `schema.json`):
- `apps`:
  - `pre_stop_seconds` 10 and `termination_grace_seconds` 40;
  - per workload: replicas, `memory_mib`, `heap_mib`, `cpu_request`, and `schema` for the four services, sized per
    design §4e (D06).
- `images.<w>`: null until the first push (D03).
- `versions.flyway_image` 11.7.2-alpine, with its digest (D04; the local compose file's version).
- Q6's three owner values gain `x-required-by: T22`.

**`tools/render.py`:**
- `apps` added to the flux target.
- A cross-field check: the heap must leave 192 MiB inside the limit.
- A new `apps` target, `gitops/clusters/<env>/generated/apps-values.yaml`, rendered only when Q6 and every digest
  are given. Otherwise the renderer prints what it waits for and does not fail (D02).
- `migrations()` writes `gitops/apps/<svc>/migrate/generated/migrate.yaml` (D04):
  - a ConfigMap of the service's `db/migration` files, plus auth's `after-migrate.sql`;
  - a Job named by the SQL's hash: flyway by digest, as `<svc>_owner` from `pg-<svc>-owner`, the service's
    schema, `backoffLimit 1`, deadline 600 s, restricted, read-only root.
- `gitops/clusters/<env>/generated/kustomization.yaml` lists what was rendered. The cluster entry now names
  `generated/`, so apps-values reaches the cluster once it exists.

**`gitops/apps/auth/after-migrate.sql`** (D05): a Flyway callback. It grants `auth_app` CONNECT (by
`current_database()`, as the other services' V2 migrations do), schema usage, and DML on tables and sequences,
with default privileges for future ones. Auth runs with `SPRING_FLYWAY_ENABLED=false`.

**`gitops/apps/<svc>/`** for each of the four services:
- `workload.yaml` (D06, D07):
  - ServiceAccount with the workload role annotation;
  - Deployment:
    - by digest from `${ecr_registry}`;
    - surge 1 / unavailable 0 (notification Recreate, one copy);
    - probes on the Actuator liveness and readiness groups;
    - `preStop.sleep` and the 40 s grace period;
    - hostname spread DoNotSchedule, zone ScheduleAnyway;
    - uid 65532, read-only root, a `/tmp` emptyDir, no token automount;
    - request = limit memory;
    - `JAVA_TOOL_OPTIONS=-Xmx…`;
  - Service;
  - PDB `maxUnavailable 1`.
- Env per the code (D07):
  - `DB_*` from `pg-<svc>-app`;
  - `KAFKA_BOOTSTRAP_SERVERS`, `KAFKA_SASL_JAAS_CONFIG` and `KAFKA_CA_PEM`;
  - for the resource servers: issuer = the public host, JWKS = `auth.auth.svc`;
  - for auth: the JWT key and kid, the client secrets, and `MFA_SEED_KEK_ARN`;
  - for crypto: `THEMISTRA_CRYPTO_KMS_KEYID`, and the snapshot bucket and region;
  - for payment: the token URI, the crypto base URL, its client secret, the receipt bucket and region, and the
    public `KMS_PUBLIC_KEYS_URL`;
  - for notification: the link base, `EMAIL_TRANSPORT=ses`, and the from address on Q6's domain.
- `network.yaml` (D10): design §4c's flows, with ingress from `gateway` (plus payment, crypto and notification
  to auth, and payment to crypto). Egress:
  - DNS, Postgres, Kafka 9093 and the internal services;
  - AWS by `toFQDNs`;
  - auth's `api.pwnedpasswords.com` (self-review S1).
  - A second policy lets the migrate Job reach only DNS and Postgres.
- `secrets.yaml` (auth, payment; D08): ExternalSecrets `auth-jwt`, `auth-clients` and `payment-client` from
  `<path>auth/…`.
- `migrate/kustomization.yaml`.

**`gitops/apps/web/`** (AC8):
- namespace `web` (restricted, default deny);
- frontend (default command, probe `/app/`) and landing (`nginx -c /etc/nginx/landing.conf`, probe `/`) from one
  image by digest, uid 101;
- Services, PDBs, and ingress from `gateway` only.

**`layers.yaml`** (D01): `apps-<svc>-migrate` (after `data-postgres`); `apps-<svc>` (after its migrate layer and
`data-kafka`, and, except auth, after `apps-auth`); `apps-web` (after `infra-base`). The `apps-*` layers also
substitute from `apps-values`.

**CDK and inventory** (D09):
- the security stack outputs `AttestationKeyArn` and `MfaKekArn`;
- the data stack outputs `ReceiptsBucketName` and `ObservationsBucketName`;
- `inventory.platform_outputs` adds `attestation_key_arn`, `mfa_kek_arn`, `receipts_bucket`,
  `observations_bucket` and `ecr_registry`. It refuses another account, another region, an alias, or another
  environment's bucket.

**`tools/platform-passwords.py`** (D08): adds `auth/jwt-kid` (`k-<16 hex>`), `auth/jwt-private-key` (RSA 2048,
PKCS#8 PEM, as `SigningKeyMaterial` reads it), and `auth/client/{crypto,payment,notification}`.
`requirements-ci.txt` pins `cryptography` 51.0.1.

**`tools/images-pin.py`** (D03): writes `images.<w>` into one config file by a line edit, so the comments stay. It
refuses an unknown workload or a value that is not `sha256:<64 hex>`.

**`tools/flux-substitute.py`** and **CI:**
- CI's kubeconform, kube-linter and conftest read a copy with `platform-values` substituted, because a number
  Flux substitutes is a string in git (measured: six Deployments failed kubeconform before this).
- kube-linter's three findings carry per-object reasoned exceptions: latest-tag (pinned by digest via
  apps-values), no-anti-affinity (a hostname spread with DoNotSchedule), and Job TTL (D04).
- The generated-values dry run skips the generated kustomization.
- The kind matrix gains `apps`.

**`tools/kind-base-layer.sh`**, stage `apps` (D11, alone, because T20 asserts `auth_app` is refused before any
grant):
- stand-ins:
  - the registry published on 127.0.0.1:15005; containerd on each node pulls it over http (`config_path` patch
    plus hosts.toml);
  - auth and payment built from their Dockerfiles at HEAD, pushed, and pinned by the pushed digest;
  - an openssl RSA key for the fake SSM entries;
  - Postgres at 1 instance;
  - Kafka's Secrets (a self-signed CA);
  - `apps-values` with `.invalid` hosts.
- checks:
  - each Job completed before its service's first ReplicaSet;
  - the ConfigMap equals the source SQL after Flux, with `$$` kept;
  - Ready with one copy per node;
  - `auth_app` reads an auth table but is refused DDL and Flyway's history;
  - a pod in `gateway` gets auth's JWKS with ESO's kid, while `default` is refused;
  - a broken migration makes its Job fail and its layer go not Ready, and payment stays at its generation with
    its copies Ready.

**`gitops/README.md`:**
- a "Workloads (T22)" section;
- the Kafka section's task-22 env contract is corrected to `KAFKA_SASL_JAAS_CONFIG` and `KAFKA_CA_PEM`, the names
  the prod profiles read. T21 had recited S2's `SPRING_KAFKA_*`.

## Checks run

- `tools/tests`: 181 passed, 9 skipped. `cdk/tests`: 138 passed.
- `render --check`, `check_literals` and `check_workflow_pins`: all 0.
- Over the substituted tree: kubeconform 182 resources, 0 invalid; kube-linter clean; conftest 1206/1206.
- shellcheck: clean.
- `docker run` of the frontend image as both commands, with a read-only root, uid 101 and all caps dropped:
  `/app/` → 200, `/` → 200.
- The kind `apps` stage: phase 9's record.
