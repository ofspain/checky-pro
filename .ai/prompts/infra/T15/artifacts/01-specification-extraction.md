# infra · T15 · Phase 1 — Specification Extraction

## Business Rules
- **R10** [S][L]: an etcd snapshot is written to S3 at least hourly and kept 7 days.
- **R6** (context): a full rebuild uses "the etcd snapshot" (R45's drill, task 26), so the restore must work from
  an S3 snapshot onto new nodes.
- **R13:** the bucket is encrypted at rest (it is, SSE-KMS).
- **R17 / L8:** only the etcd-snapshot job and the EBS CSI controller may reach IMDS, matched by exact namespace
  and labels.
- **R35:** values come from config: interval, retention and versions.

## Locked Decisions
- **L1:** stacked etcd on the three control-plane nodes.
- **L4:** Ansible owns the hosts, including etcd snapshots (design §1).
- **L8:** the node role holds the etcd-snapshot prefix. The snapshot job is a pod allowed IMDS.
- **L6:** stateful resources are RETAIN, in their own stacks.
- **agents.md:**
  - pin versions in config;
  - arm64;
  - idempotent;
  - measure before writing;
  - [L] items are recorded in `drills/`.

## Files involved
- **New:**
  - `ansible/roles/etcd_snapshot/**` and its Molecule scenario;
  - `ansible/playbooks/restore-etcd.yml`.
- **Existing to extend:**
  - `config/*.yaml` and `schema.json` (versions for the snapshot tooling, possibly a schedule);
  - `tools/render.py` (the Ansible target);
  - `cdk/stacks/data.py` (the bucket's expiry, if retention is S3's), and a T08-style test;
  - `ansible/README.md`;
  - `playbooks/bootstrap.yml`, if the role runs at bootstrap.
- **Read only:** `cdk/stacks/cluster.py` (the node role).

## Dependencies
- The node role's S3 and KMS grants (T09).
- Config `data.etcd_snapshots.*`.
- kubeadm's etcd certificates (task 14: `/etc/kubernetes/pki/etcd/`).
- The T12 and T13 Molecule platform.
- Cilium's IMDS policy (task 17), which must name the job's namespace and labels.

## Acceptance Criteria
- **AC1 (R10):** a snapshot of the cluster's etcd is written to the etcd-snapshots bucket at the configured interval
  (60 min).
- **AC2 (R10):** snapshots are kept 7 days (`retention_days`) and removed after.
- **AC3:** `restore-etcd.yml` restores a chosen or latest snapshot onto the three control-plane members.
- **AC4:** the restore is rehearsed: offline as far as possible, and live on rehearsal [L].
- **AC5:** idempotent, Molecule, lint.
- **AC6 (R35):** every value from config.

## Tests required
- **Molecule:** the role's files, with breaches.
- **An offline restore test:** real etcd members, snapshot, loss, restore, data back.
- **A CDK test** for the bucket's expiry, if it is added there.
- **Mutation rows.**
- **[L]:** the first hourly object appears; the expiry acts; the restore on rehearsal.

## Open Questions (for phase 3)
- **OQ-T15-1 — where the snapshot runs:**
  - (a) a Kubernetes CronJob in `kube-system` on the control-plane nodes, with host network, the etcd client
    certificate by hostPath, and the node role through IMDS (L8's "job");
  - (b) a systemd timer on each node, installed by Ansible;
  - (c) Ansible installs (a).
- **OQ-T15-2 — retention:** an S3 lifecycle expiration on the bucket (CDK, `retention_days`), or deletion by the
  job (the role has `DeleteObject`).
- **OQ-T15-3 — one snapshot per interval for the cluster, or one per node.** With three members, one copy suffices
  for restore, and per-node copies triple the cost.
- **OQ-T15-4 — the tooling and its pins:** etcdctl and etcdutl from the etcd release (checksummed) or kubeadm's etcd
  image; the upload client (AWS CLI image, or other).
- **OQ-T15-5 — the restore procedure:**
  - which snapshot;
  - stop the API servers and etcd on all three (move the static-pod manifests);
  - `etcdutl snapshot restore` per member with the initial cluster from config;
  - swap the data dirs;
  - restart;
  - verify.
- **OQ-T15-6 — what the offline rehearsal proves,** and what stays [L].
