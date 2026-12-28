# infra · T12 · Phase 1 — Specification Extraction

## Business Rules

- **R34:** every node's clock is synchronized to the Amazon Time Sync Service. An alert on offset above 100 ms is
  task 23's, so this task exposes what the alert reads. [S][L]
- **agents.md:**
  - idempotent (a second run reports `changed=0`);
  - arm64 everywhere;
  - versions pinned in config;
  - clocks matter;
  - state never only on a root disk;
  - live checks are recorded in `drills/`.
- **R35:** every configurable value comes from config.
- **R15:** no SSH. Nothing here opens a port.

## Locked Decisions

- **L1:** Kubernetes `versions.kubernetes`.
- **L2:** three nodes.
- **L4:** Ansible owns the hosts.
- **L10:** Cilium, which needs its kernel prerequisites.
- **L11:** the API proxy is task 13.
- **L13:** etcd encryption is task 14.

## Files involved

- `ansible/roles/baseline/**`, `ansible/roles/containerd/**`.
- `ansible/playbooks/bootstrap.yml`.
- The inventory generator: a tool, plus its test.
- `config/{schema,prod,rehearsal}`, `render.py` (new keys).
- `ansible/README.md`.
- The CI job, if the Molecule target changes.

## Dependencies

- The image (T9 D01).
- T9's outputs (the inventory).
- The `ssm-transfer` bucket.

## Acceptance Criteria

- **AC1:** unattended security updates on, with no automatic reboot, and Kubernetes and containerd packages held.
- **AC2 (R34):** chrony uses only the Amazon Time Sync Service, and its offset is exposed to the node exporter.
- **AC3:** the kernel modules and sysctls Kubernetes and Cilium need are loaded now and persisted across a reboot.
- **AC4:** swap off, now and at boot.
- **AC5:** containerd at the config-pinned version, with the systemd cgroup driver (`SystemdCgroup = true`), the
  pinned sandbox image, and running.
- **AC6:** log rotation: journald limits and container log rotation.
- **AC7:** a second run reports `changed=0`. Molecule passes. `ansible-lint --profile production` is clean.
- **AC8:** an inventory generated from the stack outputs: SSM connection, instance ids, the transfer bucket.

## Tests required

- A Molecule scenario per role, with converge, idempotence, and verify of each AC.
- Negative checks: a verify assertion fails if, say, swap is on.
- The inventory generator's unit tests.

## Open Questions

- **OQ-T12-1:** the Molecule target: a systemd container (privileged, cgroupns), the CI runner VM itself, or both.
- **OQ-T12-2:** the containerd source, version and checksum pinning.
- **OQ-T12-3:** the Time Sync address(es) and the chrony settings.
- **OQ-T12-4:** the module and sysctl list.
- **OQ-T12-5:** how unattended-upgrades excludes held packages.
- **OQ-T12-6:** baseline and containerd as one role or two.
- **OQ-T12-7:** the inventory generator's input (`--outputs-file`) and location.
