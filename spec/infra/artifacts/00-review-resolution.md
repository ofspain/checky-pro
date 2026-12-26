# INFRA-PROD1 — Resolution of the spec design challenge

Consumes `00-spec-challenge.md` (Kimi 2.7, commit bd6fee39). Every finding that states a fact was checked against
the code or a primary source before it was accepted or rejected; the check is named. Amendments land in spec v0.2.

| ID | Verdict | Check made | Amendment |
|---|---|---|---|
| F01 storage growth | **Accepted** | Object Lock objects can still change storage class by lifecycle rule; growth is real and unmodelled | R51: growth model per bucket and volume in T01, Glacier Instant Retrieval transition after 90 days for locked objects, budget forecast includes storage |
| F02 Java non-heap | **Accepted** | `MaxRAMPercentage=70` of 768 MiB is 537 MiB heap (arithmetic correct) | §4e: explicit `-Xmx`, `-XX:MaxMetaspaceSize`, `-Xss`; at least 224 MiB non-heap per pod; `OOMKilled` alert; values from T27 |
| F03 PG/Kafka figures | **Accepted** | they were local idle numbers, as the spec said | §4e marks them placeholders; T27 measures under load |
| F04 two-node margin | **Partly accepted** | arithmetic correct (10 300 of 11 600) | R1 now measures time to reschedule. The 25% spare target is **rejected**: it forces r7g.large and breaks the owner's ceiling; instead T27 is a go/no-go gate and a miss goes to the owner (L17) |
| F05 cost banner | **Accepted** | — | §4d banner |
| F06 API proxy failover | **Accepted** | NGINX stream defaults: `proxy_connect_timeout` 60 s, `max_fails=1 fail_timeout=10s` | L11 sets connect timeout 2 s, `max_fails=1 fail_timeout=10s` explicit; R50 measures failover ≤ 10 s |
| F07 async failover loss | **Accepted** (critical) | CloudNativePG supports quorum synchronous replication with `dataDurability: preferred` (CNPG replication docs) | L7 now: `synchronous: {method: any, number: 1, dataDurability: preferred}`. Single failure loses no committed transaction; if both standbys are gone, writes continue unsynchronized (alerted). Cost: one cross-AZ round trip per commit |
| F08 EBS impairment | **Accepted** | — | L2: `node-monitor-grace-period` 20 s, stateless tolerations 30 s; runbook applying the `out-of-service` taint; drill R41 includes a frozen volume |
| F09 / F33 Kafka stall | **Accepted** | — | R5 reworded with producer p99 stall ≤ 10 s, consumers resumed ≤ 30 s |
| F10 SSE reconnect | **Accepted** | — | R1 says live streams reconnect after the notification copy is back |
| F11 AZ partition | **Partly accepted** | the etcd split-brain claim is **false**: Raft commits need a majority, so an isolated member cannot accept writes. The Postgres case is real: CloudNativePG's primary isolation check (stable and on by default since 1.27) shuts an isolated primary after the liveness timeout, and the primary lease blocks early promotion | R47: one-node partition drill; L7 pins CNPG ≥ 1.27 and sets the liveness timeout explicitly |
| F12 OIDC bucket scope | **Accepted** | — | R49 with CDK assertion: `s3:GetObject` on the two exact keys, no `ListBucket`, nothing else public |
| F13 SSM 4 KB | **Rejected on the measurement, check kept** | auth signs with RSA 3072 (`SigningKeyMaterial.java:29`); a 3072-bit PKCS#8 PEM measured **2 484 bytes** (`openssl genpkey`, 2026-12-26). Changing auth's algorithm is out of scope (L19) | R21 adds a CI check that every rendered parameter is ≤ 4 096 bytes |
| F14 S3 endpoint policy | **Accepted** | — | R48: gateway endpoint policy names the platform buckets plus the ECR layer bucket for the region |
| F15 CF-Connecting-IP trust | **Accepted** | — | R26: NetworkPolicy lets only cloudflared pods reach the gateway; the gateway takes the client address from `CF-Connecting-IP` on that hop only and strips client-supplied `X-Forwarded-For`/`X-Real-IP` |
| F16 IMDS exception | **Accepted** | — | L8/R17: EBS CSI node plugin excluded, given its metadata from the Kubernetes API; exceptions by exact namespace and labels |
| F17 Full (strict) | **Accepted** | — | R24 clarified: tunnel traffic is not subject to the SSL mode; Full (strict) is kept for any non-tunnel origin |
| F18 / F27 gateway proof | **Accepted** | — | new spike S1 before T17; L9's fallback decided there |
| F19 Strimzi | **Partly accepted** | Strimzi removed ZooKeeper in 0.46, so KRaft is the only mode and there is no experimental gate to reject | Pin Strimzi ≥ 0.46 and the Kafka version in config; SCRAM-over-TLS proved in S2 |
| F20 toFQDNs | **Partly accepted** | — | §4c lists every AWS endpoint per service; live check after DNS TTL expiry in T22. Interface endpoints **rejected** (about USD 7 per endpoint per AZ; the ceiling does not allow them) |
| F21 CF health checks | **Accepted** | Cloudflare Health Checks: not available on Free (Cloudflare docs) | removed; the external probe is a free third-party uptime checker |
| F22 Barman memory | **Accepted** | — | §4e line; measured in T27 |
| F23 / F24 / F26 stale docs | **Accepted, done now** | — | superseded banners added to `ARCHITECTURE.md` §3.1, §5, §8 and `infra/README.md` in this commit; T01 still rewrites them |
| F25 verification keys | **Accepted** (real bug) | crypto serves it (`VerificationKeysController.java:17`, public per `PublicEndpoints.java:16`); receipts embed `KMS_PUBLIC_KEYS_URL` (`infra/local/compose.yaml:204` points at the internal host); the edge sends `/.well-known/*` to auth (`Caddyfile:12`) | §4c route: the exact path to crypto, ahead of auth's `/.well-known/*`; `KMS_PUBLIC_KEYS_URL` is the public URL; R27 checks it returns the keys. The local edge gets the same route in T19 |
| F28 digest race | **Accepted** | — | T04 builds and pushes only; digests are committed from T22 on |
| F29 tunnel credential | **Accepted** | — | T19 states the SSM parameter dependency |
| F30 R15 "no answer" | **Accepted** | — | R15 defines it and the sampled ports |
| F31 WireGuard proof | **Accepted** | — | R20: `cilium encrypt status` plus a packet capture on the node interface in R46 |
| F32 R6 split | **Accepted** | — | R4 (failover loss) and R6 (total loss) split; R6 also covers Kafka (below) |
| F34 retry on SQLException | **Partly accepted** | all four services set Hikari `connection-timeout=5000` and pool 10 (each `application.properties`) | the 60-second window is measured in R42. A retry mandate is **rejected**: it changes four services; if R42 fails, a follow-up is raised (L19) |
| F35 R32 load | **Accepted** | — | R32 measured at T27's peak with zero 5xx |
| F36 R37 time bound | **Accepted** | — | reverted within 10 minutes |
| §3.1 Object Lock vs erasure | **Accepted into Q5** | — | Q5 notes receipts may carry personal data; the owner decides with legal advice |
| §3.2 peak load | **Accepted** | — | Q10: the expected peak; T27 is a gate before T28 |
| §3.3 Spot during drills | **Accepted** | — | Q1: an interruption aborts the drill, which is rerun |

**Found while resolving, not raised by the review:** on a total loss, Kafka loses events not yet consumed, and the
outbox rows that produced them are already marked published, so nothing re-sends them. The consumers are idempotent,
so the recovery is to re-publish every outbox row newer than the restore point minus a margin. That is now part of R6.
