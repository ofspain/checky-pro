# infra · T12 · Phase 2 — Task Implementation Brief

**Task:** T12, Baseline role.

**Purpose:** every node is the same prepared Ubuntu host before kubeadm (task 14) touches it, made by an
idempotent role run over SSM.

**Scope:**
- **In:**
  - Unattended security updates, without reboot.
  - chrony to Amazon Time Sync.
  - Kernel modules and sysctls.
  - Swap off.
  - containerd with the systemd cgroup driver.
  - Log rotation.
  - The roles' Molecule scenarios.
  - The bootstrap playbook's baseline part.
  - The inventory generator.
  - The config keys.
- **Out:**
  - kubeadm and the Kubernetes packages (task 14).
  - The API proxy (task 13).
  - etcd snapshots (task 15).
  - The clock-offset alert (task 23).
  - Running it against real nodes (after task 11; the live half of R34 is recorded then).

**Business Rules:** R34; R35; R15; agents.md (idempotent, arm64, pins, clocks).

**Locked Decisions:** L1; L2; L4; L10.

**Dependencies:** the T9 image and outputs, the T8 `ssm-transfer` bucket, and the CI `ansible` job.

**Inputs:** config (the new keys per OQ-T12-2 to OQ-T12-4), and the stack outputs file.

**Outputs:** prepared hosts, an inventory file per environment, and what the node exporter reads for R34.

**State Changes:** on the hosts only, when run (task 11 onward).

**Files to Create:**
- `ansible/roles/baseline/**` and `ansible/roles/containerd/**` (per OQ-T12-6).
- `ansible/playbooks/bootstrap.yml`.
- The inventory tool and its test.

**Files to Modify:**
- `config/*`, `tools/render.py`.
- `ansible/README.md`, `roles/README.md`.
- The CI job, only if OQ-T12-1 needs it.

**Files NOT to Modify:** `spec/`, the CDK stacks, the services, `infra/deploy/` (the demo), its secrets.

**Acceptance Criteria:** AC1–AC8 (phase 1).

**Required Tests:**
- Molecule: converge, idempotence, and verify per AC, with a negative verify.
- ansible-lint, production profile.
- The inventory tool's unit tests.

**Constraints:**
- No SSH, key or password.
- Every version and checksum pinned in config.
- No automatic reboot.
- Nothing typed twice.

**Open Questions:** OQ-T12-1 to OQ-T12-7, for phase 3.
