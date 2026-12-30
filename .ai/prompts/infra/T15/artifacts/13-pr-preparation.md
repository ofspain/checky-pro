# infra · T15 · Phase 13 — PR Preparation

**Commit title:** `infra(T15): etcd snapshots to S3 hourly with 7-day expiry, and restore-etcd.yml, rehearsed offline on a real etcd`

**Files changed:**
- `ansible/`:
  - `roles/etcd_snapshot/` (role and scenario);
  - `playbooks/restore-etcd.yml` and `playbooks/restore-etcd/*`;
  - `playbooks/bootstrap.yml`;
  - `requirements.txt` (boto3);
  - `README.md`.
- `cdk/`: `stacks/data.py` (the expiry rule and the output), `app.py`, the T15 test, and T08's tests.
- `config/`: both environments and the schema.
- `tools/`: `render.py` (the schedule), `inventory.py` (the bucket), and their tests.
- Generated values; `.gitignore`.

**Testing performed:**
- Molecule from scratch, arm64: idempotent; 15 breaches; 5 bucket refusals; the member-guard and missing-key
  refusals; the real-etcd restore rehearsal.
- Lint is clean.
- Tool tests: 148 passed. cdk tests: 134 passed.
- render `--check` and `check_literals` are clean.
- Mutation rows: 11 run, 9 killed, 1 equivalent, and R5 (the survivor) covered since. Stopped by the owner.

**Specification references:** task 15; R10; R6; R17; R35; L1; L4; L6; L8; frozen D01–D11; phase-8 IR01–IR10;
phase-11 TR01–TR12.

**Follow-ups:**
- **Task 14:**
  - apply `/etc/kubernetes/etcd-snapshot/cronjob.yaml` after `kubeadm init`;
  - pin kubeadm's etcd image to `versions.etcd_image`.
- **Task 26 [L]:** the whole `restore-etcd.yml` on rehearsal, timed (R45).
- **Task 23:** alert on the newest snapshot's age, and on failed jobs.
- **Task 17:** nothing for this job; it is on the host network, admitted only in `kube-system`.
