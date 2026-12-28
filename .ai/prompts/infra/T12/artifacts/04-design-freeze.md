# infra · T12 · Phase 4 — Design Freeze

Kimi's phase 3 (`03-design-challenge.md`, D01–D14) was resolved on the recommended defaults. Every factual claim
below was measured on 2026-12-28; the source is named.

## Measured

| Fact | Source |
|---|---|
| containerd stable releases end at v2.4.4; 2.4 is "Active" to May 16, 2027 | `git ls-remote --tags` containerd; RELEASES.md at v2.4.4 |
| Kubernetes 1.37 is supported by containerd "2.4.0+, 2.3.0+" | RELEASES.md at v2.4.4, line 169 |
| containerd v2.4.4 tests against runc v1.6.1 | `script/setup/runc-version` at v2.4.4 |
| tarball sha256: arm64 `e103a31b…3ed1`, amd64 `30345965…c39b`; each equals the published `.sha256sum` | downloaded and hashed |
| runc v1.6.1 sha256: arm64 `ee5749fa…eca5`, amd64 `6365b614…fac8` | the release's `runc.sha256sum` (the binaries are hashed again in the build) |
| `containerd config default` (v2.4.4, arm64): `version = 4`; `pinned_images` `sandbox = 'registry.k8s.io/pause:3.10.2'`; `SystemdCgroup = false`; CNI `bin_dirs = ['/opt/cni/bin']`, `conf_dir = '/etc/cni/net.d'` | ran the binary in `ubuntu:24.04` |
| kubeadm v1.37.4 `PauseVersion = "3.10.2"`; its preflight reads only `/proc/sys/net/ipv4/ip_forward` (no bridge-nf check) | `constants.go`, `preflight/checks.go` at v1.37.4 |
| `registry.k8s.io/pause:3.10.2` index digest `sha256:f548e0e8…baf4` | `docker buildx imagetools inspect` |
| Kubernetes' runtime prerequisites: `net.ipv4.ip_forward = 1` only (no overlay, br_netfilter or bridge-nf-call); containerd 2.x `[plugins.'io.containerd.cri.v1.runtime'.containerd.runtimes.runc.options]` `SystemdCgroup = true` | `kubernetes/website` source, `container-runtimes.md` lines 66, 220–221 |
| Amazon Time Sync: `server 169.254.169.123 prefer iburst minpoll 4 maxpoll 4`; IPv6 `fd00:ec2::123` is Nitro-only; "We don't recommend using both" | AWS EC2 User Guide, `configure-ec2-ntp.html` |
| Cilium (stable, examples 1.20.6): kernel >= 5.10. The page says nothing on rp_filter or systemd | `docs.cilium.io` system requirements |
| `molecule-plugins` latest is 26.11.0 | `pip index versions` |
| No Python 3.13 on this machine (3.15 only; CI pins 3.13) | `ls` |

## Decisions (frozen)

**D01 — The Molecule target (OQ-T12-1, Kimi D01, D12).**
- Molecule uses the Docker driver (`molecule-plugins[docker]`, pinned).
- The platform is a privileged Ubuntu 24.04 container booting systemd: an image built from `ubuntu:24.04` by digest,
  with cgroupns host and a volume at `/var/lib/containerd` so overlayfs works.
- Locally that is arm64, the nodes' architecture. CI is amd64.
- Verify asserts the files **and** live state where a container can show it: services active, `ip_forward`, the
  containerd daemon answering, its effective config.
- What only a real kernel shows (module loading, swap on a real device) is task 11/14 [L].
- Locally, Molecule runs in a pinned `python:3.13-slim` toolbox container, with the Docker socket, so it uses CI's
  Python. That is `ansible/toolbox/` plus `ansible/bin/toolbox`.

**D02 — containerd (OQ-T12-2, Kimi D02, D10, D12).**
- Upstream release tarball v2.4.4 into `/usr/local`; upstream `containerd.service` (v2.4.4) as a template.
- runc v1.6.1 upstream binary at `/usr/local/sbin/runc`.
- Both are pinned in config with a sha256 per architecture, and `get_url` verifies them.
- The architecture comes from `ansible_architecture` (`aarch64`→`arm64`, `x86_64`→`amd64`); anything else fails.
- `/etc/containerd/config.toml` is minimal, `version = 4`, overriding only `SystemdCgroup = true` and the pinned
  sandbox image (`pause:3.10.2` by digest, from config). Everything else is the binary's default.
- **No CNI plugins** in T12: Cilium (L10) installs its own. Whether the sandbox needs `loopback` is a task-14 [L]
  check ("a pod starts").

**D03 — Time (OQ-T12-3, R34, Kimi D03).**
- chrony from the Ubuntu archive. It replaces systemd-timesyncd, which is stopped and disabled.
- `/etc/chrony/chrony.conf` is templated with exactly one source: config `hosts.time_server` (IPv4,
  `169.254.169.123`), with AWS's options `prefer iburst minpoll 4 maxpoll 4`. No pools.
- R34's offset reaches task 23 through the node exporter's textfile collector. A systemd timer runs every
  `hosts.time_metrics_interval_s` and writes `/var/lib/node_exporter/textfile/chrony.prom` atomically, from
  `chronyc -c tracking`:
  - `node_chrony_system_time_offset_seconds`;
  - `node_chrony_synchronized`.
- The CSV field order is measured in the build.

**D04 — The kernel (OQ-T12-4, Kimi D04).**
- Sysctl `net.ipv4.ip_forward = 1` (persisted in `/etc/sysctl.d/90-kubernetes.conf` and applied now).
- Module `overlay` (containerd's overlayfs snapshotter), persisted in `/etc/modules-load.d/` and loaded now unless
  `/sys/module/overlay` exists.
- **Rejected from Kimi's list, as measured:**
  - `br_netfilter` and `bridge-nf-call-*`: Kubernetes' page and kubeadm 1.37.4 no longer ask for them.
  - `vm.overcommit_memory`: kubelet sets it.
  - Cilium's `rp_filter`: its page says nothing; the agent manages its interfaces. Task 14 [L].
- These are requirements, not tunables, so they live in role `vars/`, not config.

**D05 — Updates (OQ-T12-5, AC1, Kimi D05).**
- `unattended-upgrades` with `20auto-upgrades` on.
- A drop-in sets `Automatic-Reboot "false"` and blacklists `kubeadm kubelet kubectl cri-tools kubernetes-cni
  containerd runc`.
- Ubuntu's default origins (security) are kept.
- Task 14 also `apt-mark hold`s the Kubernetes packages it installs.
- OS packages (chrony, unattended-upgrades) are not version-pinned: the AMI pins the OS, and security updates must
  apply. The pins rule (agents.md) covers the Kubernetes stack.

**D06 — Two roles (OQ-T12-6, Kimi D06, design §6).**
- `baseline`: updates, chrony and its metrics, kernel, swap, journald.
- `containerd`: runc, containerd, its config and service.
- `playbooks/bootstrap.yml` runs both, in that order.

**D07 — The inventory (OQ-T12-7, AC8, Kimi D07).**
- `tools/inventory.py <env> <outputs.json>` reads a `cdk deploy --outputs-file` file (not committed) and writes
  `ansible/generated/<env>/hosts.yml` (git-ignored), beside the rendered `group_vars`.
- Each node gets:
  - `ansible_host` = instance id;
  - `ansible_connection: community.aws.aws_ssm`;
  - the region;
  - the transfer bucket.
- It refuses a node count other than `nodes.count`, a bad instance id, or an address that is not
  `render.node_addresses()`'s: the deployed stack must agree with config.
- **Brief amended:** the data stack gains output `SsmTransferBucketName`. The name contains the account id, which
  no output carries. This is an output only; nothing is replaced.
- `ansible.cfg` no longer names one inventory: playbooks run with `-i generated/<env>`.

**D08 — Collections (Kimi D08).**
- `ansible/requirements.yml` pins `community.aws`, `amazon.aws`, `ansible.posix`, `community.general` and
  `community.docker`; CI installs them before lint.
- The Session Manager plugin belongs to the live runner (task 14), not T12.

**D09 — Config (R35, Kimi D09).**
- `versions.containerd {version, sha256 {arm64, amd64}}`, `versions.runc {…}`, `versions.pause_image {image,
  digest}`.
- New `hosts {time_server, time_metrics_interval_s, journald_max_use_mb}`.
- All are rendered to the Ansible vars.

**D10 — Logs (AC6 amended, Kimi D11).**
- T12 sets journald's `SystemMaxUse` from config.
- Container log rotation is kubelet's (`containerLogMaxSize`), in task 14.

**D11 — Discipline (Kimi D13, D14).**
- Molecule's idempotence step on both roles; handlers for restarts; `cache_valid_time` on apt;
  `ansible-lint --profile production`.
- T02's stub scenario stays.
- Negative verify: each scenario proves its checks can fail, against a deliberately broken state.

## Acceptance criteria (amended)

- **AC1–AC5:** as in phase 1, with D02–D05.
- **AC6:** journald only.
- **AC7:** unchanged.
- **AC8:** D07.
