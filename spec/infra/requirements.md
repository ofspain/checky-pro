# 3. Requirements — acceptance criteria (EARS)

Each requirement is independently checkable and names how it is checked: **[S]** a static CI check (CDK
assertion, cdk-nag, lint, policy test), **[K]** the kind reconcile in CI, **[L]** a live check or drill on the
rehearsal environment, recorded in `infra/platform/drills/`. Design references are to [`design.md`](design.md).

## Availability and recovery

- R1. WHILE any one node is stopped, THEN every public route SHALL keep answering, and each workload SHALL keep at
  least one Ready copy (notification's single copy is rescheduled), within 5 minutes of the node stopping. Live
  notification streams drop and reconnect once notification is Ready again; that is expected until FU-INFRA-1. The
  drill records the time until every rescheduled pod is Ready, not only whether it fits. [L]
- R2. WHEN a stopped node returns, THEN it SHALL rejoin the cluster and its Postgres and Kafka members SHALL catch
  up without an operator command. [L]
- R3. WHEN a node is lost for good (instance terminated, volume gone), THEN the `replace-node` playbook SHALL
  bring a new node into the cluster, with etcd, Postgres and Kafka back to three members, in under 30 minutes of
  operator time from the start of the run. [L]
- R4. WHEN the Postgres primary fails, THEN a replica SHALL be promoted and the services SHALL reconnect, with
  writes failing for at most 60 seconds, and no committed transaction SHALL be lost while at least one standby was
  synchronous (design L7). An alert SHALL fire whenever no standby is synchronous. [L]
- R5. WHEN one Kafka broker fails, THEN no acknowledged message SHALL be lost (replication factor 3,
  `min.insync.replicas` 2, producers `acks=all`), producers SHALL resume with a p99 stall of at most 10 seconds,
  and consumers SHALL resume within 30 seconds. [L]
- R6. IF the whole cluster is lost, THEN the platform SHALL be rebuilt from this repository, the S3 backups and
  the etcd snapshot within the full-loss target set by Q4, with the restored Postgres data at most 5 minutes older
  than the moment of loss. Kafka is not backed up: after the restore, every outbox row in auth, crypto and payment
  published within the configured margin before the restore point SHALL be re-published (the consumers dedupe), so
  no event that was published but unconsumed is lost. [L]
- R7. WHEN a node, Kubernetes or OS upgrade is applied, THEN it SHALL be applied one node at a time with the node
  drained first, and no public route SHALL fail for more than 30 seconds during the whole upgrade. [L]

## Data protection

- R8. WHEN Postgres commits a transaction, THEN its WAL SHALL reach the backup bucket within 5 minutes
  (`archive_timeout` 60 s), and an alert SHALL fire if the last archived WAL is older than 10 minutes. [S][L]
- R9. A full Postgres base backup SHALL be taken daily and kept for at least 30 days; a point-in-time restore to a
  new cluster SHALL be drilled before go-live and then quarterly. [S][L]
- R10. An etcd snapshot SHALL be written to S3 at least hourly and kept 7 days. [S][L]
- R11. Every stateful AWS resource (S3 buckets, KMS keys, ECR repositories, EBS volumes holding Postgres or Kafka
  data) SHALL have deletion protection or a `RETAIN` removal policy, so that destroying a stack deletes none of
  them. [S]
- R12. The receipt and observation buckets SHALL use S3 Object Lock in the mode and retention set by Q5, and no
  role SHALL hold `s3:BypassGovernanceRetention`, `s3:PutBucketObjectLockConfiguration` or a delete permission on
  them. [S]
- R13. Every EBS volume, S3 bucket and the etcd Secret store SHALL be encrypted at rest. [S][L]

## Security

- R14. No instance SHALL accept inbound traffic from the internet: no security-group rule SHALL allow any port
  from `0.0.0.0/0` or `::/0`. Administrative access SHALL be through SSM Session Manager only; no SSH key pair is
  created. [S]
- R15. Public traffic SHALL enter only through the Cloudflare Tunnel. From outside the VPC, no TCP handshake SHALL
  complete to any node's public address on ports 22, 80, 443, 2379, 2380, 6443, 7443, 9100, 10250, and a full
  `nmap -p-` scan of each node SHALL find no open port. [L]
- R16. ONLY the crypto service's workload role SHALL be able to call `kms:Sign` on the attestation key; ONLY auth's
  role SHALL be able to call `kms:GenerateDataKey`/`kms:Decrypt` on the MFA key-encryption key; ONLY payment's role
  SHALL write the receipt bucket; ONLY crypto's role SHALL write the observation bucket. [S][L]
- R17. A pod SHALL NOT be able to obtain the node's instance credentials: IMDSv2 required with a hop limit of 1,
  and a cluster-wide NetworkPolicy denying egress to `169.254.169.254` except for the exact namespaces and labels
  named in design L8 (the EBS CSI node plugin is not among them). A test pod in each application namespace SHALL fail
  to reach it. [S][L]
- R18. Every namespace SHALL default-deny ingress and egress; each workload SHALL be allowed exactly the
  connections listed in design §4c "Allowed flows". [S][L]
- R19. Every workload pod SHALL meet the Pod Security `restricted` profile (non-root, read-only root filesystem
  where the image allows, no privilege escalation, all capabilities dropped, `RuntimeDefault` seccomp), enforced by
  Pod Security Admission on every application namespace. [S][K]
- R20. Traffic between nodes SHALL be encrypted (Cilium WireGuard). Kafka clients SHALL authenticate (SCRAM-SHA-512
  over TLS) with one user per service and ACLs limited to that service's topics. Postgres connections SHALL use TLS
  with one role per service. WireGuard SHALL be proved live by `cilium encrypt status` on every node and a packet
  capture showing no plaintext pod traffic on the node interface. [S][L]
- R21. No secret value SHALL be stored in this repository. Secrets SHALL live in AWS SSM Parameter Store
  (SecureString, the customer-managed key) and reach pods through External Secrets Operator. A CI check SHALL fail
  if any parameter value exceeds the standard tier's 4 096 bytes. [S]
- R22. Images SHALL be referenced by digest, built in CI from this repository, and signed (cosign, keyless via
  GitHub OIDC); the cluster SHALL refuse an application image whose signature does not verify. [S][L]
- R23. The Kubernetes API server SHALL write an audit log of every write request and every Secret read, shipped
  to the log store and kept 90 days. [S][L]

## Edge

- R24. Cloudflare SHALL serve the public hosts with Always Use HTTPS, minimum TLS 1.2 and HSTS, through the
  tunnel to the in-cluster gateway's plain-HTTP ClusterIP service. Tunnel traffic is not subject to the zone's SSL
  mode; the mode SHALL stay Full (strict) so any non-tunnel origin is refused an unverified certificate. [S][L]
- R25. The Cloudflare rate-limiting rule SHALL limit requests to the path `/api/v1/verifications` to 2 per 10 seconds
  per IP, blocking for 10 seconds (the rule `infra/deploy/REBUILD.md` step 7 left undone); the exact 10 requests a
  minute per client is the gateway's (R26). (Amended 2027-01-02 by the owner, OQ-T18-5: the Free plan allows only a
  10-second period and block, and the path as the only request field; only POST uses that exact path.) [S][L]
- R26. The in-cluster gateway SHALL apply per-route request-rate limits, request-body size limits and timeouts
  from config (design §4c), keyed on the client address. Only cloudflared pods SHALL be able to reach the gateway
  (NetworkPolicy). The gateway SHALL take the client address from `X-Forwarded-For`, trusting only the cloudflared
  pods' addresses and reading it recursively (`NginxProxy.spec.rewriteClientIP`, mode `XForwardedFor`), so any
  value a client put in front of Cloudflare's entry is ignored and a request from any other peer is keyed on that
  peer's own address; limits SHALL be keyed on that address (`$binary_remote_addr`, never an empty key) and
  backends SHALL receive it as `X-Real-IP`. Limits are kept per gateway copy: each configured rate SHALL be the
  intended rate divided by the number of gateway copies, Cloudflare's rule (R25) remaining the strict edge limit.
  A spoofed header from a test pod SHALL be refused at the network. (Amended 2026-12-26 by the owner from S1's
  measurements, `infra/platform/drills/2026-12-26-s1-gateway.md`: the gateway cannot take the address from
  `CF-Connecting-IP`, and a header key leaves requests without it unlimited.) [S][L]
- R27. The gateway SHALL route exactly the public paths the local edge routes today (design §4c "Routes"), including
  `/.well-known/themistra-verification-keys` to crypto (design §4c), and SHALL answer 404 for actuator and internal
  (`/internal/**`) paths. The public keys URL embedded in receipts SHALL return the current verification keys. [S][L]
- R28. Two cloudflared copies SHALL run on different nodes; stopping either SHALL not interrupt service. [L]

## Workloads

- R29. Each service's Flyway migration SHALL run as a Kubernetes Job before its new Deployment rolls out, and a
  failed migration SHALL stop the rollout with the old copies still serving. [K][L]
- R30. Every workload SHALL declare CPU and memory requests, memory limits equal to requests, liveness and readiness
  probes on the actuator health groups, a PodDisruptionBudget, and a topology spread across zones. [S]
- R31. auth, crypto and payment SHALL run two copies on different nodes; notification SHALL run one copy until
  FU-INFRA-1 is fixed; the frontend SHALL run two copies. [S][L]
- R32. A rolling update SHALL replace copies one at a time (readiness gate, `preStop` delay, Spring graceful
  shutdown) and, under the peak load measured in T27, SHALL produce zero 5xx responses and a p99 latency at most
  twice the baseline. [L]
- R33. auth SHALL start only with configured JWT signing keys (`JWT_REQUIRE_CONFIGURED=true`), and two copies SHALL
  issue tokens the other copy and every resource server accept. [L]
- R34. Every node's clock SHALL be synchronized to the Amazon Time Sync Service, and an alert SHALL fire on an
  offset above 100 ms. [S][L]

## Operations

- R35. Every configurable value (instance type, volume sizes, replica counts, resource requests, retention periods,
  rate limits, alert thresholds, versions) SHALL come from one config file per environment
  (`infra/platform/config/<env>.yaml`) validated against a schema; no value is duplicated across layers. [S]
- R36. Metrics and logs from every node and workload SHALL be kept 30 days in-cluster; the alerts in design §4c
  "Paged alerts" SHALL be routed to the destination set by Q7. [S][L]
- R37. A change to anything in the cluster SHALL be made only by a commit Flux reconciles; Flux SHALL report drift
  and restore it within 10 minutes. [K][L]
- R38. An AWS Budgets alert SHALL fire at 80% and 100% of USD 300 a month, forecast and actual. [S]
- R39. Every AWS resource SHALL carry the tags `project`, `environment` and `owner-stack`. [S]

## Drills (acceptance; each recorded with timings)

- R40. Node stop and start (R1, R2).
- R41. Node replacement from nothing (R3).
- R42. Postgres primary kill (R4) and point-in-time restore to a new cluster (R9), measuring data lost.
- R43. Kafka broker kill (R5), counting produced vs consumed messages.
- R44. Rolling upgrade of every node (R7), with a public-route probe every second.
- R45. Full rebuild of the rehearsal environment from zero (R6), timed end to end.
- R46. Tunnel copy kill (R28), direct connections to each node (R15), the IMDS and header-spoofing probes (R17,
  R26) and the WireGuard proof (R20).
- R47. One node cut off from the other two by firewall rules for 10 minutes: no second Postgres primary accepts
  writes after the isolation timeout, etcd keeps a leader on the majority side, and the node rejoins cleanly.

## Added by the design challenge (v0.2)

- R48. The S3 gateway endpoint policy SHALL allow only: the platform's buckets, each by its exact name and only
  when owned by the platform's account; the regional ECR layer bucket; and the AWS-managed buckets the nodes' agents
  require, each by its exact regional name, listed in the config file (SSM Agent's `amazon-ssm-<region>` and
  `aws-ssm-<region>`; the task that chooses the node OS adds its package-repository bucket, if it has one). No
  wildcard region and no other bucket. (Amended by the owner 2026-12-27, T6: the original list would have blocked
  SSM Agent, the only administrative path.) [S]
- R49. The OIDC discovery bucket SHALL allow public `s3:GetObject` on exactly `.well-known/openid-configuration` and
  `keys.json`, and nothing else (no `ListBucket`, no other key). [S][L]
- R50. WHEN one API server stops, THEN every node's API proxy SHALL send new connections to a live one within 10
  seconds. [L]
- R51. A storage growth model per bucket and volume SHALL exist (T01) and be re-measured monthly; Object Lock objects
  SHALL move to Glacier Instant Retrieval after 90 days; the budget forecast SHALL include storage. [S]
