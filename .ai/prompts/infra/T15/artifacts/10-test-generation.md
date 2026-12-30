# infra · T15 · Phase 10 — Test Manifest

**Molecule** (`roles/etcd_snapshot/molecule/default/`): destroy, syntax, create, converge, **idempotence**, verify,
destroy.

**`tasks/checks.yml`** (9 checks). Expected values are typed, or come from rendered config and render's schedule:
- the CronJob, its schedule and limits;
- L8's labels;
- the host network and node placement;
- the snapshot and its check;
- the upload;
- the containers' security, images and resources;
- the mounts;
- the file's modes.

**Breaches (15):** each must be caught by its named check.

**`tasks/refuse.yml`:** 5 malformed buckets, each refused by the role's guard.

**The rehearsal** (D08):
- **Setup:** three etcd 3.7.0 members with TLS and kubeadm's flags, and moto.
- **Snapshots:** the rendered CronJob's own containers (`run_pod.py`) run twice. Each run takes, checks and uploads
  a snapshot.
- **The playbook's own task files:**
  - `fetch.yml` chooses the newer of two UTC keys;
  - `member.yml` reads the manifests;
  - `guard.yml` accepts the members, **and refuses them when one node address is wrong** (IR02).
- **Restore:** with `args.yml`'s commands.
- **Checks:** three healthy members, the second write back, the third lost, a revision past 10⁹, the old data
  kept.

**Elsewhere:**
- `tools/tests/test_t15_render.py`: 4 tests;
- `cdk/tests/test_t15_etcd_snapshots.py`: 3 tests;
- `tools/tests/test_t12_inventory.py`: widened by 4 refusals;
- T08's lifecycle and outputs tests: widened.

**Lint:** `ansible-lint --profile production` is clean.

**Mutation rows** (phase 6): E1–E6 and R1–R4 killed; R5 now covered by the IR02 case; R6 equivalent. No further rows
were run, per the owner on 2026-12-30.
