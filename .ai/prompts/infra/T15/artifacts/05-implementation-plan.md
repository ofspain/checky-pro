# infra · T15 · Phase 5 — Implementation Plan

1. **Config (D09):**
   - `versions.etcd_image` and `versions.aws_cli_image`, by digest;
   - `data.etcd_snapshots.{scratch_limit, starting_deadline_s, active_deadline_s, cpu_request, memory_request,
     memory_limit}`;
   - both environments and the schema;
   - render's Ansible target gains both images. Its cdk target gains `data.etcd_snapshots.retention_days`.
2. **render (D04):** `etcd_snapshot_schedule()` derives the cron line, and refuses an interval that does not divide
   the hour. Tests in `tools/tests/test_t15_render.py`.
3. **CDK (D03, D05):** the etcd-snapshots bucket gets an `expire` rule (`retention_days`, and incomplete uploads
   after 1 day) and the output `EtcdSnapshotsBucketName`.
   - Tests in `cdk/tests/test_t15_etcd_snapshots.py`.
   - T08's lifecycle and outputs tests are widened.
   - `app.py` REQUIRED.
4. **Inventory (D03):** `own_bucket()` validates both buckets, and `etcd_snapshot_bucket` is emitted. T12's tests
   are widened with four refusals.
5. **The role (D01, D02, D06):** `roles/etcd_snapshot`: the bucket guard, the directory, `cronjob.yaml.j2`.
   `bootstrap.yml` runs it after `api_proxy`.
6. **The restore (D07):**
   - `playbooks/restore-etcd.yml`;
   - its task files: `fetch.yml`, `member.yml`, `guard.yml`;
   - `args.yml`, which holds every command line.
7. **The scenario (D08):**
   - checks and breaches;
   - bucket refusals;
   - the rehearsal: `files/pki.py`, `files/rehearse.sh`, `files/run_pod.py`, and the per-member task files.
8. **boto3** pinned in `ansible/requirements.txt`.
9. **Docs:** the README's T15 section, with the [L] list.
10. **Checks and mutation rows.**
