# ADR-0005: Production on self-managed Kubernetes (kubeadm) on three EC2 nodes

- **Status:** accepted · 2026-12-26 · records `spec/infra/` (INFRA-PROD1) L1–L3; supersedes `ARCHITECTURE.md` §8's
  EKS/MSK/RDS plan for production
- **Prices:** measured from AWS's public price-list files on 2026-12-26
  ([`infra/platform/drills/2026-12-26-t01-prices.md`](../../infra/platform/drills/2026-12-26-t01-prices.md)); the EKS
  and Fargate rates below are from `AmazonEKS` @ 20261215231041 and `AmazonECS` @ 20261210175500, eu-west-1

## Context

The owner's targets (spec/infra design §0, decided 2026-12-26):
- an outage of no more than 30 minutes and at most 5 minutes of data lost;
- survive losing one Availability Zone;
- full rebuild after total loss in 2 hours;
- USD 300 a month on AWS, with Cloudflare on its free plan.

The workloads are four Spring Boot services, a SPA, Postgres and Kafka, about 14.7 GiB of memory requests (design
§4e). The services need Postgres and Kafka from the start.

## Decision

Production runs upstream Kubernetes, installed with kubeadm, on three m7g.large instances in eu-west-1, one per AZ.
Each node is both control plane and worker. Postgres (CloudNativePG) and Kafka (Strimzi) run in the cluster with
three members each. The edge is Cloudflare → Cloudflare Tunnel → Gateway API (NGINX Gateway Fabric). CDK in
Python builds the AWS side, Ansible the nodes, Flux the cluster contents. One AWS account.

## Options considered

| Option | Measured monthly cost (USD) | Why not |
|---|---|---|
| **kubeadm on 3 × m7g.large (chosen)** | **239.70** on demand, 191.52 with a Compute Savings Plan | — |
| EKS with the same 3 nodes | 239.70 + 73.00 control plane (0.10/h) = **312.70** | over the ceiling before any growth; extended support adds 0.50/h if a minor ages out |
| ECS on Fargate (ARM) for the services, data on EC2 | services alone ≈ 130 at minimum sizes (7 Java tasks at 0.5 vCPU/1 GB, 4 web tasks at 0.25 vCPU/0.5 GB: 0.03238/vCPU-h, 0.00356/GB-h; the Java services idle at 547–702 MiB, so real tasks need more); Postgres and Kafka still need three nodes or RDS/MSK | two platforms to run; over the ceiling |
| k3s on the same nodes | same as chosen | the owner chose upstream Kubernetes ("start off with standard"); k3s's embedded datastore and bundled components would differ from upstream docs and tooling |
| One larger instance | lower | one AZ: an AZ or instance loss is a full outage, which breaks the 30-minute target; no quorum for etcd, Postgres or Kafka |

## Consequences

What we save is the EKS fee (USD 73 a month) and the managed-data premium. What we take on:
- **Control plane:** etcd quorum, an hourly etcd snapshot and its restore (T15), the API-server proxy on every
  node (L11, T13), certificate rotation, and upgrades one node at a time, rehearsed first (T16; drill R44).
- **Identity for pods:** the cluster is its own OIDC issuer, with a public discovery bucket, an IAM OIDC provider
  and the pod-identity webhook (L8), where EKS would provide this.
- **Data:**
  - Postgres failover is done by an operator we run (CNPG). WAL and base backups go to S3, and point-in-time
    restore is drilled (R42).
  - Kafka is a Strimzi KRaft cluster that we size and upgrade ourselves.
- **Node replacement:** a lost node is rebuilt by the `replace-node` playbook (T16) in under 30 minutes of operator
  time (R3; drill R41).
- **Observability and alerting** run inside the cluster (L15), with the EC2 status checks in CloudWatch as the
  outside view.

**Not taken on yet:** CloudTrail is added in T10 (management events to S3; the first trail has no event charge).
GuardDuty and Security Hub are deferred under the USD 300 ceiling; revisit with the first Savings Plan or a
budget increase (OQ-T01-2, frozen 2026-12-27).

Every one of these has a drill (R40–R47) on the rehearsal environment before go-live, and the drill records are the
evidence a target is met.

## Risks

- **A starved operator stops failover.** In S2 run 4, a memory-starved node restarted the CNPG operator 8 times
  and no failover happened. The operator now has fixed CPU and memory, a priority above the services, and the
  `CNPGOperatorUnavailable` page (spec v0.3.2, T20).
- **Memory margin on two nodes.** That case has about 1.3 GiB to spare (§4e). If T27 measures less, the order of
  cuts is in §4e; the last of them is a larger instance, which goes back to the owner because it breaks the ceiling.
- **Upgrade complexity.** Self-managed upgrades are ours to get right. They are rehearsed on the rehearsal
  environment, created from the same code (L18).
- **Bus factor.** The runbooks (one per alert and per playbook) are part of done, not a follow-up.

## Revisit when

- the measured monthly cost passes USD 300, or growth puts it there within 3 months;
- a drill misses its target twice for a reason that is the platform's, not the configuration's;
- T27 shows the minimum does not fit on two nodes;
- the team grows enough that USD 73 a month for a managed control plane costs less than the time spent on it.

## Links

`spec/infra/` (package.md, design.md §4a L1–L19, tasks.md) · `infra/platform/drills/` · ADR-0001 (this record's
format).
