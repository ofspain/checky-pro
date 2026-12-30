# infra · T15 · Phase 4 — Design Freeze

Kimi's phase 3 (`03-design-challenge.md`, findings 1–12) was resolved on the recommended defaults, except where a
measurement disagreed. Measured 2026-12-30.

## Measured

| Fact | Source |
|---|---|
| kubeadm v1.37.4 runs etcd **3.7.0** (`DefaultEtcdVersion = "3.7.0-0"`, `SupportedEtcdVersion` 34–36) | `cmd/kubeadm/app/constants/constants.go:330,511-515` at v1.37.4 |
| kubeadm's etcd client certificate for tools: `etcd/healthcheck-client.{crt,key}`, with `etcd/ca.crt`; client port 2379 | same file, lines 83, 95, 112, 114 |
| `registry.k8s.io/etcd:3.7.0-0` is a multi-arch index `sha256:6ecefbe2…724d5` (arm64, amd64, ppc64le). It holds `etcd`, `etcdctl` and `etcdutl` in `/usr/local/bin` and **has no shell** (`/bin/sh`: no such file) | `docker buildx imagetools inspect`, `docker run` |
| `public.ecr.aws/aws-cli/aws-cli:2.44.10` is a multi-arch index `sha256:6666d51c…8ec9` (arm64, amd64), equal to `latest` on 2026-12-30, with `sh`, `date` and `sha256sum`; 144 MB | same |
| `etcdutl snapshot restore` takes `--name`, `--initial-cluster`, `--initial-cluster-token`, `--initial-advertise-peer-urls`, `--data-dir`, `--bump-revision` and `--mark-compacted` | `etcdutl snapshot restore --help` in the pinned image |
| **The whole path works on 3.7.0:** a snapshot from a *follower* of a three-member cluster, a write after it, all data lost, each member restored from that one file. The new cluster has three new member IDs, all started, and the key reads its value at snapshot time | `t15probe/probe.sh` on Docker, http URLs |
| The containerd 2.4.4 tarball (T12) ships `ctr` | `tar -tzf` |
| With IMDSv2 and **hop limit 1** (L2, R17), only a pod on the host network can get a token | R17; T09's `MetadataOptions` |

## Decisions (frozen)

**D01 — Where it runs (OQ-T15-1, Kimi 2, 12).**
- A Kubernetes **CronJob** `etcd-snapshot` in `kube-system`, with `hostNetwork: true`, on control-plane nodes
  (`nodeSelector` with that label, and its toleration), and labels `app.kubernetes.io/name: etcd-snapshot`.
- **Why host network:** it is the only way to reach IMDSv2 at hop limit 1, and it reaches etcd on
  `https://127.0.0.1:2379`.
- **Note for task 17:** a host-network pod is outside Cilium's pod policy. So for this job, L8's "exact namespace"
  is enforced by Pod Security: only `kube-system` admits host networking, and every other namespace is
  `restricted`.
- **Delivery:**
  - The role runs in `bootstrap.yml` on every node and writes `/etc/kubernetes/etcd-snapshot/cronjob.yaml`
    (root, 0644; it holds the bucket name, no secret).
  - **Task 14 applies it** with `kubectl apply -f`, after `kubeadm init`. That hand-off goes in the README.

**D02 — The pod (OQ-T15-4, Kimi 5: changed, because the etcd image has no shell, so nothing can be copied out).**
- **Init container `snapshot`:** the etcd image, running
  `etcdctl --endpoints https://127.0.0.1:2379 --cacert … --cert …healthcheck-client.crt --key …healthcheck-client.key snapshot save /snap/etcd.db`.
- **Init container `check`:** the etcd image, running `etcdutl snapshot status /snap/etcd.db`, so a corrupt file
  fails the job before upload.
- **Container `upload`:** the AWS CLI image, running
  `sh -c 'aws s3 cp /snap/etcd.db "s3://$BUCKET/etcd-snapshot-$(date -u +%Y%m%dT%H%M%SZ).db" --only-show-errors'`,
  with `AWS_REGION` from config and `HOME=/tmp`.
- **Volumes:**
  - `/etc/kubernetes/pki/etcd` from the host, read-only (`Directory`);
  - `/snap` as an `emptyDir` with `sizeLimit` from config;
  - `/tmp` as a memory `emptyDir`.
- **Security:**
  - uid 0, because the client key is root's 0600;
  - `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false`, every capability dropped, `RuntimeDefault`.
- **Resources:** from config.

**D03 — The bucket name (Kimi 9).**
- The data stack adds the output `EtcdSnapshotsBucketName`.
- `tools/inventory.py` validates it, as it does the transfer bucket (`<project>-<env>-etcd-snapshots-<12 digits>`),
  and writes `etcd_snapshot_bucket` into the inventory.
- The node name is not needed: etcd is local.

**D04 — The schedule and the job's limits (OQ-T15-3, Kimi 4, 10).**
- **One snapshot per interval for the cluster.** render derives the cron schedule from `interval_minutes`:
  - `*/N * * * *` for N under 60;
  - `0 */H * * *` for a whole number H of hours;
  - render refuses an interval that does not divide 60, or the day. Rehearsal's 60 gives `0 */1 * * *`.
- `timeZone: Etc/UTC`.
- **Job limits:** `concurrencyPolicy: Forbid`, `startingDeadlineSeconds` and `activeDeadlineSeconds` from
  config, `backoffLimit: 2`, `restartPolicy: OnFailure`, 3 successful and 3 failed jobs kept.

**D05 — Retention (OQ-T15-2, Kimi 3).**
- CDK gives the etcd-snapshots bucket a lifecycle rule: expire current objects after
  `data.etcd_snapshots.retention_days`, and abort incomplete multipart uploads after 1 day. The bucket is not
  versioned, so expiry deletes.
- S3 expires at the next midnight UTC after the period, so each snapshot is kept at least 7 days (R10) and at most
  8.
- The job deletes nothing.
- A T15 cdk test checks it, with 7 typed.

**D06 — The object key (Kimi 8: changed).**
- `etcd-snapshot-<YYYYMMDDTHHMMSSZ>.db` at the bucket's root. UTC, so lexical order is time order, and "latest" is
  the greatest key.
- **No cluster prefix:** the bucket is already one environment's (naming).

**D07 — `playbooks/restore-etcd.yml` (OQ-T15-5, Kimi 6: changed in the mechanism).**
- It runs from the operator's machine over SSM (L4), as every playbook does. There is no SSH and no bastion.
- **Step 1, on localhost** (the operator's `AWS_PROFILE`): `snapshot_key`, default `latest`, which means the greatest
  `etcd-snapshot-*.db` key; download it; record its sha256.
- **Step 2, on each node:**
  - copy the file to `/var/lib/etcd-restore/snapshot.db` and check its sha256;
  - read the member's `--name` and `--initial-advertise-peer-urls` from its own
    `/etc/kubernetes/manifests/etcd.yaml`, the names kubeadm gave it;
  - build `--initial-cluster` from all three;
  - refuse unless there are `nodes_count` members, whose peer addresses are `nodes_private_addresses`.
- **Step 3, stop, all nodes:** move `etcd.yaml`, `kube-apiserver.yaml`, `kube-controller-manager.yaml` and
  `kube-scheduler.yaml` to `/etc/kubernetes/manifests-stopped/`, and wait until `crictl` shows no etcd or
  kube-apiserver container.
- **Step 4, restore, each node:**
  - `etcdutl snapshot restore` with `--name`, `--initial-cluster`, `--initial-advertise-peer-urls`, a fresh
    `--initial-cluster-token` (`restore-<UTC>`), `--bump-revision 1000000000` and `--mark-compacted` (watch caches
    must not see old revisions);
  - `--data-dir /var/lib/etcd-restore/data`;
  - run with `ctr -n k8s.io run` of the pinned etcd image, the one kubelet already pulled, so there is no extra
    binary to pin.
- **Step 5, swap:** move `/var/lib/etcd` to `/var/lib/etcd.pre-restore-<UTC>`, and the restored data into
  `/var/lib/etcd`.
- **Step 6, start:**
  - put `etcd.yaml` back on all three, and wait for `endpoint health` on all three and a member list of three;
  - then put back the other three manifests, and wait for the API server's `/readyz`.
- **Step 7:** the old data directories are left for the operator to remove. The README says so.
- **The argument list** of `etcdutl` and `etcdctl` lives in one place in the playbook (a vars file), so the offline
  test runs those exact arguments.

**D08 — The offline rehearsal (OQ-T15-6, Kimi 7).**
- **Molecule `etcd_snapshot`:**
  - the CronJob file is checked field by field, with breaches;
  - idempotence;
  - lint.
- **Then, on the Molecule host's Docker** (as T13's failover):
  1. a three-member etcd 3.7.0 cluster with TLS (a test CA and kubeadm-shaped certificates made by the test);
  2. a local S3 stand-in, pinned by digest in `tools/ci-versions.env` (test-only);
  3. the CronJob's **own containers and commands**, read from the rendered file, take and upload a snapshot;
  4. a key written after the snapshot; then every member's data deleted;
  5. the restore playbook's `etcdutl` and `etcdctl` arguments (D07's vars) restore and restart all three;
  6. require the snapshot-time value, three started members, and the later write gone.
- **[L], task 14/26:**
  - the CronJob applied, and the first hourly object;
  - the expiry acts;
  - the whole `restore-etcd.yml` on rehearsal, with timings (R45).

**D09 — Config (R35).**
- **New `versions.*`:**
  - `etcd_image {image: registry.k8s.io/etcd:3.7.0-0, digest}`. **Task 14 must give kubeadm the same image**, so
    the job and the restore use the running etcd's own tools. The README records it;
  - `aws_cli_image {image: public.ecr.aws/aws-cli/aws-cli:2.44.10, digest}`.
- **New `data.etcd_snapshots.*`:**
  - `scratch_limit: 3Gi` (etcd's default quota is 2.1 GB);
  - `starting_deadline_s: 600`;
  - `active_deadline_s: 900`;
  - `cpu_request`, `memory_request`, `memory_limit`.

**D10 — Failure visibility (Kimi 10).**
- A failed run is a failed Job (non-zero exit).
- Task 23 alerts on the newest object's age, and on failed jobs. T15 sends nothing.

**D11 — Out of scope (unchanged).**
- kubeadm and applying the CronJob (task 14);
- the IMDS policy (task 17);
- the alerts (task 23);
- the live rehearsal (task 26).

## Acceptance criteria (Kimi 11, inlined)

- **AC1 (R10):** the CronJob takes one snapshot of the cluster's etcd every `interval_minutes`, checks it, and
  writes it to the etcd-snapshots bucket under D06's key. Offline: the D08 run. [L]: the first hourly object.
- **AC2 (R10):** objects expire after `retention_days`. Checked by the cdk test. [L]: the expiry acts.
- **AC3:** `restore-etcd.yml` restores a chosen or the latest snapshot onto all three members by D07.
- **AC4:** the restore is rehearsed offline by D08, and live in task 26 [L].
- **AC5:** the role is idempotent; Molecule; lint clean.
- **AC6 (R35):** every value comes from config or the deploy outputs, and none is typed twice.
