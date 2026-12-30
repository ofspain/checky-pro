# infra · T15 · Phase 2 — Task Implementation Brief

**Task:** T15, etcd snapshots.

**Purpose:** the cluster's etcd state can be recovered after losing the whole cluster (R6), from a snapshot in S3
at most one interval old (R10).

**Scope:**
- **In:**
  - `roles/etcd_snapshot`: the periodic snapshot and its upload.
  - Retention of 7 days.
  - `playbooks/restore-etcd.yml`.
  - An offline restore rehearsal.
  - The pins in config.
  - The README [L] list.
- **Out:**
  - kubeadm init and join (task 14).
  - The Cilium IMDS policy (task 17 names the job's namespace and labels).
  - The snapshot-age alert (task 23).
  - The live rehearsal (task 14 onwards, R45 in task 26).

**Business Rules:** R10; R6; R13; R17; R35; agents.md.

**Locked Decisions:** L1; L4; L6; L8.

**Dependencies:**
- the T09 node role;
- the T08 bucket;
- `data.etcd_snapshots.*`;
- kubeadm's etcd PKI (task 14);
- the Molecule platform.

**Inputs:** config (interval, retention, the tooling's versions and digests, node names and addresses, the bucket
name from cdk outputs).

**Outputs:**
- S3 objects under the etcd-snapshots bucket.
- The restore playbook.

**State Changes:**
- the role's files on the nodes (or cluster objects, per OQ-T15-1);
- the bucket's lifecycle rule, if CDK owns retention.

**Files to Create:**
- `ansible/roles/etcd_snapshot/**`;
- `ansible/playbooks/restore-etcd.yml`;
- the tests.

**Files to Modify:**
- `config/*` and the schema;
- `tools/render.py`;
- possibly `cdk/stacks/data.py`;
- `ansible/README.md`;
- `bootstrap.yml`.

**Files NOT to Modify:** `spec/`, `infra/deploy/`, the services, the other roles' behaviour.

**Acceptance Criteria:** AC1–AC6 (phase 1).

**Required Tests:**
- Molecule with breaches.
- The offline restore with real etcd binaries.
- The CDK lifecycle test (if any).
- Mutation rows.
- [L] items listed.

**Constraints:**
- No credentials on disk: the node role through IMDS.
- The etcd client key stays on the node.
- Pins by version and checksum or digest, arm64.
- No value typed twice.
- A failed snapshot must be visible: task 23 alerts on its age.

**Open Questions:** OQ-T15-1 to OQ-T15-6, for phase 3.
