# infra · T12 · Phase 0 — Repository Understanding

## 1. Architecture summary

- **Ownership (design §2):** Ansible owns the hosts: the OS baseline, the container runtime, kubeadm, etcd
  snapshots, the node lifecycle. It reaches them over SSM (`community.aws.aws_ssm`), never SSH, and uses the
  `ssm-transfer` bucket (T8; the node role's grant is in T9).
- **Layout (design §6):** `ansible/roles/{baseline,containerd,kubeadm,etcd_snapshot,api_proxy}`,
  `playbooks/{bootstrap,upgrade,replace-node,rotate-certs,restore-etcd}.yml`, and `molecule/`. Task 12's text
  puts containerd in the baseline. Design §6 names it as its own role.
- **Variables:** `generated/<env>/group_vars/all.yml` is rendered from config, flat
  (`aws_region`, `nodes_*`, `versions_kubernetes`, …).
  - No containerd version, chrony source or sysctl list is in config yet.
  - The README says the inventory is "generated from stack outputs (T12)". T9 outputs each node's id, zone and
    address.
- **The hosts:**
  - Ubuntu 24.04 arm64, `ami-0d6164a3c15a96824` (T9 D01).
  - m7g.large, IMDSv2 with hop limit 1.
  - No user data, no key pair.
  - Public subnets, no NAT (L5): packages come from the internet path.
- **CI** (`.github/workflows/infra.yml`, job `ansible`):
  - `ansible-core 2.22.1`, `ansible-lint 26.11.1 --profile production`, `molecule 26.12.0`.
  - It runs every `molecule.yml` it finds with `molecule test`, and a second converge must report no change.
  - The runner is `ubuntu-24.04`, which is **amd64**. T02's stub scenario uses the `default` driver against
    localhost.

## 2. Existing code this task touches

| Exists | New |
|---|---|
| `ansible/README.md`, `roles/README.md`, `ansible.cfg` | `roles/baseline/`, and probably `roles/containerd/`, each with tasks, defaults, handlers, templates and a Molecule scenario |
| `molecule/default/` (T02 stub) | the inventory generator (from stack outputs) |
| `playbooks/ping.yml` | `playbooks/bootstrap.yml` (the baseline part; kubeadm is task 14) |
| render's `ansible` target | the new config keys (containerd version, sysctls, …) |

## 3. Established patterns

- Config first; versions pinned in config (agents.md).
- `ansible-lint` production profile; idempotent or it is not done.
- Measure before writing it down.

## 4. Testing conventions

- Molecule per role, `test_sequence` with idempotence.
- Negative fixtures exist for lint and non-idempotence (`tools/tests/fixtures/ansible`).

## 5. Known gaps / unknowns

- **Where Molecule runs the role.**
  - The real effects (sysctls, kernel modules, swap, systemd units, chrony, containerd) need a systemd host. A
    plain container has none.
  - macOS here has no such host, and the CI runner is amd64 while the nodes are arm64.
- **The containerd source and version** (Ubuntu's archive, Docker's repository, or upstream release binaries), and
  how it is pinned and verified.
- **The Amazon Time Sync endpoint** for chrony (its address, and whether IPv6 applies).
- **The exact kernel modules and sysctls** Kubernetes and Cilium (L10) need.
- **Unattended upgrades:** must not upgrade kubeadm, kubelet, kubectl or containerd behind the playbooks' back,
  and must never reboot.
- **The inventory generator's input.** Stack outputs need credentials at generation time, so it reads a saved
  `cdk deploy --outputs-file`.
