# 4. Design — how to build it

## 4a. LOCKED decisions — implement exactly, do NOT deviate

- L1. **Self-managed upstream Kubernetes on EC2, built with kubeadm** (owner, 2026-12-26: "stick with k8s… start
  off with standard"). Not EKS (its control plane alone is about USD 73 a month, a quarter of the ceiling), not
  k3s. This amends `ARCHITECTURE.md` §8 ("Compute: EKS", "Kafka: MSK", "Database: RDS Multi-AZ", "Cache:
  ElastiCache", "Edge: ALB + WAF + CloudFront", "IaC: CDK (TypeScript)", "Environments: three accounts") and
  `infra/README.md`; T01 rewrites both to point here. Version: the newest Kubernetes minor that has at least one
  patch release and is supported by every component in L9–L14, pinned in config (R35).
- L2. **Three nodes, m7g.large (Graviton, 2 vCPU, 8 GiB), one per availability zone** (owner, 2026-12-26). Every
  node is a control-plane node with stacked etcd and also runs workloads (the control-plane taint is removed).
  Instances are fixed (not an Auto Scaling group), each with a fixed private address, IMDSv2 only with hop limit 1,
  termination and stop protection, and EC2 simplified automatic recovery on. Failure detection is tuned for a
  three-node cluster: `node-monitor-grace-period` 20 s, and stateless pods tolerate `not-ready`/`unreachable` for
  30 s (not the default 300 s). A node that is up but whose volume is impaired is taken out with the
  `node.kubernetes.io/out-of-service` taint by runbook, so its stateful pods can move. Account, region, instance type, AZs
  and sizes are config, not code.
- L3. **Targets** (owner, 2026-12-26): single-failure outage ≤ 30 minutes (R1–R5 aim far lower); committed-data
  loss ≤ 5 minutes (R8); ≤ USD 300 a month all in (R38, §4d).
- L4. **Layer ownership — one tool per layer, no overlap.**
  - CDK (Python, `aws-cdk-lib` v2) owns every AWS resource.
  - Ansible owns the hosts: OS baseline, container runtime, kubeadm init/join/upgrade, etcd snapshots, node
    replacement. It reaches hosts over SSM (`community.aws.aws_ssm`, as the demo did); there is no SSH.
  - Flux owns everything inside the cluster after bootstrap. Ansible installs only what Flux needs to start: the
    CNI (Cilium, then handed to Flux to manage) and Flux itself.
  - A small Python tool (`infra/platform/cloudflare/`) owns Cloudflare settings through its API, with a plan
    (diff) and an apply mode. Its token lives in SSM.
  - Nothing is created in a console. A one-off console action during an incident is written into the
    runbook and brought back into code the same day.
- L5. **No inbound internet path to any instance.** Nodes sit in public subnets so they can reach RPC providers,
  Cloudflare and AWS APIs without a NAT gateway (about USD 35 a month saved), but their security group allows no
  inbound rule from outside the VPC. The only public entry is the Cloudflare Tunnel, which dials out. The S3
  gateway endpoint (free) keeps S3 traffic off the internet; interface endpoints (about USD 7 each per AZ) are not
  used.
- L6. **Stateful AWS resources live in their own stacks with `RETAIN`** and termination protection: the security
  stack (KMS keys) and the data stack (S3 buckets, ECR repositories). Destroying the network or cluster stacks
  deletes no data. EBS volumes created by the CSI driver use a `Retain` reclaim policy.
- L7. **Data stays in the cluster, on EBS, replicated by the application.** Postgres is CloudNativePG ≥ 1.27 (three
  instances, one per AZ, quorum synchronous replication `synchronous: {method: any, number: 1, dataDurability:
  preferred}`: a commit waits for one of the two standbys, so a single failure loses no committed transaction, at
  the cost of one cross-AZ round trip per commit; if both standbys are gone, writes continue unsynchronized and
  R4's alert fires. The primary isolation check stays on, with the liveness timeout set explicitly in config); Kafka is Strimzi in KRaft mode (three dual-role nodes, one per AZ). Each
  member's data is a gp3 EBS volume from the EBS CSI driver, bound to its zone (`WaitForFirstConsumer`), so it
  survives the replacement of its instance.
- L8. **Workload identity, not the node role.** Without EKS there is no built-in pod identity, so the cluster is
  its own OIDC issuer: the API server's service-account issuer is a public S3 URL holding the discovery document
  and JWKS (a dedicated bucket, public read on those two objects only), registered as an IAM OIDC provider, and
  the amazon-eks-pod-identity-webhook injects web-identity credentials. Each service gets its own IAM role bound to
  its service account (R16). The node role holds only what the node itself needs (ECR pull, SSM, EBS CSI volume
  actions on tagged volumes, the etcd-snapshot prefix) and is unreachable from application pods (R17). The EBS CSI
  controller and the etcd-snapshot job, matched by exact namespace and labels, are the only pods allowed to reach
  the instance metadata service. The EBS CSI node plugin is not: it takes its instance metadata from the Kubernetes
  API instead.
- L9. **Edge: Cloudflare Tunnel → NGINX Gateway Fabric (Gateway API) → services.** The community ingress-nginx
  controller is retired (no security fixes since March 2026), so the Ingress-annotation design in
  `ARCHITECTURE.md` §3.1 is replaced with Gateway API `HTTPRoute`s on NGINX Gateway Fabric, keeping NGINX as the
  data plane. Two cloudflared copies on different nodes send to the gateway's ClusterIP service. TLS terminates at
  Cloudflare and inside the tunnel; the hop from cloudflared to the gateway stays in the node-to-node WireGuard
  mesh (R20). Proved in S1 (2026-12-26, NGF 2.9.2, 82/82): routes, limits, body size and streaming meet R26/R27.
  Rules S1 measured: one `Exact` route per limited path (a policy on a method-split route is never programmed);
  a rate-limit key change gets a new policy name (NGINX refuses an in-place key change, keeps the old config, and
  NGF still reports the policy Programmed — hence the `NginxReloadFailed` alert); never test a body limit equal to
  NGINX's 1 MiB default. Had NGF's rate-limit support not met R26 at the pinned version, the fallback is Cilium's built-in Gateway API implementation plus a dedicated NGINX for limits; the owner
  decides at that point.
- L10. **CNI: Cilium** with kube-proxy replacement, WireGuard node-to-node encryption, NetworkPolicy enforcement
  and Hubble relay off by default (memory, §4e). Pod Security Admission `restricted` on every application
  namespace.
- L11. **Kubernetes API high availability without a load balancer.** Each node runs a static-pod NGINX stream
  proxy on `127.0.0.1:7443` forwarding to all three API servers, with `proxy_connect_timeout 2s` and
  `max_fails=1 fail_timeout=10s` set explicitly (the defaults wait 60 s on a dead backend; R50); kubelets and in-cluster clients use it. kubeadm's
  `controlPlaneEndpoint` is that address, and the API server certificates carry every node address and
  `127.0.0.1`. Operators reach the API through an SSM port-forward to any node.
- L12. **Postgres backups:** CloudNativePG Barman Cloud plugin (not the deprecated in-tree `barmanObjectStore`),
  WAL archived continuously to the backup bucket with `archive_timeout` 60 s, a daily base backup, 30-day retention
  (R8, R9). cert-manager is installed because the plugin needs it.
- L13. **Secrets:** AWS SSM Parameter Store (standard tier, SecureString under the platform's customer-managed key)
  through External Secrets Operator. Not Secrets Manager (USD 0.40 per secret per month buys rotation nothing here
  uses yet). Kubernetes Secrets are encrypted at rest in etcd with a key held only on the control-plane nodes'
  disks and in SSM (R13).
- L14. **GitOps: Flux** (lighter than Argo CD, §4e). One `Kustomization` per layer with explicit `dependsOn`
  (CRDs → operators → data → services). Images by digest; CI opens the commit that changes a digest (R22, R37).
- L15. **Observability in the cluster:** VictoriaMetrics (single node) with vmagent, VictoriaLogs with Vector,
  Grafana, Alertmanager; 30-day retention on a gp3 volume. The services already expose `/actuator/prometheus`.
  Alerts go to the destination from Q7.
- L16. **Configuration:** one file per environment, `infra/platform/config/<env>.yaml`, validated by a JSON Schema
  in CI, read by CDK, Ansible (as vars) and a generator that writes Flux `ConfigMap`/values overlays. No value is
  typed twice (R35). Spring services keep flat `application.properties` and receive values as environment
  variables (platform rule).
- L17. **Capacity:** every workload has requests = limits for memory and a measured request (§4e). The cluster is
  sized to run everything with three nodes and to run every workload's minimum (one copy of each Java service, two
  Postgres and two Kafka members) on two. A node loss may leave second copies Pending until it returns; that is
  expected, and R1 checks it.
- L18. **One environment always on.** Production only. The rehearsal environment is the same code with
  `config/rehearsal.yaml` (same shape, on-demand instances like production), created for a drill or an upgrade
  rehearsal and destroyed after (Q3). **Amended by the owner 2026-12-28 (T9's design challenge):** Spot is no longer
  allowed in rehearsal, because AWS refuses stop and termination protection (L2) on Spot Instances; three nodes for
  a 4-hour drill cost about USD 1.10 on demand.
- L19. **Service changes this spec requires, and no others:** `JWT_REQUIRE_CONFIGURED=true` with keys from SSM
  for auth; a production frontend image (static build served by unprivileged NGINX under `/app`); separate
  liveness and readiness groups and `server.shutdown=graceful` in each service's prod profile if not already set;
  notification pinned to one copy (FU-INFRA-1); **and (owner, 2026-12-26, from spike S2) auth, crypto and payment
  build their outbox producer from Spring Boot's Kafka properties, then add their own settings (`acks=all`,
  idempotence, serializers), so SCRAM-over-TLS reaches the producer from environment variables (S2 AC6: as built
  it stayed PLAINTEXT, never published, and was OOM-killed against the TLS port; done in T3).** **And (owner,
  2026-12-27, from T4's design challenge) the two `FROM` lines of each service `Dockerfile` are pinned to their
  multi-arch index digests, the same versions as before, and nothing else in those files changes (done in T4).**
  **And (owner, 2026-12-28, from T9's design challenge) payment stops setting an Object Lock mode and retain-until
  date on each receipt (`ReceiptStore`, compliance for 7 years), so S3 applies the bucket's default lock from Q5;
  as written, every receipt in rehearsal was locked for 7 years and the rehearsal bucket could never be deleted
  (done in T9).** Anything else a task finds is
  raised as a follow-up, not done under this spec.

## 4b. Owner decisions (decided 2026-12-26: "go with your recommendations, eu-west-1, 2 hours")

| Q | Decision | Needed by |
|---|---|---|
| Q1 | ~~Spot for the rehearsal environment only~~ **On-demand everywhere** (owner, 2026-12-28: L2's protection cannot be enabled on Spot; L18) | T11 |
| Q2 | `eu-west-1` | T05 |
| Q3 | Rehearsal environment on demand, destroyed after use | T11 |
| Q4 | Full-loss recovery target **2 hours** (R6, R45) | T26 |
| Q5 | Compliance mode, 7 years, receipts and observations, in production; governance mode, 1 day, in rehearsal. **Legal check on receipt personal data before go-live** (T28 does not start without it) | T08 / T28 |
| Q6 | **Decided (owner, 2027-01-02).** **App site `checkychain.com`:** the landing page at `/`, the app at `/app`, and the routes of §4c's application site. **Verification site `verify.checkychain.com`:** permanent, since payment embeds it (`KMS_PUBLIC_KEYS_URL`) in every receipt. **Email sending domain `notify.checkychain.com`**, verified in SES with DKIM, with a custom MAIL FROM `bounce.notify.checkychain.com`. The sender is `Checkychain <no-reply@notify.checkychain.com>`, not the service's default `no-reply@checky.pro`, and every emailed link points at the app site. DMARC on `checkychain.com` starts at `p=none` with reports, then moves to `p=reject`. **`checkychain.org`, `checkychain.ng` and `checkychain.com.ng` redirect** (301, path and query kept) to `checkychain.com` at Cloudflare's edge, with a Redirect Rule per zone and no origin. They never send mail: each gets a null MX, SPF `v=spf1 -all` and DMARC `p=reject`. **`www.checkychain.com` 301s to `checkychain.com`** the same way (owner, 2027-01-02, FU-T18-1). `checkychain.com` must be added as a Cloudflare zone first; only `.com.ng` is one today | T08 (SES), T18 (DNS, redirects) |
| Q7 | A dedicated ops address on the product domain plus a chat webhook; never the owner's personal email. **Address decided (owner, 2027-01-02): `ops@checkychain.com`**, received through Cloudflare Email Routing (forward only). **The webhook is still to be given** | T10, T23 |
| Q8 | 1-year Compute Savings Plan, no upfront, bought after the first production month | after T29 |
| Q9 | Three independent mainnet RPC providers per chain: **names still to be given** | T22 |
| Q10 | Expected launch peak: **figure still to be given** | T27 |

A task that needs a value still to be given stops at that point and asks; it does not invent one.

The options as they were put to the owner:

- **Q1. Rehearsal Spot instances.** Recommend Spot for the rehearsal environment only (it lives hours; about 60%
  cheaper) and on-demand for production. A Spot interruption during a timed drill aborts that drill, which is rerun.
- **Q2. Region.** Recommend `eu-west-1`, where the demo ran and the CDK bootstrap already exists. `af-south-1`
  (Cape Town) is closer to Nigerian users but costs about 20–30% more and has fewer instance types; Cloudflare
  already serves static assets from Lagos, so only API calls feel the distance.
- **Q3. Rehearsal environment on demand, not permanent.** Recommend yes (L18): a permanent second environment
  doubles the bill.
- **Q4. Full-loss recovery target.** The 30-minute target is met for any single failure. Rebuilding everything
  from backups (new instances, kubeadm, Flux, Postgres restore) is not a 30-minute job. Recommend a 2-hour target
  for that scenario, confirmed by R45.
- **Q5. Object Lock mode and retention.** Compliance mode cannot be shortened or removed by anyone, including the
  root account. `ARCHITECTURE.md` §5 asks for 7 years for observations. Recommend: compliance mode, 7 years, for
  both buckets in production; governance mode, 1 day, in the rehearsal environment so it can be destroyed. Chain
  observations are public chain data, but receipts may carry merchant or payer identifiers, so a right-to-erasure
  request could not be honoured for them; decide with legal advice before go-live.
- **Q6. Hostnames and email domain.** Which hosts serve the app, the API and the public verification page (the
  demo used `checkychain.com.ng`; the local edge splits app and verification across two sites), and which domain
  sends email (the notification service's default sender is `no-reply@checky.pro`, a different domain, which must
  be verified in SES with DKIM).
- **Q7. Where alerts go.** An alert address or a chat webhook (Telegram, Slack). It must not be the account
  owner's personal email (agents.md). Recommend a dedicated ops address on the product domain plus a chat webhook.
- **Q8. Savings Plan.** A 1-year Compute Savings Plan with no upfront payment cuts compute from about USD 199 to
  about USD 145 a month. Recommend buying it after the first production month, once the instance choice has held.
- **Q9. Mainnet RPC providers.** Production needs three independent RPC providers per chain for crypto's 2-of-3
  quorum. Their cost is outside this spec's estimate if they are paid plans.
- **Q10. Expected peak load.** Requests a second and payments an hour at launch peak. T27 load-tests at this
  figure and is a go/no-go gate before production (T28).

## 4c. VERBATIM artifacts — copy exactly, do not paraphrase

### Routes (from `infra/local/edge/Caddyfile`, measured 2026-12-26)

Application site:

```
/.well-known/themistra-verification-keys   (exact; before auth's /.well-known/*)  -> crypto:8080
/oauth2/* /login /login/* /logout /connect/* /.well-known/* /userinfo /error /default-ui.css
/accounts /accounts/* /admin /admin/* /api-keys /api-keys/*        -> auth:8080
/api/v1/*                                                           -> payment:8083
/notifications/*   (streaming: no response buffering, no read timeout under 1 h)  -> notification:8082
/app*                                                               -> frontend (static)
/  /logo.png  /r/*                                                  -> landing page (static)
anything else                                                       -> 404
```

Public verification site:

```
/.well-known/themistra-verification-keys          -> crypto:8080
/api/v1/verifications  /api/v1/verifications/*   -> payment:8083
/  /logo.png  /r/*                                -> landing page (static)
anything else                                     -> 404
```

`/internal/**` and `/actuator/**` are never routed (R27). **Verification keys (resolved v0.2, review F25):** crypto serves
`/.well-known/themistra-verification-keys` (`VerificationKeysController.java:17`, public per `PublicEndpoints.java`),
and payment embeds `KMS_PUBLIC_KEYS_URL` in every receipt. Both sites route that exact path to `crypto:8080`, ahead
of auth's `/.well-known/*`, and `KMS_PUBLIC_KEYS_URL` is the public URL on the verification host. The local edge
gets the same route in T19 (today it sends the path to auth, and `infra/local/compose.yaml:204` points receipts
at the internal host).

### Allowed flows (NetworkPolicy; everything else denied)

```
cloudflared            -> gateway:80
gateway                -> auth:8080, crypto:8080 (verification keys), payment:8083, notification:8082,
                          frontend:8080, landing:8080, its NGF controller:8443 (agent)
payment                -> crypto:8080, auth:8080 (token, JWKS), postgres, kafka, S3
crypto                 -> auth:8080 (JWKS), postgres, kafka, KMS, S3, RPC providers:443
auth                   -> postgres, kafka, KMS, the breach check (api.pwnedpasswords.com:443, auth-service R10)
notification           -> auth:8080 (JWKS), postgres, kafka, SES
migration jobs         -> postgres
all services           -> kube-dns
vmagent                -> every pod's metrics port
```

AWS API endpoints are reached on 443 through the internet path (S3 through the gateway endpoint); Cilium
`toFQDNs` rules name each one, so "internet:443" is never open-ended:

```
auth          kms.<region>.amazonaws.com, sts.<region>.amazonaws.com, api.pwnedpasswords.com (T22 S1)
crypto        kms.<region>, sts.<region>, s3 (endpoint), the RPC provider hosts from config
payment       sts.<region>, s3 (endpoint)
notification  email.<region>.amazonaws.com, sts.<region>
ESO           ssm.<region>, sts.<region>
EBS CSI ctrl  ec2.<region>, sts.<region>
etcd snapshot s3 (endpoint)
cloudflared   region1.v2.argotunnel.com, region2.v2.argotunnel.com (7844 TCP and UDP), api.cloudflare.com
```

Interface VPC endpoints would remove these internet paths but cost about USD 7 per endpoint per AZ, which the
ceiling does not allow.

### Paged alerts (initial set; thresholds are config)

```
NodeNotReady > 2m              EtcdMemberDown / EtcdNoLeader      APIServerDown on any node
PostgresPrimaryUnavailable     PostgresReplicationLag > 60s       WALArchiveAge > 10m
BaseBackupAge > 26h            EtcdSnapshotAge > 2h               KafkaUnderReplicatedPartitions > 0 for 5m
KafkaOfflinePartitions > 0     PodCrashLooping                    DeploymentReplicasUnavailable > 10m
VolumeUsage > 80%              NodeMemoryAvailable < 10%          ClockOffset > 100ms
CertificateExpiry < 14d        TunnelConnectorsDown (< 2)         PublicProbeFailing (external, 2 of 3 checks)
OutboxBacklogAge > 5m          WatcherLag (crypto) > config       ProviderDisagreementRate > config
HeldPaymentsOpen > 0 (ticket, not page)                           BudgetForecast > 80%
PodOOMKilled                   PostgresNoSynchronousStandby       WALArchiveFailing
NginxReloadFailed (any data-plane copy logs [emerg])
CNPGOperatorUnavailable > 2m (failover needs it: S2 run 4)
```

The external probe runs outside the cluster on a free third-party uptime checker (Cloudflare Health Checks are not
on the free plan), so a dead cluster can still page.

### KMS keys

```
attestation   : ECC_NIST_P256, SIGN_VERIFY       -> kms:Sign for crypto's role only; kms:GetPublicKey for crypto
mfa-kek       : SYMMETRIC_DEFAULT, ENCRYPT_DECRYPT -> GenerateDataKey/Decrypt for auth's role only
platform      : SYMMETRIC_DEFAULT                -> EBS, S3 default encryption, SSM SecureString
```

## 4d. Cost estimate (eu-west-1, on-demand, 730 h/month)

> **Rates measured; quantities partly estimated (T01, 2026-12-26).** Every rate is from AWS's public price-list
> files (offer version and SKU per rate in `infra/platform/drills/2026-12-26-t01-prices.md`). Node count, volume
> sizes and key count are spec values. The usage quantities marked *estimate* (data between AZs, S3 contents,
> requests, email) are re-measured in T27 and then monthly (R51).

Computed by `infra/platform/tools/cost_model.py` from the rate card, the config file and the usage inputs; the
line-by-line breakdown (S3 storage classes and requests, KMS keys and request kinds) is in the drill record's table.

| Item | Basis | Quantity | USD/month |
|---|---|---|---|
| 3 × m7g.large | 0.091/h × 730 × 3 | spec | 199.29 |
| EBS gp3 | 3 × (30 GB root + 20 GB Postgres + 20 GB Kafka) + 20 GB metrics/logs = 230 GB × 0.088; no IOPS or throughput above baseline | spec | 20.24 |
| Public IPv4 | 3 × 0.005/h × 730 (Elastic IPs are billed the same) | spec | 10.95 |
| Data between AZs | 134 GB × 0.02 (0.010 each side): metrics scraping dominates (measured 0.8 MB per round of service scrapes), then Kafka RF 3, Postgres streaming, logs | estimate | 2.67 |
| S3 | 40 GB Standard (30 daily base backups, WAL, etcd snapshots, locked objects < 90 days) × 0.023, Glacier IR after 90 days at 0.004, 70,000 PUTs, 50,000 GETs | estimate | 1.30 |
| KMS | 3 keys × 1.00; 100,000 symmetric requests × 0.03/10k; 10,000 `kms:Sign` × 0.15/10k | spec + estimate | 3.45 |
| ECR | 7 GB (0.70 GB a release, measured, × 10 kept) × 0.10 | estimate | 0.70 |
| SES | 5,000 emails × 0.0001 | estimate | 0.50 |
| CloudWatch Logs | REJECT-only VPC flow logs (T6): 1 GB × 0.57 ingested, kept 14 days at 0.03/GB-month | estimate | 0.58 |
| CloudWatch | 6 status-check alarms × 0.10 | estimate | 0.60 |
| SSM Parameter Store | standard parameters only | spec | 0.00 |
| Cloudflare | free plan | owner | 0.00 |
| **Total** | | | **≈ 240** |
| With a 1-year no-upfront Compute Savings Plan (Q8) | m7g.large 0.069/h (measured) | | **≈ 192** |

Headroom on demand is about USD 60. RPC provider plans (Q9) and AWS Budgets are not included. Cross-AZ pricing is
listed two ways in the eu-west-1 file (USD 0.00 xAZ rows and USD 0.010 regional rows, both from 2026-12-01); the
table uses the higher until the first bill shows which applies. Storage grows every month and Object Lock objects
can never be deleted early; the 12-month forecast (R51) reaches about USD 244 from storage alone.

## 4e. Capacity budget (memory, per node 8 GiB)

**Estimated, to be measured in T21 and T27.** T21 measured Kafka on a laptop (`infra/platform/drills/2026-12-30-t21-kafka-memory.md`): brokers peak 864 MiB under saturating load, and 842 MiB of anon memory at the full 2000/s on CI (the page cache takes the rest, so `memory.peak` reads the limit), so 1280 holds; Strimzi's operators peak 265 (cluster) and 156 + 219 (entity), sized 384 each. The Java figures are the measured local idle numbers plus room for
load; the Postgres and Kafka figures are placeholders (local idle was 117 and 996 MiB). Java pods run with an
explicit heap (`-Xmx`, `-XX:MaxMetaspaceSize`, `-Xss`) leaving at least 224 MiB of each pod for non-heap memory
(at 768 MiB: `-Xmx512m`), and `PodOOMKilled` is paged. Barman Cloud backup jobs and cert-manager are counted in the
operators line until T27 measures them.

| Per node (×3) | MiB |
|---|---|
| OS, containerd, kubelet, system reserved | 700 |
| etcd | 300 |
| kube-apiserver | 600 |
| controller-manager + scheduler | 150 |
| API proxy (L11), Cilium agent, EBS CSI node, Vector (limit 192; kind peak 81), node-exporter (64; 12) | 450 |
| **Not available to workloads** | **≈ 2200** |
| Allocatable to pods | ≈ 5800 |

| Cluster-wide pods | Copies × MiB | Total |
|---|---|---|
| auth, crypto, payment | 2 × 768 each | 4608 |
| notification | 1 × 640 | 640 |
| frontend + landing | 2 × 32 each | 128 |
| Postgres (CNPG) | 3 × 768 | 2304 |
| Kafka (Strimzi, dual-role); T21 measured anon peak 842 at 2000/s (CI run 23; 864 on the laptop), heap 640 | 3 × 1280 | 3840 |
| Operators: Flux, CNPG, Strimzi (+ entity operator), ESO, cert-manager, pod-identity webhook, Cilium operator | — | 1700 |
| Gateway data plane 2 × 96, its controller 80, cloudflared 2 × 64; T19 measured peaks 48 and 43 | — | 400 |
| Monitoring: VictoriaMetrics 384, VictoriaLogs 256 + audit 128, vmagent 256, vmalert 64, Alertmanager 64 + 32, Grafana 384 + its sidecar 128, kube-state-metrics 128; T23 kind peaks (CI run 21, little data) 204, 86, 5, 109, 10, 17 + 10, 251 + 99, 27 | — | 1824 |
| **Total requested** | | **≈ 15400 of 17400** |

On two nodes (11 600 allocatable): one copy of each Java service (2944), two Postgres (1536) and two Kafka (2560)
members, operators, gateway, cloudflared and monitoring (3924) come to about 11 000, so the minimum fits with
about 0.6 GiB to spare (it was 1.3 GiB before T23 measured Grafana: OOM-killed at 192 MiB, now 384). This margin is thin. If T27 measures less, the order of cuts is: Java heaps tuned
explicitly (`-Xmx`, `-XX:MaxMetaspaceSize`, fewer threads); monitoring retention or Grafana moved off-cluster;
then the instance size (r7g.large, 16 GiB, about USD 35/month more per node, which breaks the ceiling at three
nodes) is put back to the owner.

## 6. Package & file map

```
infra/platform/
  config/            schema.json, prod.yaml, rehearsal.yaml
  cdk/               app.py, stacks/{network,security,data,cluster,ops}.py, constructs/, tests/
  ansible/           inventory (generated from stack outputs), roles/{baseline,containerd,kubeadm,etcd_snapshot,
                     api_proxy}, playbooks/{bootstrap,upgrade,replace-node,rotate-certs,restore-etcd}.yml, molecule/
  gitops/            clusters/<env>/ (Flux entry), infrastructure/{cilium,ebs-csi,cert-manager,eso,pod-identity,
                     gateway,cloudflared,cnpg,strimzi,observability}/, apps/{auth,crypto,payment,notification,
                     frontend,landing}/
  cloudflare/        cf.py (plan|apply), settings for each environment
  policy/            conftest rules for §8
  drills/            recorded drill results
  runbooks/          one per alert and per playbook
  tools/             config renderer, cdk-diff replacement guard
frontend/Dockerfile
.github/workflows/   infra.yml (static checks), images.yml (build, sign, push, digest commit)
```
