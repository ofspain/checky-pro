<!-- MODEL: Kimi 2.7 — Spec Design Challenge (before any task brief exists). Adversarial review only. -->

# infra · SPEC · Design Challenge

| | |
|---|---|
| **Spec** | `spec/infra/` (`INFRA-PROD1`, DRAFT v0.1) |
| **Model** | Kimi 2.7 |
| **Consumes** | `spec/infra/package.md` · `requirements.md` · `design.md` · `tasks.md` · `agents.md` |
| **Also read** | `ARCHITECTURE.md` §3.1, §5, §6.4, §8 · `infra/README.md` · `infra/deploy/` (the destroyed demo: `REBUILD.md`, `cdk/demo_stack.py`, `compose.prod.yaml`, `ansible/playbook.yml`) · `infra/local/edge/Caddyfile` · each service's `src/main/resources/application.properties` |
| **Do not read** | `infra/deploy/secrets/` (never) |
| **Produces** | `spec/infra/artifacts/00-spec-challenge.md` (exactly one artifact) |

The owner fixed these on 2026-12-26 and they are not up for redesign: three m7g.large nodes, one per AZ;
upstream Kubernetes (not k3s, not EKS); at most 30 minutes outage for a single failure; at most 5 minutes of data
loss; USD 300 a month; Cloudflare free plan. Challenge whether the spec **achieves** them, not the targets.

You are an adversarial reviewer. Do NOT redesign wholesale and do NOT implement. Find what would make this
platform fail in production or fail its own acceptance criteria:

- **Arithmetic.** Re-derive design §4d (cost) and §4e (memory). Is anything missing (e.g. a component's real
  footprint, a charge the table omits)? Does the two-node minimum in L17 really fit?
- **Quorum and failure modes.** etcd, Kafka KRaft and CloudNativePG each with three members across three AZs:
  what happens on each single failure, on a network partition, on a simultaneous reboot, on EBS impairment in one
  AZ? Does R1–R7 hold? Does R6's 5-minute loss hold for Kafka too, or only Postgres?
- **Security.** L5 (no inbound, public subnets, no NAT), L8 (self-hosted OIDC issuer for pod identity, IMDS
  blocking), R16–R23. Any path by which an application pod gets the node role, `kms:Sign`, or another service's
  secrets? Any way the public OIDC bucket leaks more than two documents?
- **Tool claims at the pinned versions.** NGINX Gateway Fabric rate limiting (R26), Cloudflare free-plan limits
  (R24, R25, the external probe), Cilium `toFQDNs` for AWS endpoints, the Barman Cloud plugin, Strimzi SCRAM over
  TLS on KRaft. Mark each claim the spec relies on as verified / unverified / false, with the source.
- **Contradictions** between `requirements.md`, `design.md`, `tasks.md`, `agents.md` and the code (a route, a
  port, a key type, a service's ability to run two copies).
- **Ordering hazards** in `tasks.md`: a task that needs something a later task builds.
- **Untestable requirements**: any R-number whose check cannot fail.

For each finding: **ID · Issue · Severity (blocker / major / minor) · Evidence (file:line or source URL) ·
Recommended spec amendment.** Findings only. Claims about the code must cite the file and line you read; a finding
without evidence will be rejected.
