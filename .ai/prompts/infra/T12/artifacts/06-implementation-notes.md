# infra · T12 · Phase 6 — Implementation Notes

Build commits: 4b9334d8 (the build), then the B4b prepare fix.

## Measured while building

- **The toolbox.** `molecule-plugins`' Docker driver needs two things the slim image lacks: rsync (its create step
  copies the build context) and the docker CLI (its connection). The CI runner has both.
- **Molecule 26** no longer puts a role's parent directory on the roles path, so each scenario sets
  `ANSIBLE_ROLES_PATH`.
- **`ansible_managed`** is defined only inside templates in ansible-core 2.22. Inline `copy` contents carry a plain
  comment instead.
- **ansible-lint** reads files under a scenario's own directory as playbooks. The task files moved to
  `molecule/default/tasks/`.
- **`amazon.aws.aws_ssm`:** `community.aws.aws_ssm` only redirects to it in community.aws 12.0.0
  (`meta/runtime.yml`). It takes the instance from `ansible_aws_ssm_instance_id`, falling back to the host
  (`amazon/aws/plugins/connection/aws_ssm.py:520`).
- **Galaxy** answered 503 on 2026-12-28. **D08 amended:** the collections come with the `ansible` 15.1.0 pip package
  (it requires ansible-core ~=2.22.1). There is no `requirements.yml`.
- **`chronyc -c tracking`** (chrony 4.5) prints one line of 14 fields:
  `00000000,,0,0.000000000,0.000000000,…,Not synchronised`. Field 1 is the reference id, field 5 the system time,
  field 14 the leap status.
- **The minimal `version = 4` containerd config** still resolves `runtime_type = 'io.containerd.runc.v2'`, and the
  CRI plugin loads in the container.
- **Docker starts every container with `net.ipv4.ip_forward = 1`.** It also gives the container the VM's swap
  (`/var/lib/swap`) and kernel (`6.12.76-linuxkit`, with `overlay` present).
- **A hole in check_literals:** its `(?<![\w.])` lookbehind hid any `v`-prefixed version (a release URL or tag).
  It is widened to an optional `v`, with two tests. The new case fails on the old pattern. The real tree stays
  clean.
- **A wrong fixture value:** I first typed rehearsal's VPC as 10.20; it is 10.21. The test that pins the fixture
  against config caught it.

## Results

**Molecule, from scratch, arm64:**
- **baseline:** converge changed 17, idempotence changed 0. Every check passes. All 11 breaches are caught by their
  named check. Every check passes again afterwards.
- **containerd:** changed 9, then 0. All 6 breaches are caught by their named check.

**Other checks:**
- `ansible-lint --profile production`: 0 failures, 0 warnings.
- Tool tests: 144 passed, 9 skipped. cdk tests: 131 passed.
- `render --check` and `check_literals` are clean.

## Mutation rows

Each row ran in a fresh copy of `HEAD`. Controls passed clean before and after.

**Inventory: I1–I8, all killed**, each by its named case:

| Row | Mutation | Killed by |
|---|---|---|
| I1 | the zone check removed | zones swapped |
| I2 | the address check removed | another address; a moved offset |
| I3 | any environment's bucket accepted | prod's bucket |
| I4 | the node-count check removed | a fourth node; a missing node |
| I5 | the redirected plugin name | the exact inventory |
| I6 | a loose instance id | not an instance id |
| I7 | exits 0 on a refusal | the CLI case |
| I8 | prod's inventory only git-ignored | never committed |

**Roles** (Molecule, two rows at a time, each in its own container):

| Row | Mutation | Result |
|---|---|---|
| B1 | a second chrony source (`pool`) | KILLED: chrony has exactly the Amazon Time Sync Service |
| B2 | `Automatic-Reboot "true"` | KILLED: updates… |
| B3 | kubelet not blacklisted | KILLED: updates… |
| B4 | `sysctl_set: false` | **equivalent**: the module's default `reload: true` applies the file anyway (same changed/ok as the control) |
| B4b | `sysctl_set: false` and `reload: false` | KILLED: IPv4 forwarding is on, persisted and now. It **survives without** prepare's `ip_forward=0` (Docker's default is 1), so prepare now sets it |
| B5 | the swap regexp broken | KILLED: no swap in fstab |
| B6 | the metrics timer stopped | KILLED: the units run and start at boot |
| B7 | a journald key typo | KILLED: the journal is capped by config |
| B8 | the offset read from field 6, not 5 | **SURVIVED**, as expected: offline, with no source, every chrony field is 0. [L] on a node: the metric equals `chronyc tracking`'s "System time" |
| B9 | `Unattended-Upgrade "0"` | KILLED: updates… |
| B10 | a timestamp in a managed file | KILLED at idempotence ("Load the kernel modules at boot") |
| B11 | `sourcedir` added | KILLED: chrony has exactly… |
| C1 | `SystemdCgroup = false` | KILLED: the systemd cgroup driver… |
| C2 | the sandbox without its digest | KILLED: same check |
| C3 | the wrong architecture's runc checksum | KILLED at converge (`Install runc, verified`) |
| C4 | not enabled at boot | KILLED: containerd runs and starts at boot |
| C5 | the tarball unpacked to `/opt` | KILLED at converge (`Run containerd`: no binary) |
| C6 | runc installed elsewhere | KILLED: runc is the pinned release |
