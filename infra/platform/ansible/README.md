# Ansible

The hosts (spec/infra L4): OS baseline, containerd, kubeadm, etcd snapshots, the API proxy, node lifecycle.
- Reached over SSM, never SSH.
- Roles live under `roles/`, each with its own Molecule scenario (`roles/<role>/molecule/default/`). CI runs
  every scenario it finds, and a second converge must report no change.
- `playbooks/ping.yml` and `molecule/default/` are T02's stubs; they stay as a reachability check and a wiring check.
- Variables come from `generated/<env>/group_vars/all.yml`, rendered from config (`tools/render.py`).

## Running it (after task 11's deploy)

```sh
cdk deploy --all -c env=rehearsal --outputs-file cdk/outputs.rehearsal.json   # from infra/platform; git-ignored
python3 tools/inventory.py rehearsal cdk/outputs.rehearsal.json                # writes ansible/generated/rehearsal/hosts.yml
cd ansible && ansible-playbook -i generated/rehearsal playbooks/bootstrap.yml
```

There is no default inventory: every run names its environment.

`tools/inventory.py` refuses to write an inventory unless the deployed stacks agree with config:
- the node count;
- each node's zone, in `availability_zones` order;
- each node's fixed address (T9 D05);
- the transfer bucket's name.

Hosts are reached with `amazon.aws.aws_ssm`, which needs the Session Manager plugin on the machine running the
playbook (the live runner, task 14).

## Developing it

**The toolbox:** `bin/toolbox <command>` runs a command in `toolbox/Dockerfile`, which has CI's Python (3.13) and
`requirements.txt`. Run it from inside this directory:

```sh
bin/toolbox ansible-lint --profile production
(cd roles/baseline && ../../bin/toolbox molecule test)
```

**Pins:** `requirements.txt` pins ansible-core and the `ansible` community package. The package bundles
`amazon.aws`, `community.aws`, `ansible.posix`, `community.general` and `community.docker`, at versions tested
together. Galaxy was unavailable (503) when T12 was written, and one pip pin is simpler anyway.

**The Molecule platform** (`molecule/Dockerfile.j2`):
- Ubuntu 24.04 by digest, booting systemd, privileged, with the host's cgroup namespace.
- Locally that is arm64, the nodes' architecture. CI is amd64. The containerd role picks its download by
  architecture.

**Each `verify.yml`:**
1. Runs `tasks/checks.yml`: every check must pass.
2. Breaks one property at a time. The check named for it must be the one that fails.
3. Restores the property and runs every check again.

Expected values come from the rendered config or are typed in the check, never read from the role.

## T12: `baseline` and `containerd`

`playbooks/bootstrap.yml` runs `baseline`, then `containerd`. Task 14 adds kubeadm.

| Role | What it does | Where its values come from |
|---|---|---|
| baseline | `unattended-upgrades`: daily, with `Automatic-Reboot "false"`, and the Kubernetes stack (kubeadm, kubelet, kubectl, cri-tools, kubernetes-cni, containerd, runc) blacklisted | role `vars/` |
| baseline | chrony, with exactly one source: the Amazon Time Sync Service, with AWS's options (`systemd-timesyncd` is removed) | `hosts.time_server` |
| baseline | `node_chrony_system_time_offset_seconds` and `node_chrony_synchronized`, written by a timer to `/var/lib/node_exporter/textfile/chrony.prom` for task 23's R34 alert | `hosts.time_metrics_interval_s` |
| baseline | `net.ipv4.ip_forward = 1` and the `overlay` module, persisted and in effect now | role `vars/` (measured requirements) |
| baseline | every swap entry in fstab commented out, and active swap turned off | — |
| baseline | journald `SystemMaxUse` | `hosts.journald_max_use_mb` |
| containerd | runc and the containerd release tarball, each checked against its sha256 for the machine's architecture | `versions.runc`, `versions.containerd` |
| containerd | upstream's unit, and a minimal `config.toml` (`version = 4`): `SystemdCgroup = true` and the sandbox pinned by digest | `versions.pause_image` |

**Measured on 2026-12-28 (T12 phase 4):**
- Kubernetes' runtime page and kubeadm v1.37.4's preflight ask only for `ip_forward`. No `br_netfilter` or
  `bridge-nf-call-*` is needed.
- kubeadm v1.37.4 expects pause 3.10.2, and containerd v2.4.4 supports Kubernetes 1.37.
- With the minimal config, `containerd config dump` still shows `runtime_type = 'io.containerd.runc.v2'`, and the
  CRI plugin loads.
- `chronyc -c tracking`'s fields: 1 is the reference id, 5 the system time offset, 14 the leap status.

**Bumping containerd:** update `versions.containerd` (version and both checksums), then re-read the new tag's
`containerd.service` and `script/setup/runc-version`, and the RELEASES.md support table.

**Not shown by Molecule (task 11/14 [L]):**
- Loading `overlay` with `modprobe`. The container shares the Docker VM's kernel, where it is already present.
- `swapoff` of real swap. A container sees the Docker VM's swap, so Molecule sets `baseline_swap_off_now: false`;
  only the fstab half is tested.
- chrony synchronising. 169.254.169.123 is unreachable off EC2, and Molecule runs chronyd with `-x` so it never
  steers the Docker VM's clock. On a node, `node_chrony_synchronized` must read 1 and the offset must be under
  100 ms (R34).
- `amazon.aws.aws_ssm` reaching a node with the generated inventory and the transfer bucket.
- Whether a pod sandbox needs the CNI `loopback` plugin beside Cilium's (D02).
- Cilium's `rp_filter` needs on Ubuntu 24.04's systemd (D04).
- The first CI run of both scenarios on the amd64 runner.
