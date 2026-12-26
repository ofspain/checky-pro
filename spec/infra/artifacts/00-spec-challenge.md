# INFRA-PROD1 — Adversarial Design Challenge

| | |
|---|---|
| **Spec** | `spec/infra/package.md` / `requirements.md` / `design.md` / `tasks.md` |
| **Date** | 2026-12-26 |
| **Scope** | Find what would make the production platform fail, contradict the code, or be impossible to verify. No redesign, no implementation. |

This review reads the spec against the repository (`ARCHITECTURE.md`, `infra/README.md`, service `application.properties`, the local edge, existing deploy files) and a small set of primary-source vendor docs. Each finding cites the exact line(s) or URL that support it.

---

## 1. Summary

The spec is coherent as an owner intent, but several locked decisions rest on numbers that are not yet measured, on tool capabilities that depend on a version that is not pinned, or on safety properties that the current wording does not actually enforce. The most consequential risks are:

- **Memory and cost arithmetic is optimistic** (non-heap JVM overhead, data growth, and thin two-node margins).
- **Availability claims assume friendly failures only** (the API proxy, EBS impairment, and async Postgres replication are not yet hardened enough for the stated targets).
- **Security details are hand-waved** (OIDC bucket public-read scope, SSM parameter size, S3 endpoint policy, trust of `CF-Connecting-IP`).
- **Repository still advertises the old architecture** (`ARCHITECTURE.md` §8, `infra/README.md`, `infra/local/edge/Caddyfile`).
- **Several requirements are not yet testable as written**.

---

## 2. Findings

### 2.1 Arithmetic / cost / memory

#### INFRA-F01 — Cost table ignores data growth and long-term retention (High)

- **Evidence**: `spec/infra/design.md:197-201` (EBS/S3/KMS lines); `spec/infra/design.md:105-106` and `ARCHITECTURE.md:144` (7-year Object Lock retention); `spec/infra/requirements.md:35-36` (R12); `spec/infra/package.md:58` (observation snapshots 7 years).
- **Issue**: The cost model is a snapshot. Postgres WAL + daily base backups retained 30 days, etcd snapshots, 30-day metrics/logs, and chain-observation objects locked for 7 years will grow monotonically. Compliance-mode Object Lock prevents deletion, so the S3 bill is unbounded. The `$300` ceiling could be breached by storage alone within months.
- **Recommended spec amendment**: Add a data-growth model (GB/month per service), size backup retention and volumes from it, model lifecycle transitions to Glacier, and make R38 budget alerts include projected storage.

#### INFRA-F02 — Java memory budget ignores non-heap overhead (High)

- **Evidence**: `spec/infra/design.md:209-241` (capacity budget); `spec/infra/design.md:226` (auth/crypto/payment 768 MiB); `infra/deploy/compose.prod.yaml:20` (`JAVA_TOOL_OPTIONS: "-XX:MaxRAMPercentage=70.0"`); `services/auth/src/main/resources/application.properties:114` (no explicit heap cap).
- **Issue**: With `requests = limits = 768 MiB` and `MaxRAMPercentage=70`, the max heap is ~537 MiB. The remaining ~230 MiB must cover JVM metaspace, code cache, virtual-thread stacks (still native memory), direct buffers, JNI/native libs, and container overhead. Under load, OOMKills are likely; crypto, which talks to RPC providers and may hold native sockets, is especially at risk.
- **Recommended spec amendment**: Set explicit `-Xmx` / `-XX:MaxMetaspaceSize` from load tests; reserve at least 192 MiB for non-heap; add an OOM alert; raise Java memory to 1024 MiB if T27 measures any OOM.

#### INFRA-F03 — Postgres and Kafka memory budgets are local-idle estimates (Medium)

- **Evidence**: `spec/infra/design.md:229-230` (CNPG 768 MiB, Kafka 1280 MiB); `spec/infra/package.md:42` (local idle: Postgres 117 MiB, Kafka 996 MiB).
- **Issue**: A production CNPG primary with 100+ connections, `shared_buffers`, autovacuum, and WAL workers will use far more than 117 MiB. A Strimzi KRaft dual-role node under replication and consumer-group load will use far more than the idle local Kafka container.
- **Recommended spec amendment**: Treat the current numbers as placeholders; T27 must load-test both databases before go-live and update `design.md:209-241` with measured peaks.

#### INFRA-F04 — Two-node minimum margin is too thin (High)

- **Evidence**: `spec/infra/design.md:236-241` (10 300 MiB of 11 600 allocatable, 1.3 GiB spare); `spec/infra/requirements.md:9-10` (R1, 5-minute target).
- **Issue**: The 1.3 GiB spare is a static accounting. During a node failure, Kubernetes must reschedule evicted pods onto already-loaded nodes while control-plane and operator pods are also reacting. Memory limits equal requests, so any pod that briefly spikes is killed. A single operator upgrade or memory spike can prevent full rescheduling and miss R1.
- **Recommended spec amendment**: Target ≥25% spare on two nodes or accept that the ceiling forces an `r7g.large` upsize; add an R40 success criterion measuring actual pod reschedule time, not just theoretical fit.

#### INFRA-F05 — The `$246` cost figure is preliminary and not yet measured from AWS (Medium)

- **Evidence**: `spec/infra/design.md:190-192`; `spec/infra/agents.md` ("Measure before you write it down"); `spec/infra/tasks.md:10-11` (re-measure in T01).
- **Issue**: The table itself says it is partly measured, but it is placed in a locked design section and used to justify the `$300` ceiling. It can mislead a go/no-go decision.
- **Recommended spec amendment**: Add a prominent banner in `design.md:188-207` reading `PRELIMINARY — DO NOT USE FOR BUDGET UNTIL T01 UPDATES THIS TABLE`.

---

### 2.2 Quorum and failure modes

#### INFRA-F06 — Static NGINX API proxy lacks health-aware failover (High)

- **Evidence**: `spec/infra/design.md:59-62` (L11); `spec/infra/requirements.md:9-10` (R1); `spec/infra/requirements.md:16-17` (R4).
- **Issue**: L11 says the static-pod NGINX stream proxy forwards to all three API servers. The spec does not require `max_fails`, `fail_timeout`, or short `proxy_timeout`. With default settings, a failed backend can hang requests for 60 seconds. During a node failure, kubelets and operators may take far longer than R1/R4 allow to fail over.
- **Recommended spec amendment**: Specify the stream upstream block (`max_fails=2 fail_timeout=5s`, `proxy_timeout 5s`) in L11; add a Molecule test and an R40 drill that kills one API server and measures client failover time.

#### INFRA-F07 — Async Postgres replication can lose committed transactions on failover, breaching R6 (Critical)

- **Evidence**: `spec/infra/design.md:36-38` (async replication because 5-min loss allows it); `spec/infra/requirements.md:20-21` (R6 ≤5 min committed data lost); `spec/infra/requirements.md:27-28` (R8 WAL archive 60 s).
- **Issue**: R6 is interpreted as WAL archive lag, but a primary failure before a transaction has replicated to a standby loses that committed transaction regardless of WAL archiving. Asynchronous replication bounds nothing on failover. Under load, replication lag can exceed 5 minutes, directly violating R6.
- **Recommended spec amendment**: Either (a) switch to `synchronous_commit = remote_apply` with one synchronous standby and accept write-latency cost, or (b) redefine R6 as "data recoverable from backups after total cluster loss" and add a separate failover data-loss target measured in R42.

#### INFRA-F08 — EBS impairment / partial node failure is not handled (High)

- **Evidence**: `spec/infra/design.md:12-13` (instance-level protection); `spec/infra/requirements.md:9-10` (R1).
- **Issue**: If a node's EBS volume becomes impaired while the instance still runs, Postgres/Kafka cannot write but Kubernetes may not mark the node NotReady quickly. R1's 5-minute target can be missed because failing pods stay bound. The spec does not mention node fencing, `node-monitor-grace-period`, or `out-of-service` taints.
- **Recommended spec amendment**: Add a requirement and runbook for EBS impairment; configure short `node-monitor-grace-period` and `default-not-ready-toleration-seconds`; test node eviction in R41.

#### INFRA-F09 — Kafka broker failure still stalls producers (Medium)

- **Evidence**: `spec/infra/requirements.md:18-19` (R5); `spec/infra/design.md:38` and `spec/infra/design.md:230` (RF 3, min ISR 2, KRaft).
- **Issue**: With `acks=all`, producers block during leader election. R5 says "producers and consumers shall continue without losing an acknowledged message" — acknowledged messages are safe, but "continue" implies no pause, which is false for in-flight producers.
- **Recommended spec amendment**: Reword R5 to "no acknowledged message is lost; producers resume within X seconds" and add a measured target (e.g., p99 stall ≤10 s) in R43.

#### INFRA-F10 — Notification single copy rescheduling breaks streaming continuity (Medium)

- **Evidence**: `spec/infra/design.md:83-84` (FU-INFRA-1, one copy); `spec/infra/requirements.md:9-10` (R1); `spec/infra/requirements.md:87-88` (R31); `spec/infra/package.md:53-55` (in-memory SSE).
- **Issue**: R1 says every public route keeps answering. The single notification pod's SSE connections drop when it is rescheduled; reconnecting browsers may see errors until the pod is Ready again. The requirement is technically met within 5 minutes but is misleading for a streaming endpoint.
- **Recommended spec amendment**: Clarify R1 for `/notifications/*`: "the route becomes Ready within 5 minutes; live SSE connections are expected to reconnect". Or fix FU-INFRA-1 before go-live.

#### INFRA-F11 — AZ partition is out of scope but not explicitly excluded (Low)

- **Evidence**: `spec/infra/design.md:11-12` (one etcd member per AZ); `spec/infra/requirements.md:9-10` (single node failure only).
- **Issue**: The design has one member per AZ, which invites the assumption that an AZ failure is tolerated. A network partition that isolates one AZ leaves 2/3 members (good), but the minority member can cause confusion or split-brain if etcd heartbeats are not tuned.
- **Recommended spec amendment**: State explicitly that only single-node failures are in scope and document etcd heartbeat/election timeouts to make that safe.

---

### 2.3 Security

#### INFRA-F12 — OIDC discovery bucket public-read scope is not enforced by the spec (High)

- **Evidence**: `spec/infra/design.md:42-45` (L8); `spec/infra/requirements.md:47-49` (R16); `spec/infra/requirements.md:50-52` (R17).
- **Issue**: L8 says the bucket has "public read on those two objects only". The spec does not describe the bucket policy that makes that true. A prefix-based or misconfigured policy could expose the whole bucket.
- **Recommended spec amendment**: Add a CDK assertion test that grants `s3:GetObject` only for the exact `openid-configuration` and `jwks.json` keys and denies `s3:ListBucket`; record the policy ARN in the spec.

#### INFRA-F13 — SSM Parameter Store standard tier may not fit JWT private keys (High)

- **Evidence**: `spec/infra/design.md:66-68` (L13: standard tier); `services/auth/src/main/resources/application.properties:73-75` (JWT PEM keys); AWS docs [Parameter Store tiers](https://docs.aws.amazon.com/systems-manager/latest/userguide/parameter-store-advanced-parameters.html) (standard tier limit 4 KB).
- **Issue**: A 4096-bit RSA private key PEM can approach or exceed 4 KB. Standard tier also does not support rotation, so any future key rotation forces a move to Secrets Manager.
- **Recommended spec amendment**: Mandate ECDSA P-256 for JWT signing (consistent with crypto's attestation key) or move JWT keys to Secrets Manager; add a CI check that rendered SSM parameter sizes ≤4 KB.

#### INFRA-F14 — S3 gateway endpoint has no bucket policy restriction (High)

- **Evidence**: `spec/infra/design.md:31-32` (S3 gateway endpoint); `spec/infra/requirements.md:42-43` (R14).
- **Issue**: The gateway endpoint keeps S3 off the internet, but without an endpoint policy any instance or pod with credentials can talk to any S3 bucket. A leaked node or workload credential could exfiltrate data to an attacker-controlled bucket.
- **Recommended spec amendment**: Add a requirement and CDK test that the gateway endpoint policy permits only the platform buckets (receipts, observations, backups, etcd snapshots, OIDC discovery) and denies all others.

#### INFRA-F15 — Trust of `CF-Connecting-IP` is not specified (High)

- **Evidence**: `spec/infra/design.md:49-55` (L9); `spec/infra/requirements.md:70-71` (R24); `spec/infra/requirements.md:75-76` (R26).
- **Issue**: R26 says rate limits are keyed on `CF-Connecting-IP` "only when the request came through the tunnel". The spec does not say how the gateway determines "through the tunnel" or how it prevents a client inside the VPC from spoofing the header.
- **Recommended spec amendment**: Define the mechanism (e.g., cloudflared injects a shared-secret header, gateway accepts `CF-Connecting-IP` only from the cloudflared Service CIDR); test header spoofing in R46.

#### INFRA-F16 — NetworkPolicy IMDS exception is broad (Medium)

- **Evidence**: `spec/infra/design.md:46-47` (only EBS CSI controller and etcd-snapshot job may reach IMDS); `spec/infra/requirements.md:50-52` (R17).
- **Issue**: The exception is described by component name but not by exact labels/namespaces. The EBS CSI **node** daemonset runs on every node and may also need instance metadata; if it is included in the exception, a compromise of that daemonset exposes node credentials.
- **Recommended spec amendment**: Explicitly exclude the EBS CSI node daemonset from IMDS access; scope the NetworkPolicy to the exact controller labels and the etcd-snapshot job; add an R46 test that a generic pod cannot reach `169.254.169.254`.

#### INFRA-F17 — SSL/TLS "Full (strict)" semantics for a tunnel origin are unclear (Low)

- **Evidence**: `spec/infra/requirements.md:70-71` (R24); `spec/infra/design.md:49-55` (L9).
- **Issue**: With Cloudflare Tunnel, the public host terminates at the tunnel, not at the gateway's ClusterIP. "Full (strict)" mode applies to the origin server; for a tunnel this means the connection to cloudflared, not the in-cluster hop. The spec should be explicit so the Cloudflare tool does not misconfigure the zone.
- **Recommended spec amendment**: Clarify R24: "Full (strict) applies to the tunnel origin; the in-cluster gateway listens HTTP on its ClusterIP service".

---

### 2.4 Tool claims

#### INFRA-F18 — NGINX Gateway Fabric rate-limit support is unverified at the pinned version (High)

- **Evidence**: `spec/infra/design.md:53-55` (L9 fallback if it does not meet R26); `spec/infra/design.md:10` (version pinned in config); NGINX Gateway Fabric docs [Rate Limit Policy API](https://docs.nginx.com/nginx-gateway-fabric/traffic-management/rate-limit/).
- **Issue**: The fallback is acknowledged, but the gateway choice is not proven until T19. If the pinned version's `RateLimitPolicy` cannot key on `CF-Connecting-IP` or apply per-route limits, the fallback (Cilium Gateway + dedicated NGINX) adds an unbudgeted tool and memory cost.
- **Recommended spec amendment**: Make the rate-limit capability proof a pre-T17 spike; do not commit to the tunnel/gateway stack until R26 is demonstrated on the pinned version.

#### INFRA-F19 — Strimzi KRaft maturity depends on pinned version (Medium)

- **Evidence**: `spec/infra/design.md:38` (Strimzi KRaft); `spec/infra/tasks.md:67-69` (T21); Strimzi docs [Deploying and Managing Strimzi](https://strimzi.io/docs/operators/0.48.0/full/deploying) (ZooKeeper removed in 0.46).
- **Issue**: The spec does not pin the Strimzi or Kafka version. Older Strimzi versions required a feature gate for KRaft and marked it experimental. SCRAM-SHA-512 over TLS in KRaft mode must be verified for the chosen version.
- **Recommended spec amendment**: Pin Strimzi and Kafka versions in `config/prod.yaml`; add a CI policy that rejects KRaft feature gates marked experimental.

#### INFRA-F20 — Cilium `toFQDNs` rules for AWS endpoints are brittle (Medium)

- **Evidence**: `spec/infra/design.md:161-162` (allowed flows); `spec/infra/design.md:56-58` (L10 Cilium); Cilium docs [Layer 3 Policies](https://docs.cilium.io/en/stable/security/policy/layer3/).
- **Issue**: The design allows egress to AWS APIs only through named FQDNs. AWS service IPs change, and Cilium's DNS-to-IP mapping follows TTL. If a pod caches DNS or Cilium's mapping expires, a legitimate AWS call can be dropped. The spec also does not enumerate every required endpoint.
- **Recommended spec amendment**: List every required AWS endpoint per service in `design.md:149-163`; add a live test that services can still reach AWS after DNS TTL expiry; consider VPC interface endpoints for KMS/SSM/ECR/CloudWatch if budget allows.

#### INFRA-F21 — Cloudflare health checks are not available on the free plan (Medium)

- **Evidence**: `spec/infra/design.md:177-178` (external probe); Cloudflare docs [Health Checks](https://developers.cloudflare.com/health-checks) (Free: 0 checks).
- **Issue**: The paged-alert design lists "a Cloudflare health check if available on the free plan". Health checks require Load Balancing, which is not free. The design should not assume this as a fallback.
- **Recommended spec amendment**: Remove Cloudflare health checks from the design; rely on a free external uptime checker and the in-cluster `PublicProbeFailing` alert.

#### INFRA-F22 — Barman Cloud plugin memory cost is not budgeted (Low)

- **Evidence**: `spec/infra/design.md:63-65` (L12); `spec/infra/package.md:64-65` (in-tree Barman deprecated).
- **Issue**: cert-manager and the Barman Cloud backup jobs add memory and CPU that are folded into the generic "operators" line in `design.md:231`. Large base backups can spike Barman memory.
- **Recommended spec amendment**: Measure Barman backup job memory in T27 and add it explicitly to the capacity budget.

---

### 2.5 Contradictions

#### INFRA-F23 — `ARCHITECTURE.md` and `infra/README.md` still describe the old EKS plan (High)

- **Evidence**: `ARCHITECTURE.md:247-257` (EKS, MSK, RDS, ElastiCache, ALB+WAF+CloudFront); `infra/README.md:1-18` (EKS, RDS, MSK, ElastiCache, NAT); `spec/infra/design.md:5-9` (L1 amends them); `spec/infra/tasks.md:10-12` (T01 rewrites them).
- **Issue**: Until T01 rewrites them, the repo contains contradictory architecture documents. An implementer following the old documents will provision services that break the cost ceiling and do not match the new design.
- **Recommended spec amendment**: Add a superseded-by banner to `ARCHITECTURE.md` §8 and `infra/README.md` immediately, before T01 begins.

#### INFRA-F24 — `ARCHITECTURE.md` §5 still requires Redis/ElastiCache (High)

- **Evidence**: `ARCHITECTURE.md:143` (Redis session/token cache); `ARCHITECTURE.md:252` (ElastiCache); `spec/infra/package.md:45-46` (no service uses Redis); `spec/infra/design.md:7-8` (drops ElastiCache).
- **Issue**: The old architecture mandates ElastiCache, but no service consumes it. Implementing §5 literally wastes money and adds an unmaintained component.
- **Recommended spec amendment**: As part of T01, remove Redis/ElastiCache from `ARCHITECTURE.md` §5 and §8 or mark it as a future Phase 2+ option.

#### INFRA-F25 — Local edge routes `/.well-known/*` to auth, but verification keys live in crypto (High)

- **Evidence**: `infra/local/edge/Caddyfile:12` (`/.well-known/* -> auth:8080`); `spec/infra/design.md:142-145` (open item: crypto serves `/.well-known/themistra-verification-keys`); `ARCHITECTURE.md:181` (verification public keys at a well-known URL).
- **Issue**: R27 requires the gateway to route exactly the public paths the local edge routes today. If the local edge sends the well-known keys path to auth, the gateway will too, and the public verification endpoint will 404. The spec leaves this as a T19 open item, but R27 does not account for it.
- **Recommended spec amendment**: Resolve the open item before T19: measure the actual service that answers the keys endpoint, update both `infra/local/edge/Caddyfile` and the gateway routes, and add a test that the endpoint returns valid keys.

#### INFRA-F26 — `ARCHITECTURE.md` §3.1 still prescribes ingress-nginx (Medium)

- **Evidence**: `ARCHITECTURE.md:69-72`; `spec/infra/design.md:49-55` (L9); `spec/infra/package.md:61-63` (ingress-nginx retired).
- **Issue**: Same contradiction as F23 but specific to the edge. A task building §3.1 will choose the wrong controller.
- **Recommended spec amendment**: Rewrite `ARCHITECTURE.md` §3.1 to reference Gateway API + NGINX Gateway Fabric as the production edge.

---

### 2.6 Ordering hazards

#### INFRA-F27 — T19 gateway choice depends on version pinned in T17 (High)

- **Evidence**: `spec/infra/tasks.md:57-59` (T17 base layer); `spec/infra/tasks.md:62-64` (T19 edge); `spec/infra/design.md:53-55` (L9 fallback).
- **Issue**: If T19 discovers the pinned NGINX Gateway Fabric version cannot meet R26, the fallback may require changes to T17's installed components (Cilium Gateway, extra operator). This creates rework.
- **Recommended spec amendment**: Move the gateway/rate-limit capability proof to a pre-T17 spike (or fold it into T02/T03) so the base layer installs the correct stack once.

#### INFRA-F28 — Image digest commits may race with final service config (Medium)

- **Evidence**: `spec/infra/tasks.md:19-20` (T04 images); `spec/infra/tasks.md:70-72` (T22 workloads); `spec/infra/design.md:75-78` (L16 config file).
- **Issue**: T04 builds images and updates digests. If prod env vars and feature flags (e.g., `JWT_REQUIRE_CONFIGURED=true`) are not finalized until T22, the digest commit may be reverted or amended.
- **Recommended spec amendment**: T04 produces and pushes images; the `gitops/apps/` digest update should be finalized as part of T22's config review, not automatically in T04.

#### INFRA-F29 — T18 tunnel credential must exist in SSM before T19 deploys cloudflared (Low)

- **Evidence**: `spec/infra/tasks.md:60-61` (T18 Cloudflare tool); `spec/infra/tasks.md:62-64` (T19 cloudflared ×2).
- **Issue**: The tunnel credential is generated by Cloudflare at tunnel creation time and must be in SSM before `ExternalSecret` can fetch it. The ordering is correct, but the dependency should be explicit.
- **Recommended spec amendment**: Add an explicit `dependsOn` or task note: T19 cannot run until the SSM parameter `/platform/cloudflare/tunnel-credential` exists.

---

### 2.7 Untestable requirements

#### INFRA-F30 — R15 "no answer" is ambiguous (Medium)

- **Evidence**: `spec/infra/requirements.md:45-46` (R15).
- **Issue**: "A request to a node's public address on any port SHALL get no answer" does not define "no answer" (TCP timeout, RST, ICMP prohibited) and "any port" is impractical to test exhaustively.
- **Recommended spec amendment**: Define "no answer" as "no TCP handshake completes and no HTTP response on ports 22, 80, 443, and the node-exporter port"; the R46 drill samples these ports.

#### INFRA-F31 — R20 node-to-node encryption is hard to verify without Hubble (Medium)

- **Evidence**: `spec/infra/requirements.md:58-60` (R20); `spec/infra/design.md:56-58` (L10, Hubble off by default).
- **Issue**: Static checks can confirm WireGuard is enabled, but a live proof requires packet capture or Hubble. Hubble is disabled to save memory.
- **Recommended spec amendment**: Add an R46 drill that enables Hubble temporarily (or runs `tcpdump`) and confirms inter-node traffic is WireGuard-encapsulated.

#### INFRA-F32 — R6 "at most 5 minutes of committed data lost" is not testable without a failure model (High)

- **Evidence**: `spec/infra/requirements.md:20-21` (R6); `spec/infra/design.md:36-38` (async replication).
- **Issue**: As noted in F07, "committed data lost" could mean unarchived WAL, un-replicated transactions, or backup interval. The drill cannot sample every failure moment.
- **Recommended spec amendment**: Split R6 into (a) "backup/WAL recoverable data is ≤5 minutes old" and (b) "failover data loss ≤X seconds"; measure (a) in R45 and (b) in R42.

#### INFRA-F33 — R5 "continue" lacks a continuity metric (Medium)

- **Evidence**: `spec/infra/requirements.md:18-19` (R5).
- **Issue**: The requirement does not define how long producers/consumers may stall during broker failure.
- **Recommended spec amendment**: Add measurable targets, e.g., "producer p99 stall ≤10 s, consumer p99 lag increase ≤30 s", and record them in R43.

#### INFRA-F34 — R4 "writes failing for at most 60 seconds" depends on app retry behavior (Medium)

- **Evidence**: `spec/infra/requirements.md:16-17` (R4); `services/auth/src/main/resources/application.properties:23-24` (Hikari connection timeout 5000 ms); `services/payment/src/main/resources/application.properties:17`; `services/crypto/src/main/resources/application.properties:16`.
- **Issue**: The 60-second target is plausible only if every service retries on transient Postgres errors. The spec does not require that, and the current `application.properties` only set Hikari timeouts.
- **Recommended spec amendment**: Add a requirement that prod profiles configure short connection timeouts, small pools, and explicit retry on transient `SQLException`; validate in R42.

#### INFRA-F35 — R32 "shall not drop in-flight requests" needs load level and metric (Medium)

- **Evidence**: `spec/infra/requirements.md:89-90` (R32).
- **Issue**: The requirement is clear in intent but not testable without a defined load and success criterion.
- **Recommended spec amendment**: Define "in-flight" as requests active during the update at N RPS with p99 latency ≤X ms and zero 5xx; require a load generator in R44.

#### INFRA-F36 — R37 drift restoration needs a time bound (Low)

- **Evidence**: `spec/infra/requirements.md:103-104` (R37); `spec/infra/design.md:70-71` (L14).
- **Issue**: Flux can detect drift, but the spec does not say how quickly it must restore it.
- **Recommended spec amendment**: Add a target, e.g., "manual `kubectl edit` changes are reverted within the configured reconcile interval (5 minutes)"; test in a drill.

---

## 3. Cross-cutting concerns

### 3.1 Object Lock compliance mode conflicts with `agents.md`

- **Evidence**: `spec/infra/agents.md` ("Never apply Object Lock compliance mode to anything that must be destroyable"); `spec/infra/design.md:105-106` (recommend compliance mode 7 years); `ARCHITECTURE.md:144` (7-year observations).
- **Issue**: The agents rule exists because compliance mode cannot be undone. Tax-ready 7-year retention is a product requirement, but it may also conflict with data-subject erasure obligations. The spec treats this as an owner decision in Q5, but it should be explicit.
- **Recommended spec amendment**: In Q5, document the legal review and any exception process; consider governance mode for some object classes if compliance mode is not legally defensible.

### 3.2 Autoscaling is out of scope, but peak capacity is unproven

- **Evidence**: `spec/infra/design.md:100` (autoscaling out of scope); `spec/infra/package.md:100` (out of scope).
- **Issue**: If T27 shows the three-node cluster cannot handle expected peak, there is no plan other than upsizing to `r7g.large`, which breaks the ceiling.
- **Recommended spec amendment**: Set a go-live peak-load cap; make T27 a gate before production build.

### 3.3 Rehearsal Spot instances may interrupt time-sensitive drills

- **Evidence**: `spec/infra/design.md:94-95` (Q1); `spec/infra/tasks.md:84-86` (T27).
- **Issue**: Spot interruptions during R40-R46 invalidate timings and waste operator time.
- **Recommended spec amendment**: Use on-demand instances for rehearsal drills or document that a Spot interruption aborts the drill.

---

## 4. Recommended freeze blockers

Before the spec is frozen, the following should be resolved or amended:

1. **F07** — Define the real Postgres failover data-loss target and how it is enforced.
2. **F12, F13, F14, F15** — Close the security gaps around OIDC bucket public scope, SSM parameter size, S3 endpoint policy, and `CF-Connecting-IP` trust.
3. **F18, F19** — Pin NGINX Gateway Fabric and Strimzi/Kafka versions and prove the required features.
4. **F23, F24, F25, F26** — Reconcile `ARCHITECTURE.md`, `infra/README.md`, and `infra/local/edge/Caddyfile` with the new platform design.
5. **F04** — Prove the two-node minimum with measured load, not spreadsheet math.

---

## 5. Sources checked

- `spec/infra/package.md`
- `spec/infra/requirements.md`
- `spec/infra/design.md`
- `spec/infra/tasks.md`
- `spec/infra/agents.md`
- `ARCHITECTURE.md`
- `infra/README.md`
- `infra/local/edge/Caddyfile`
- `infra/deploy/compose.prod.yaml`
- `services/auth/src/main/resources/application.properties`
- `services/payment/src/main/resources/application.properties`
- `services/crypto/src/main/resources/application.properties`
- `services/notification/src/main/resources/application.properties`
- AWS Parameter Store tier docs: https://docs.aws.amazon.com/systems-manager/latest/userguide/parameter-store-advanced-parameters.html
- NGINX Gateway Fabric rate limiting: https://docs.nginx.com/nginx-gateway-fabric/traffic-management/rate-limit/
- Strimzi KRaft docs: https://strimzi.io/docs/operators/0.48.0/full/deploying
- Cilium `toFQDNs`: https://docs.cilium.io/en/stable/security/policy/layer3/
- Cloudflare Health Checks: https://developers.cloudflare.com/health-checks
