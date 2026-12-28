# infra · T12 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T12 — Baseline role |
| **Target** | `.ai/prompts/infra/T12/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-28 |

Adversarial review of the T12 implementation brief before it is frozen. No code is written and no live resource is touched.

---

## Findings

### T12-D01 — OQ-T12-1: the Molecule target is unresolved (High)

- **Evidence**: OQ-T12-1 asks whether Molecule runs in a systemd container, the CI runner VM, or both; the repository understanding notes the nodes are Ubuntu 24.04 arm64 while the CI runner is Ubuntu 24.04 amd64, and a plain container lacks systemd/kernel access.
- **Issue**: Without a decision, the role cannot be tested. The CI runner VM is amd64 and mutable; a privileged systemd container can run systemd but kernel-level tasks (`modprobe`, `sysctl` namespaced keys) will behave differently or fail.
- **Recommended brief amendment**: Choose a privileged Ubuntu 24.04 systemd Docker container as the primary Molecule target (it is isolated and reproducible). Document that kernel-module/sysctl live-loading assertions are skipped in Molecule and replaced by file-content assertions (`/etc/modules-load.d/`, `/etc/sysctl.d/`); task 11 performs the live half on real nodes.
- **Confidence**: High.

### T12-D02 — OQ-T12-2: the containerd source, version and checksum pinning are unresolved (High)

- **Evidence**: OQ-T12-2 asks for the containerd source; the repository understanding notes no containerd version is in config; agents.md requires every version and checksum pinned.
- **Issue**: The role cannot be written until the source is chosen. Using the Ubuntu archive gives automatic dependency handling but weak checksum verification. Using upstream tarballs gives exact pinning but requires per-arch checksums and separate runc/CNI handling.
- **Recommended brief amendment**: Use upstream `containerd/containerd` release tarballs. Config shape:
  ```yaml
  versions:
    containerd:
      version: "2.0.1"
      tarball_url_template: "https://github.com/containerd/containerd/releases/download/v{version}/containerd-{version}-linux-{arch}.tar.gz"
      sha256_amd64: "..."
      sha256_arm64: "..."
      sandbox_image: "registry.k8s.io/pause:3.10"
  ```
  The role derives `{arch}` from `ansible_architecture` (`x86_64` → `amd64`, `aarch64` → `arm64`).
- **Confidence**: High.

### T12-D03 — OQ-T12-3: the Time Sync source and how its offset reaches the node exporter are unresolved (High)

- **Evidence**: OQ-T12-3 asks for the Time Sync address and chrony settings; AC2 requires the offset to be exposed to the node exporter; the repository understanding notes the clock-offset alert is task 23.
- **Issue**: The chrony server address is not decided (Amazon Time Sync IPv4 is `169.254.169.123`; IPv6 is `fd00:ec2::123`). The mechanism for exposing offset to node_exporter is not decided.
- **Recommended brief amendment**: Use only the IPv4 address unless the network stack later adds IPv6. Add a periodic script/timer that runs `chronyc tracking`, writes Prometheus textfile format to `/var/lib/node_exporter/textfile_collector/ntp_offset.prom`, and ensure that directory exists. Task 23 installs node_exporter and reads that file. Pin the chrony package version or use the Ubuntu archive with a version check.
- **Confidence**: High.

### T12-D04 — OQ-T12-4: the kernel module and sysctl list is unresolved (High)

- **Evidence**: OQ-T12-4 asks for the module and sysctl list; AC3 says "the kernel modules and sysctls Kubernetes and Cilium need".
- **Issue**: Without an exact list, the role will be incomplete or over-permissive. Cilium's eBPF mode has specific kernel requirements (e.g., `rp_filter` disabled), and Kubernetes needs `overlay` and `br_netfilter`.
- **Recommended brief amendment**: Start with modules `overlay`, `br_netfilter` and sysctls `net.bridge.bridge-nf-call-iptables=1`, `net.bridge.bridge-nf-call-ip6tables=1`, `net.ipv4.ip_forward=1`, `net.ipv4.conf.all.forwarding=1`, `vm.overcommit_memory=1`. Document the Cilium-specific values (e.g., `net.ipv4.conf.default.rp_filter=0`) and verify them against the chosen Cilium version in T17.
- **Confidence**: High.

### T12-D05 — OQ-T12-5: how unattended-upgrades excludes held packages is unresolved (Medium)

- **Evidence**: OQ-T12-5 asks how held packages are excluded; AC1 requires Kubernetes and containerd packages held.
- **Issue**: `unattended-upgrades` can be told to skip packages via `apt-mark hold` or via its own `Package-Blacklist`. Containerd may not be installed from a `.deb`, so `apt-mark hold containerd` may not apply. Kubernetes packages are not installed until task 14.
- **Recommended brief amendment**: If containerd is installed from upstream tarball, there is no apt package to hold; rely on the role's pinned tarball. Blacklist `kubeadm`, `kubelet`, `kubectl` and `containerd` in `/etc/apt/apt.conf.d/50unattended-upgrades` so future apt installs are not auto-upgraded. Set `Unattended-Upgrade::Automatic-Reboot "false"`.
- **Confidence**: Medium.

### T12-D06 — OQ-T12-6: the baseline/containerd role split is unresolved (Medium)

- **Evidence**: OQ-T12-6 asks whether baseline and containerd are one role or two; design §6 lists them as separate roles, while the task text says "the roles'" (plural) and files to create include both `baseline` and `containerd`.
- **Issue**: A single role is simpler but harder to test and reuse. Separate roles match design §6 and allow containerd to be tested independently.
- **Recommended brief amendment**: Keep them separate: `roles/baseline` (unattended upgrades, chrony, modules/sysctls, swap, journald/logrotate) and `roles/containerd` (containerd binary, config, service). `playbooks/bootstrap.yml` calls `baseline` then `containerd`.
- **Confidence**: Medium.

### T12-D07 — OQ-T12-7: the inventory generator's input and output are unresolved (Medium)

- **Evidence**: OQ-T12-7 asks for the generator's input (`--outputs-file`) and location; AC8 requires an inventory from stack outputs.
- **Issue**: The generator needs the real deployed outputs (instance ids, transfer bucket, region). It is unclear whether the outputs file is committed, generated at deploy time, and where the inventory is written.
- **Recommended brief amendment**: The generator reads `cdk/generated/stack-outputs.<env>.json` produced by `cdk deploy --outputs-file` (not committed; created in the deploy pipeline) and writes `ansible/generated/<env>/inventory.yml` (also not committed). Add the generator to the deploy sequence after `cdk deploy` and before `ansible-playbook`. Unit tests use a fixture outputs file.
- **Confidence**: Medium.

### T12-D08 — The `community.aws` collection is not in CI requirements (Medium)

- **Evidence**: `requirements-ci.txt` installs `ansible-core`, `ansible-lint`, and `molecule`; the SSM connection plugin `community.aws.aws_ssm` is not listed. The repository understanding says Ansible reaches hosts over SSM.
- **Issue**: Playbooks and the inventory will fail without the collection. CI does not need it for Molecule (which uses local/docker), but lint/syntax checks may fail on unknown plugins, and the deploy pipeline needs it.
- **Recommended brief amendment**: Add `ansible-collection-community-aws` (or a pinned galaxy install step) to `requirements-ci.txt` and document that the Session Manager plugin must be installed on the deploy workstation.
- **Confidence**: Medium.

### T12-D09 — The baseline configuration keys do not exist yet (High)

- **Evidence**: `config/schema.json` has no `baseline`, `containerd`, `chrony`, or `unattended_upgrades` sections; `tools/render.py`'s `ansible` target does not include them.
- **Issue**: R35 requires every configurable value to come from config. The brief cannot be implemented without schema/render changes.
- **Recommended brief amendment**: Add a `baseline` section (or split between `baseline` and `containerd` under `versions`) with keys for chrony server(s), kernel modules, sysctls, unattended-upgrades blacklist, journald limits, log rotation, and containerd version/checksums/sandbox image. Update `render.py` to emit them in the `ansible` target.
- **Confidence**: High.

### T12-D10 — Containerd needs `runc` (and probably CNI plugins), which the brief omits (Medium)

- **Evidence**: AC5 says "containerd ... running". The upstream containerd tarball does not include `runc`, which containerd requires to start containers.
- **Issue**: Without runc, the containerd service will fail. CNI plugins may also be needed for pod networking, depending on task 14/17.
- **Recommended brief amendment**: Either install `runc` from the Ubuntu archive (and hold it), or add a pinned upstream `runc` release with per-arch checksums. Decide whether CNI plugins are installed in T12 or T14/T17, and document the choice.
- **Confidence**: Medium.

### T12-D11 — Container log rotation ownership is unclear (Low)

- **Evidence**: AC6 mentions "container log rotation", but the Kubernetes packages (kubelet) that rotate container logs are task 14.
- **Issue**: Containerd itself does not rotate container logs. If T12 tries to implement it, the role will overreach.
- **Recommended brief amendment**: Scope T12 to journald limits and containerd CRI `max_container_log_line_size` if desired. State that kubelet log rotation is task 14.
- **Confidence**: Low.

### T12-D12 — Architecture mismatch between CI and nodes must be handled (Medium)

- **Evidence**: Nodes are arm64 (T9 D01); CI runner is amd64. The role must download arch-specific binaries.
- **Issue**: If the role hardcodes `arm64`, Molecule on amd64 CI will download the wrong tarball and fail.
- **Recommended brief amendment**: Derive the architecture from `ansible_architecture` and use the per-arch checksum from config. Molecule scenarios run on the CI arch (amd64), and task 11 verifies the arm64 path on real nodes.
- **Confidence**: Medium.

### T12-D13 — Idempotence expectations need precise task design (Info)

- **Evidence**: AC7 requires a second run to report `changed=0`.
- **Issue**: `apt` tasks, `systemctl enable`, and cron jobs are easy to make non-idempotent without `cache_valid_time`, `changed_when`, or proper file comparisons.
- **Recommended brief amendment**: Require every role to pass Molecule's idempotence step; require handlers for service restart; require `cache_valid_time` on apt updates; require `ansible-lint --profile production`.
- **Confidence**: Low.

### T12-D14 — The default Molecule stub and role-level scenarios will both run (Info)

- **Evidence**: CI discovers every `molecule.yml`. The T02 stub at `molecule/default/` will remain alongside new role scenarios.
- **Issue**: None, but the brief should confirm the stub stays as a sanity check and that role scenarios are placed under `roles/<role>/molecule/<scenario>/`.
- **Recommended brief amendment**: State that the T02 stub remains and that T12 adds `roles/baseline/molecule/default/` and `roles/containerd/molecule/default/`.
- **Confidence**: Low.

---

## Open Questions

- D01–D04 and D09 are hard blockers: the test target, containerd source, chrony/offset mechanism, module/sysctl list, and config schema must be decided before coding.
- D05–D08 and D10–D12 are architectural decisions that should be frozen to avoid ad-hoc choices in the role.
- D11 and D13–D14 clarify scope and testing discipline.

## Sources

- `.ai/prompts/infra/T12/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T12/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T12/artifacts/02-task-implementation-brief.md`
- `infra/platform/ansible/README.md`
- `infra/platform/ansible/roles/README.md`
- `infra/platform/ansible/ansible.cfg`
- `infra/platform/ansible/playbooks/ping.yml`
- `infra/platform/ansible/molecule/default/molecule.yml`
- `infra/platform/config/schema.json`
- `infra/platform/config/prod.yaml`
- `infra/platform/tools/render.py`
- `infra/platform/tools/requirements-ci.txt`
- `.github/workflows/infra.yml`
- `spec/infra` R15, R34, R35, L1, L2, L4, L10, agents.md
