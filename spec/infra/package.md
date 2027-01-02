# Feature Spec: Production Platform — AWS + self-managed Kubernetes

| Field | Value |
|---|---|
| Spec ID | `INFRA-PROD1` |
| Version | `0.3.11` |
| Author (senior/owner) | `<name>` |
| Implementer | `TBD` |
| Status | `READY FOR IMPL` (frozen 2026-12-26). v0.1 from the owner's decisions; v0.2 folds in the Kimi design challenge (`artifacts/00-spec-challenge.md`, resolved in `artifacts/00-review-resolution.md`); v0.3 records the owner's answers to Q1–Q10 (design §4b). v0.3.1: R26 amended by the owner from spike S1's measurements. v0.3.2: from spike S2, the owner amended L19 (the three services' producer change, done in T3) and T20 (CNPG operator sized, prioritised, alerted). v0.3.3 (2026-12-27): design §4d measured (T01); T10 gains a CloudTrail trail (OQ-T01-2, frozen on its recommendation). v0.3.4 (2026-12-27): L19 amended by the owner (service base images pinned by digest, in T4); T8 gains the GitHub OIDC provider and the image-push role (OQ-T04-1). v0.3.5 (2026-12-27): T10's CloudTrail bucket is created in the data stack, which L6 requires (OQ-T05-5, T5-D04). v0.3.6 (2026-12-27): R48 amended by the owner (exact platform bucket names owned by the account, the ECR layer bucket, and the AWS-managed buckets SSM Agent needs, from config; OQ-T06-2). v0.3.7 (2026-12-28): from T9's design challenge, the owner amended L18 and Q1 (rehearsal on demand, since Spot takes no stop or termination protection) and L19 (payment relies on the bucket's default Object Lock, done in T9). v0.3.8 (2026-12-31): design §4c's flows gain gateway → crypto:8080 (the verification-keys route both route tables already named) and gateway → its NGF controller, and cloudflared's tunnel port; measured in T19. v0.3.9 (2027-01-02): the owner decided Q6: the app site is `checkychain.com`, verification is `verify.checkychain.com`, email is sent from `notify.checkychain.com`, and `.org`, `.ng` and `.com.ng` redirect at Cloudflare's edge and are locked against spoofed mail (T18 gains them). The owner also decided Q7's address, `ops@checkychain.com`. Still to be given: Q7's webhook, Q9 and Q10; the table names the task that needs each. v0.3.10 (2027-01-02): design §4c's flows gain auth → `api.pwnedpasswords.com`:443, the breached-password check auth already makes (auth-service R10, on by default, fails open); found in T22 (S1). The same version corrects design §4e's monitoring row from T23's sizing and kind peaks: 1824 MiB, not 1100, so the two-node minimum keeps about 0.6 GiB, not 1.3. The Kafka row records T21's anon peak at the full load (842 MiB); the sizing is unchanged. v0.3.11 (2027-01-02): the owner amended R25 to the Free plan's rule (2 requests per 10 s per IP on the path, a 10 s block; the gateway keeps the exact 10 a minute) and added a `www.checkychain.com` → `checkychain.com` redirect to Q6 (T18 OQ-T18-5, FU-T18-1). |
| Target repo paths | `infra/platform/` (new), `infra/README.md`, `ARCHITECTURE.md` §8, `.github/workflows/`, `frontend/Dockerfile` (new), small service config changes listed in [`design.md`](design.md) §4a L19 |
| Standing rules | [`agents.md`](agents.md) in this directory is authoritative for everything under `infra/`. This spec references it and does not restate it. |

## 0. TL;DR

Run the whole platform in production on **three m7g.large EC2 instances, one per availability zone, as one
upstream Kubernetes cluster built with kubeadm**. Every node runs the control plane and workloads, so there
are no separate control-plane machines to pay for. Postgres (CloudNativePG) and Kafka (Strimzi, KRaft) run in
the cluster with three members each, spread across the zones. AWS supplies only what must be AWS: EC2, EBS,
S3 (Object Lock receipts and observations, backups), KMS (the attestation key and the MFA key-encryption key),
SES, ECR and IAM. Cloudflare (free plan) is the only public entry point, reached through a Cloudflare Tunnel,
so no instance accepts inbound traffic from the internet and there is no load balancer or NAT gateway to pay
for. AWS resources are AWS CDK (Python); hosts and the Kubernetes install are Ansible; everything inside the
cluster is GitOps (Flux) from this repository.

Targets, owner-set 2026-12-26: any single failure costs **at most 30 minutes** of outage; at most **5 minutes**
of committed data is lost in a disaster; **USD 300 a month** ceiling, all in.

## 1. Context & why now

The services are built and tested (auth 824, crypto 847, payment 639, notification 422, frontend 4144 tests, a
22-case browser suite, a whole-platform local stack). They have run publicly once, as a single-instance Docker
Compose demo (`infra/deploy/`, destroyed 2026-11-26). The MVP needs a production home.

Three plans exist in the repo and they disagree: `ARCHITECTURE.md` §8 and `infra/README.md` describe EKS, MSK,
RDS Multi-AZ, ElastiCache, CloudFront+WAF+ALB and three AWS accounts; `infra/deploy/` is one EC2 instance with
Compose and Caddy. At startup prices the first plan costs several times the ceiling (EKS control plane alone is
about USD 73/month, MSK and RDS Multi-AZ several hundred more), and the second fails the outage target on
any instance fault. This spec replaces both for production and amends `ARCHITECTURE.md` §8 (L1).

Measured facts this spec rests on, not assumed:

- **Memory at idle on the local stack (2026-12-26, `docker stats`):** crypto 702 MiB, payment 605, auth 547,
  notification 453, Kafka 996, Postgres 117, edge 33. The four Java services run with
  `-XX:MaxRAMPercentage=70` and no explicit heap.
- **No service uses Redis.** `grep -rl redis services/*/pom.xml services/*/src/main` finds nothing, so the
  ElastiCache line in `ARCHITECTURE.md` §5/§8 has no consumer and is dropped.
- **Which services can run two copies (read from source, 2026-12-26):**
  - auth, crypto and payment can. Every outbox relay accepts a duplicate send by design (consumers dedupe,
    `auth/.../OutboxRelay.java` Javadoc). Scheduled jobs hold ShedLock locks, and crypto's watchers shard over
    ShedLock (`WatcherRegistry`).
  - auth's signing keys come from configuration (`themistra.auth.jwt.*`). Two copies sign alike **only** with
    `JWT_REQUIRE_CONFIGURED=true` and the keys supplied; the demo never set them (L19).
  - **notification cannot.** `InappStreamRegistry` keeps live SSE connections in an in-memory map and the Kafka
    listener runs in one consumer group, so an event consumed by copy A never reaches a browser connected to
    copy B. It runs as one copy until that is fixed in the service (L19, FU-INFRA-1).
- **The demo served no app.** Its Caddy served a landing page and the API; there is no production image for
  the frontend (`frontend/` has no Dockerfile; the local stack runs the Vite dev server).
- **Email goes through SES** (`themistra.notification.email.transport=ses`; `smtp` is refused outside local).
- **KMS key types used by the code:** crypto signs with `ECDSA_SHA_256` (an `ECC_NIST_P256` `SIGN_VERIFY` key);
  auth wraps MFA seeds with `GenerateDataKey`/`Decrypt` on a symmetric key (`AES_256` data keys).
- **The ingress-nginx project is retired** (Kubernetes SIG Network, best-effort maintenance ended March 2026;
  no further releases or security fixes). The Ingress-annotation design in `ARCHITECTURE.md` §3.1 cannot be
  built on it; this spec uses the Gateway API with an NGINX data plane (L9).
- **CloudNativePG's in-tree Barman Cloud backup is deprecated** since 1.26 in favour of the Barman Cloud plugin,
  which needs cert-manager (L12).
- **Cloudflare free plan:** one rate-limiting rule per zone, no custom counting expressions; Tunnel replicas
  give failover, not load balancing (up to 25 replicas per tunnel).
- Lessons already paid for (see [`agents.md`](agents.md)): an edited security-group description replaced the
  instance and its disk; `cdk destroy` deleted the ECR repositories; a receipt store with no backup lost every
  receipt on teardown; clock skew broke token validation locally; anvil-style state files truncate on unclean
  shutdown.

## 2. Scope

**In scope**

- One production environment in one AWS account and region (`eu-west-1`, where the demo ran; Q2).
- An on-demand **rehearsal** environment from the same code with a different config file, created for drills
  and upgrades and destroyed after (Q3).
- CDK (Python) stacks: network, security (KMS), data (S3, ECR, SES), cluster (EC2, IAM, workload identity),
  budget and alarms.
- Ansible: OS baseline, kubeadm install and HA join, node upgrade, node replacement, certificate rotation,
  etcd snapshot and restore.
- In-cluster platform via Flux: Cilium, AWS EBS CSI driver, cert-manager, External Secrets Operator,
  workload identity webhook, NGINX Gateway Fabric, cloudflared, CloudNativePG + Barman Cloud plugin, Strimzi,
  observability (VictoriaMetrics, VictoriaLogs, Vector, Grafana, Alertmanager), the five workloads and their
  migrations.
- Cloudflare as code: tunnel, DNS, SSL/TLS settings, the one rate-limiting rule, WAF custom rules.
- CI: build and push signed arm64 images by digest; static checks for every infra layer; promotion by commit.
- Failure drills as acceptance (R40–R47) and the runbooks they produce.
- Retiring `infra/deploy/` once production passes its drills.

**Out of scope**

- Multi-region, multi-account (AWS Organizations) and a permanent staging environment: the ceiling does not
  allow them. The CDK code takes account and region as config so they can be added (L2).
- Nitro Enclaves for attestation (`ARCHITECTURE.md` §6.4 stretch goal).
- Fixing notification's in-memory SSE fan-out (a services change; FU-INFRA-1). This spec only pins it to one copy.
- Mainnet token allowlists and RPC provider contracts: configuration this platform carries, not decides.
- Autoscaling. Three fixed nodes; scaling out is a later decision (§10).

## 3. Requirements — acceptance criteria (EARS)

See [`requirements.md`](requirements.md).

## 4. Design — how to build it

See [`design.md`](design.md).

## 5. Data model & schema changes

No application schema changes. New platform state:

- CloudNativePG cluster `themistra-pg`: databases `auth`, `crypto`, `payment`, `notification`, one per service
  as `infra/README.md` requires, each with its migrating owner role and its runtime role.
- S3 buckets: receipts (Object Lock), chain observations (Object Lock), Postgres backups (WAL + base backups),
  etcd snapshots, workload-identity discovery documents, Ansible SSM transfer.
- Kafka topics as `KafkaTopic` resources, names from each service's `EventTopics`.

## 6. Package & file map

See [`design.md`](design.md) §6.

## 7. Tasks — ordered execution plan

See [`tasks.md`](tasks.md).

## 8. Test plan — named tests

Infra has no mutation harness. The equivalents, each a CI gate unless marked live:

| Layer | Check | Fails when |
|---|---|---|
| CDK | `pytest` assertion tests on the synthesized templates, one per R-number below | a security property is removed (e.g. `kms:Sign` granted to a second role, a stateful resource loses `RETAIN`) |
| CDK | `cdk-nag` (AwsSolutions pack), suppressions only with a written reason | a new finding appears |
| CDK | replacement guard: `cdk diff` parsed in CI; any `replace` on a stateful or network resource fails the job unless the commit message carries `Allow-Replace: <logical id>` | a change would replace an instance, volume, bucket, key or security group |
| Ansible | `ansible-lint` (production profile) and Molecule scenarios per role | a role is not idempotent (second run reports changes) |
| Kubernetes | `kubeconform` (strict, CRD schemas), `kube-linter`, and policy tests (`conftest`) for the rules in design §4a | a manifest lacks limits, probes, `runAsNonRoot`, a PDB, or a NetworkPolicy |
| Kubernetes | Flux tree applied to a throwaway `kind` cluster in CI | a manifest does not reconcile |
| Edge | `nginx -t` on the rendered NGINX config; a Cloudflare config dry-run (plan) | a route or limit does not parse |
| Live | drills R40–R47 on the rehearsal environment, then once on production before go-live | any target in §0 is missed |

Each drill writes its measured timings into `infra/platform/drills/<date>-<drill>.md`. A target is met only by a
recorded measurement.

## 9. Verification checklist — before raising a PR

- `cdk synth` clean, assertion tests and cdk-nag green, `cdk diff` read for `replace`.
- `ansible-lint`, Molecule green; a second playbook run reports `changed=0`.
- `kubeconform`, `kube-linter`, `conftest`, kind reconcile green.
- No secret, key, token, password or personal email address in the diff (agents.md).
- Cost table in design §4d re-measured if an instance type, volume size or paid feature changed.

## 10. Migration, rollout & rollback

1. Build and drill the rehearsal environment; destroy it.
2. Build production; run the drills there once (with no customer data).
3. Point the Cloudflare DNS records at the tunnel. Rollback is the same change in reverse; the demo stack stays
   rebuildable until production has run for 14 days, then `infra/deploy/` is removed (T30).
4. Scaling out later is adding worker-only nodes (an Auto Scaling group, Spot allowed) for stateless pods; the
   three control-plane nodes stay as they are.

## 11. Open questions for the author

See [`design.md`](design.md) §4b — Q1–Q10, decided 2026-12-26; four values still to be given.

Follow-ups raised by this spec, outside it:

- **FU-INFRA-1 (notification):** live in-app notifications reach only browsers connected to the copy that consumed
  the event. Fix in the service (e.g. a per-copy broadcast after commit), then raise notification to two copies.
