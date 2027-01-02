# 7. Tasks — ordered execution plan

Execute in order. Each task leaves every static check in [`package.md`](package.md) §8 green and changes no live
resource except where it says **live**. A task that touches AWS reads `cdk diff` before deploying (agents.md).
Each task runs through the 14-phase pipeline; for infra, the mutation step is replaced by the checks in §8
(an assertion test or policy rule that fails when the property is removed).

## Spikes (before any task that installs into a cluster)

- **S1. Gateway capability proof.** On a throwaway `kind` cluster, at the versions to be pinned: NGINX Gateway
  Fabric routes from design §4c, per-route rate limits keyed on `CF-Connecting-IP`, body-size limits, streaming
  with no buffering for `/notifications/*`. Result recorded in `infra/platform/drills/`. If R26 cannot be met, L9's
  fallback goes to the owner before T17.
- **S2. Data-layer capability proof.** On `kind`: CloudNativePG at the pinned version with quorum synchronous
  replication `dataDurability: preferred` and the isolation check; Strimzi ≥ 0.46 KRaft with SCRAM-SHA-512 over TLS
  and ACLs. Pins written into the config file.

## Foundation

1. **Re-measure and record.** Pull current prices from the AWS Price List API for every row of design §4d and
   correct the table. Write `docs/adr/` entry "Production on self-managed Kubernetes" (L1). Rewrite
   `infra/README.md` and `ARCHITECTURE.md` §3.1, §5, §8 to match this spec and point here.
2. **Layout, config and CI gates.** Create `infra/platform/` (design §6), `config/schema.json`, `prod.yaml`,
   `rehearsal.yaml`, the config renderer, and `.github/workflows/infra.yml` running every §8 static check on an
   empty skeleton (R35).
3. **Service production readiness.** Do exactly L19: auth keys required; frontend `Dockerfile` (multi-stage,
   arm64, unprivileged NGINX, `/app` base path, the landing page and `/r/*` included); probe groups and graceful
   shutdown in each prod profile; the outbox producer in auth, crypto and payment built from Spring Boot's Kafka
   properties (S2 AC6b's change). Tests in each service for the profile values, and a test per service that a
   `spring.kafka.*` security setting reaches its outbox producer.
4. **Images.** `.github/workflows/images.yml`: build arm64 images for the five workloads, push by digest to ECR,
   sign with cosign keyless, attach an SBOM (R22). It does not commit digests: those are committed from T22 on,
   once the production config is final (review F28).

## AWS (CDK, Python)

5. **CDK app and guards.** `cdk/app.py` reading the config file; tagging aspect (R39); cdk-nag; the `cdk diff`
   replacement guard (§8). Assertion-test harness.
6. **Network stack.** VPC across three AZs, public subnets only, no NAT gateway, S3 gateway endpoint, the node
   security group with intra-group rules only and no internet ingress (L5, R14). Never edit a security-group
   description (agents.md).
7. **Security stack.** The three KMS keys and their key policies (design §4c "KMS keys", R16); rotation on the
   symmetric keys; termination protection; `RETAIN`.
8. **Data stack.** Receipt and observation buckets with Object Lock per Q5 (R12); backup, etcd-snapshot,
   SSM-transfer and OIDC-discovery buckets; ECR repositories with `RETAIN` and a lifecycle rule; the SES domain
   identity with DKIM for the Q6 domain. All `RETAIN` (R11, R13). The GitHub OIDC identity provider and the
   image-push role (OQ-T04-1): trusted only by `repo:ofspain/checky-pro:ref:refs/heads/main`, allowed
   `ecr:GetAuthorizationToken` and, on the five `themistra/*` repositories only, the layer-upload, `PutImage` and
   read actions; its ARN and the registry are set as the repository variables `AWS_IMAGES_ROLE_ARN` and
   `ECR_REGISTRY` that `images.yml` reads (T4).
9. **Cluster stack.** Three instances per L2; encrypted gp3 root volumes; the node role (L8); the IAM OIDC
   provider and one role per service bound to `system:serviceaccount:<ns>:<sa>` (R16); outputs written for the
   Ansible inventory.
10. **Ops stack.** AWS Budgets alerts (R38); EC2 status-check alarms; the alert route from Q7; a CloudTrail trail
    of management events to a `RETAIN` bucket (created in the data stack, L6) with log-file validation (OQ-T01-2; GuardDuty and Security Hub stay
    out under the ceiling, ADR-0005).
11. **Rehearsal deploy (live).** Deploy stacks 6–10 to the rehearsal environment. Check R14 from outside.

## Hosts and Kubernetes (Ansible)

12. **Baseline role.** OS image per config (Ubuntu 24.04 LTS arm64 recommended), unattended security updates
    without automatic reboot, chrony with the Amazon Time Sync Service (R34), kernel modules and sysctls for
    Kubernetes, swap off, containerd with the systemd cgroup driver, log rotation. Molecule.
13. **API proxy role** (L11): the static-pod NGINX stream proxy. Molecule.
14. **kubeadm bootstrap (live, rehearsal).** Init on the first node with the OIDC issuer (L8), Secret encryption
    at rest (L13), the audit policy (R23), Pod Security defaults; join the other two as control-plane nodes;
    remove the control-plane taint; install Cilium (L10) and bootstrap Flux. Idempotent: a second run changes
    nothing.
15. **etcd snapshots.** Hourly snapshot to S3 with 7-day retention (R10); a restore playbook, rehearsed.
16. **Lifecycle playbooks.** `upgrade` (one node at a time: drain, upgrade kubeadm/kubelet/OS, reboot, uncordon,
    wait for Ready and for Postgres/Kafka to be healthy), `replace-node` (remove the etcd member, rejoin, wait for
    data members), `rotate-certs` (R3, R7).

## Cluster platform (Flux)

17. **Base layer** (after S1 and S2). Flux layout with `dependsOn` (L14); EBS CSI driver and the gp3 `Retain` StorageClass;
    metrics-server; cert-manager; External Secrets Operator with the SSM store; the pod-identity webhook;
    namespaces with PSA `restricted` and default-deny NetworkPolicies (R18, R19).
18. **Cloudflare tool.** `cloudflare/cf.py plan|apply`: tunnel, DNS records, SSL/TLS settings (R24), the
    rate-limiting rule (R25), WAF custom rules; the redirect zones and the email records of design §4b Q6
    (`checkychain.org`, `.ng`, `.com.ng` to `checkychain.com`; DKIM, MAIL FROM, DMARC, and the non-sending
    zones' null MX, SPF and DMARC). Plan output reviewed in the PR.
19. **Edge.** Needs the tunnel credential parameter written to SSM by T18. NGINX Gateway Fabric, the Gateway and the routes from design §4c with limits and timeouts (R26,
    R27); cloudflared ×2 (R28); the verification-keys route to crypto (design §4c), and the same route in
    `infra/local/edge/Caddyfile` with `KMS_PUBLIC_KEYS_URL` set to the public URL.
20. **Postgres.** CloudNativePG operator and the Barman Cloud plugin; cluster `themistra-pg` (three instances,
    anti-affinity by zone, TLS); the four databases and roles; WAL archive and daily backups (R8, R9). The
    operator is sized explicitly (S2: limits 1 CPU / 512 Mi), runs under a PriorityClass above the workloads, and
    `CNPGOperatorUnavailable` pages (owner 2026-12-26: failover is the operator's job; starved in S2 run 4, it
    never promoted). Handoff rules from `infra/platform/drills/2026-12-26-s2-data.md`.
21. **Kafka.** Strimzi operator; three dual-role KRaft nodes, one per zone; RF 3, `min.insync.replicas` 2; TLS
    listener with SCRAM-SHA-512 users and ACLs per service (R5, R20); `KafkaTopic` resources from each service's
    `EventTopics`. Measure Kafka's memory under load (design §4e).
22. **Workloads.** Per service: Deployment, Service, ServiceAccount (with its role), ExternalSecrets, ConfigMap
    from config, migration Job ordered before the Deployment (R29), probes, resources, PDB, topology spread,
    NetworkPolicy from design §4c (R30–R33); frontend and landing.
23. **Observability.** VictoriaMetrics, vmagent, VictoriaLogs, Vector (node logs, pod logs, API audit log),
    Grafana with a platform dashboard and one per service, Alertmanager with the design §4c alerts, the external
    probe (R23, R36). A runbook per alert.

## Prove it

24. **End-to-end on rehearsal (live).** `infra/local/bin/smoke`-equivalent against the rehearsal hostname:
    register, verify email, sign in, create an invoice, pay on a testnet, receipt issued, verification page
    answers; the browser suite pointed at the rehearsal host.
25. **Drills R40–R43 (live, rehearsal).** Recorded with timings.
26. **Drills R44–R47 (live, rehearsal).** Recorded with timings; then destroy the rehearsal environment.
27. **Capacity measurement (live), a go/no-go gate for T28.** Under a load test at the expected peak (Q10), record memory and CPU per pod and node; correct requests and design §4e; confirm the two-node minimum
    fits (L17).

A miss in T27 goes to the owner with the measured numbers before T28 starts.

## Production

28. **Production build (live).** Stacks, hosts, Flux; the drills repeated once with no customer data.
29. **Cut-over (live).** Cloudflare records to the tunnel (design §10); watch for 24 hours.
30. **Retire the demo.** After 14 days in production, remove `infra/deploy/` and its runbook, keeping the
    Cloudflare zone notes that remain true. Update the memory and the MVP feature document.
