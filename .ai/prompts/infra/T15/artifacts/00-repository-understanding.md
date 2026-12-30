# infra · T15 · Phase 0 — Repository Understanding

## Architecture summary (the part T15 touches)

- **Hosts** (`infra/platform/ansible/`):
  - roles `baseline` and `containerd` (T12) and `api_proxy` (T13);
  - `playbooks/bootstrap.yml`;
  - Molecule on a privileged Ubuntu 24.04 systemd container (`molecule/Dockerfile.j2`), run through
    `bin/toolbox`;
  - the inventory is generated from cdk outputs (`tools/inventory.py`), and the connection is SSM.
- **The cluster:** kubeadm with stacked etcd on all three nodes (design L1). It is not built yet: that is task 14,
  live. The API server's endpoint is the T13 proxy.
- **AWS** (built, not deployed):
  - The `etcd-snapshots` bucket (`cdk/stacks/data.py`): SSE-KMS with the platform key and a bucket key, all public
    access blocked, SSL enforced, RETAIN, not versioned, **no lifecycle rule**.
  - The node role (`cdk/stacks/cluster.py:127-130`) may `PutObject`, `GetObject` and `DeleteObject` on its objects,
    `ListBucket` on it, and use the platform key through S3 (`BucketKeyThroughS3`).
- **Config:**
  - `data.etcd_snapshots.{interval_minutes: 60, retention_days: 7}`, in both environments and the schema;
  - rendered for Ansible (`data_etcd_snapshots_*`) and Flux (`platform-values.yaml`);
  - used by `tools/cost_model.py`.

## Existing code this task touches

**Exists:**
- the bucket and its node-role grants;
- the config keys;
- `roles/README.md` and `playbooks/ping.yml`, which name `etcd_snapshot` and `restore-etcd` as future work;
- design §6, which names `roles/etcd_snapshot` and `playbooks/restore-etcd.yml`.

**New:** the role, the restore playbook, their tests, and probably the bucket's retention.

## Established patterns

- Roles:
  - values come from the rendered `group_vars` (R35);
  - binaries are fetched by version with per-architecture sha256 (T12 containerd);
  - images are pinned by digest in `versions.*` (T13).
- Molecule:
  - `checks.yml` holds assert tasks named "Check: …";
  - `breach.yml` requires the named check to fail;
  - idempotence must report changed 0;
  - `ansible-lint --profile production`.
- An offline behavioural test runs the real binary in Docker from the verify play (T13's `failover.sh`).
- CDK:
  - config-driven;
  - `cdk-nag` acknowledgements with reasons;
  - tests per task in `cdk/tests/test_tNN_*.py`, whose expected values are typed, never read from the stack.
- Mutation rows run in fresh copies of `HEAD`, with clean controls.

## Testing conventions

- **Molecule:** destroy, syntax, create, converge, idempotence, verify, destroy.
- **pytest** for `tools/` and `cdk/`.
- **CI:** `.github/workflows/infra.yml`.
- Everything marked [L] is listed in a README and recorded in `infra/platform/drills/` when run live.

## Known gaps / unknowns

- **Where the snapshot runs.** Design §L8 says "the etcd-snapshot **job**", a pod matched by namespace and labels,
  that may reach IMDS for the node role. Design §1 and §6 put etcd snapshots in Ansible (`roles/etcd_snapshot`).
  Both may hold: Ansible could install a Kubernetes job, or a host timer. I do not know which is intended.
- **The etcd version** that kubeadm 1.37.4 installs, and whether `etcdctl` and `etcdutl` ship in its image:
  not measured yet.
- **Retention:** nothing expires objects in the bucket today.
- **The restore rehearsal** needs a live cluster (task 14 onwards). What can be rehearsed offline: I do not know
  yet.
