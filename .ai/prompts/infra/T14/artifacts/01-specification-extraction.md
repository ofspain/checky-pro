# infra · T14 · Phase 1 — Specification Extraction

## Business Rules
- **L1:** Kubernetes `versions.kubernetes` (1.37.4).
- **L2:** three control-plane nodes that also run workloads (no taint). `node_monitor_grace_period_s` 20 and
  `not_ready_toleration_s` 30 from config.
- **L8:** the service-account issuer is the public S3 URL. The discovery document and JWKS are published there;
  kubelet's `--provider-id` is `aws:///<zone>/<instance-id>`.
- **L10:**
  - Cilium with kube-proxy replacement, WireGuard, NetworkPolicy; Hubble relay off;
  - Pod Security `restricted` on application namespaces (T17 labels them).
- **L11:**
  - `controlPlaneEndpoint` `127.0.0.1:7443`;
  - API certificates carry every node address and `127.0.0.1`.
- **L13 / R13:** Secrets encrypted at rest in etcd, with a key held only on the control-plane disks and in SSM.
- **L4:** Ansible installs only what Flux needs (Cilium, Flux); Flux then manages Cilium.
- **R23:** an audit log of every write request and every Secret read, shipped (T23) and kept 90 days.
- **R7 / R37:** (T16) idempotent: a second run changes nothing.

## Acceptance Criteria
- **AC1:** init on the first node, join the other two as control-plane nodes, all untainted.
- **AC2:** the OIDC issuer; the documents published.
- **AC3:** Secret encryption.
- **AC4:** the audit policy.
- **AC5:** Pod Security defaults.
- **AC6:** Cilium per L10, then handed to Flux.
- **AC7:** Flux bootstrapped from `clusters/<env>/`; `platform-outputs` applied.
- **AC8:** the handoffs above (T15, T17, T19, T23).
- **AC9:** a second run changes nothing.

## Open Questions
- **OQ-T14-1, R23's scope (owner).**
  - The issue: lease renewals and Events are writes that no investigation needs, and at a few per second they
    would fill the 90-day audit store (OQ-T23-2).
  - Default (a): the policy records them at level `None` (leases, Events, and the nodes' own status updates).
    Every other write and every Secret read stays at `Metadata`. The volume is measured in kind and R23 amended
    to say so.
- **OQ-T14-2, Flux bootstrap without a GitHub credential.**
  - The issue: `flux bootstrap github` needs a token that can write to the repository.
  - Default (a): the repository is public, so the playbook installs Flux's pinned manifest and applies a
    `GitRepository` (HTTPS, no secret) and a `Kustomization` for `clusters/<env>/`. The cluster holds no write
    credential.
  - Flux's own upgrades then go through the playbook (task 16) instead of a commit.
- **OQ-T14-3, renewing the kubelets' serving certificates.**
  - The issue: with `serverTLSBootstrap`, each renewal needs a CSR approval.
  - Default (a): the playbook approves the nodes' serving CSRs at bootstrap.
  - FU-T14-1 adds an approver to the base layer before the first renewal, a year away. Task 16's `rotate-certs`
    covers it meanwhile.
