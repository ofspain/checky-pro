# infra · T12 · Phase 13 — PR Preparation

**Commit title:** `infra(T12): baseline and containerd roles, Molecule on systemd, inventory from deploy outputs`

**Commit message:**
```
baseline: daily security updates that never reboot and never touch the Kubernetes stack; chrony with only the
Amazon Time Sync Service, its offset written for the node exporter (R34); ip_forward and overlay; swap off;
journald capped.

containerd: v2.4.4 and runc v1.6.1 from their releases, each checked against a sha256 per architecture;
upstream's unit; a minimal version-4 config with SystemdCgroup and the pause image pinned by digest.

Molecule runs a privileged Ubuntu 24.04 systemd container. Each verify breaks every property once and requires
the named check to fail. bin/toolbox gives CI's Python locally.

tools/inventory.py writes hosts.yml from a cdk outputs file, refused unless the deployed nodes, zones, addresses
and transfer bucket agree with config.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `ansible/`: the two roles, both scenarios, `molecule/Dockerfile.j2`, `toolbox/`, `bin/toolbox`,
  `requirements.txt`, `playbooks/bootstrap.yml`, `ansible.cfg`, the READMEs.
- `tools/`: `inventory.py`, its tests; `check_literals.py` and two T02 tests; `render.py`;
  `requirements-ci.txt`.
- `config/`: the two environments and the schema; the generated values.
- `cdk/stacks/data.py`, plus T08's outputs test.
- `.gitignore`.

**Testing performed:**
- Molecule from scratch, both roles, arm64. Idempotence reports changed 0. 17 breaches, each caught by its named
  check.
- `ansible-lint --profile production` is clean.
- Tool tests: 145 passed, 9 skipped. cdk tests: 131 passed.
- `render --check` and `check_literals` are clean.
- 28 mutation rows (manual, in fresh copies of `HEAD`):
  - I1–I10, all killed;
  - roles B1–B11, B4b and C1–C6: all killed except B4 (equivalent) and B8 (offline, [L]).

**Specification references:** task 12; R34; R35; R15; L1; L2; L4; L10; frozen D01–D11; phase-3 D01–D14; phase-8
IR01–IR05; phase-11 T01–T05.

**Follow-ups:**
- **Task 11/14 [L]** (`ansible/README.md`):
  - modprobe and real swapoff;
  - chrony synchronised, with the metric equal to `chronyc tracking`'s System time and under 100 ms;
  - SSM reach;
  - CNI `loopback`;
  - Cilium's `rp_filter`;
  - the sandbox digest and kubeadm's pause check;
  - the first amd64 CI run.
- **Task 14:** `apt-mark hold` on the Kubernetes packages; the live runner image needs the Session Manager
  plugin.
- **Task 23:** mount `/var/lib/node_exporter/textfile` and alert on `node_chrony_*`.
