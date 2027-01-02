# infra · T14 · Phase 2 — Task Implementation Brief

## Task
kubeadm bootstrap: init, join, untaint, Cilium, Flux (task 14).

## Scope
- **In:**
  - role `kubeadm`: binaries, kubelet unit, control-plane config files, init, join;
  - playbook `cluster.yml`: Cilium, Flux, `platform-outputs`, OIDC documents, the etcd CronJob, CSR approval;
  - the control-plane files tested in kind.
- **Out:**
  - the live run (rehearsal, [L]);
  - upgrades and node replacement (task 16).

## Business Rules
L1, L2, L4, L8, L10, L11, L13, R13, R23 (phase 1).

## Files to Create
- `ansible/roles/kubeadm/`: defaults, vars, tasks, templates (kubeadm config, audit policy, encryption config,
  admission config), molecule;
- `ansible/playbooks/cluster.yml`;
- a kind stage `control-plane` in `tools/kind-base-layer.sh`;
- the gitops Cilium HelmRelease (the handover).

## Files to Modify
- `playbooks/bootstrap.yml`;
- config and schema (`kubernetes`, `versions`);
- `tools/render.py` (the new group_vars);
- READMEs;
- `.github/workflows/infra.yml` (the new kind stage).

## Acceptance Criteria
AC1–AC9 (phase 1).

## Required Tests
- **Molecule `kubeadm`:**
  - binaries checksum-verified;
  - the config files;
  - `kubeadm config validate` on the rendered config;
  - idempotence.
- **kind `control-plane`:** the same audit policy, encryption config and admission config on the API server.
  Then:
  - a Secret is stored encrypted in etcd;
  - a Secret read and a write reach the audit log;
  - a lease renewal does not;
  - an unlabeled namespace refuses a privileged pod;
  - the audit volume is measured.

## Constraints
- The encryption key and kubeadm's join secrets are never printed (`no_log`) and never committed.
- Values come from config (R35).

## Open Questions
OQ-T14-1, OQ-T14-2, OQ-T14-3, each frozen at (a).
