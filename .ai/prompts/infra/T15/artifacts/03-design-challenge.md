# infra · T15 — Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T15 — etcd snapshots |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim):**
> T15, etcd snapshots.

---

## Scope and method

This is an adversarial review of `artifacts/02-task-implementation-brief.md` for **infra · T15 — etcd snapshots**. Findings are against the brief itself; no code was changed.

The brief correctly maps the inputs, outputs, and files, but it leaves all six open questions unresolved. The design challenge below proposes concrete resolutions so the frozen brief can move to implementation.

---

## Findings

### 1. The six open questions are referenced but not answered
**Issue ·** The Phase 2 brief ends with "Open Questions: OQ-T15-1 to OQ-T15-6, for phase 3." Phase 1 enumerated them (where the snapshot runs, retention, one-per-cluster vs per-node, tooling, restore procedure, offline rehearsal scope), but Phase 2 resolves none. Without answers, Phase 5 cannot implement and Phase 6 cannot test.  
**Severity ·** High — this is an incomplete brief.  
**Recommendation ·** Resolve all six in the frozen brief before Phase 5. Proposed resolutions are in Findings 2–7 below.

### 2. Where the snapshot runs needs a decision (OQ-T15-1)
**Issue ·** The choices are a Kubernetes CronJob, a systemd timer, or Ansible installing (a). The brief does not choose. L8 says "the snapshot job is a pod allowed IMDS", which strongly points to a CronJob.  
**Severity ·** High — drives the role's structure.  
**Recommendation ·** Lock the frozen brief to option (a): a Kubernetes CronJob in `kube-system` on the control-plane nodes, with `hostNetwork: true`, `nodeSelector`/`tolerations` for control-plane, a `hostPath` mount of `/etc/kubernetes/pki/etcd/`, and IMDS-based credentials. The role's deliverable is the CronJob manifest (and supporting scripts) placed in `/etc/kubernetes/manifests` or applied as a static pod? CronJobs are not static pods; they are API objects. The role can template the CronJob YAML and apply it with `kubectl`, or write it to a manifests directory that an admin applies. Since Ansible owns the hosts, the simplest is for the role to write the CronJob manifest to a file and apply it with `kubectl` once the cluster exists. But T15 runs before task 14's kubeadm? The brief says `bootstrap.yml` may run it at bootstrap. If applied at bootstrap, `kubectl` is not available.  
**Better resolution ·** The role writes the CronJob manifest to `/etc/kubernetes/etcd-snapshot/cronjob.yaml` and a small wrapper script. It is **not** applied by T15; task 14 or a post-kubeadm step applies it. This preserves the Ansible-owns-hosts principle and avoids needing a working API server during bootstrap. Document this hand-off.

### 3. Retention mechanism needs a decision (OQ-T15-2)
**Issue ·** The choices are S3 lifecycle expiration (CDK) or deletion by the job. The brief says "the bucket's lifecycle rule, if CDK owns retention."  
**Severity ·** Medium — affects CDK, role permissions, and AC2 testing.  
**Recommendation ·** Lock the frozen brief to **S3 lifecycle expiration owned by CDK** (`data.py`). This is simpler, requires no `DeleteObject` permission for the snapshot job, and aligns with L6 (stateful resources RETAIN in their own stacks). Add a CDK test asserting the bucket has an expiration rule of 7 days. The role does not delete snapshots.

### 4. One snapshot per interval for the cluster needs to be locked (OQ-T15-3)
**Issue ·** With three etcd members, one snapshot per interval is sufficient and cheaper. The brief does not decide.  
**Severity ·** Medium — cost and schedule design.  
**Recommendation ·** Lock the frozen brief to **one snapshot per interval**. The CronJob has `concurrencyPolicy: Forbid` and a schedule from config (e.g., `0 * * * *` for hourly). It runs on any control-plane node and snapshots the local etcd member. A snapshot of one member is consistent for restore because `etcdctl snapshot save` fetches a point-in-time snapshot from the cluster via the local member.

### 5. Tooling and image pins need a decision (OQ-T15-4)
**Issue ·** The choices are etcdctl/etcdutl from the etcd release (checksummed) or kubeadm's etcd image, and the upload client. The brief requires pins by version/checksum/digest and arm64.  
**Severity ·** High — determines the CronJob container design.  
**Recommendation ·** Lock the frozen brief to:
- **etcdctl/etcdutl:** use the official `etcd` image pinned by digest (arm64). Supply the binary to the upload container via an init container.
- **upload client:** use the official `amazon/aws-cli` image pinned by digest (arm64).
- **Pod design:** a single CronJob Pod with:
  - `initContainers`:
    1. `copy-etcdctl` (etcd image) copies `etcdctl` and `etcdutl` to a shared `emptyDir`.
  - `containers`:
    1. `snapshot-upload` (aws-cli image) runs a shell command that calls `/shared/etcdctl snapshot save /tmp/snapshot.db ...` and then `aws s3 cp /tmp/snapshot.db s3://{{ bucket }}/{{ timestamp }}.db`.
- Config schema adds `versions.etcd_snapshot_etcd_image` and `versions.etcd_snapshot_awscli_image` with `image` and `digest` fields.

This avoids building a custom image while keeping everything pinned.

### 6. The restore procedure needs a step-by-step design (OQ-T15-5)
**Issue ·** AC3 requires `restore-etcd.yml` to restore a chosen or latest snapshot onto the three control-plane members. The brief lists steps but does not lock them.  
**Severity ·** High — the playbook is the core deliverable.  
**Recommendation ·** Lock the frozen brief to the following procedure:
1. Input: the snapshot S3 key (or `latest`). The playbook runs from a control-plane node or bastion with `kubectl` and SSH to all three nodes.
2. Download the snapshot from S3 to a temp directory on each node (or one node and copy).
3. Stop API servers and etcd on all three nodes by moving their static-pod manifests out of `/etc/kubernetes/manifests` and waiting for kubelet to stop the pods.
4. On each node, run `etcdutl snapshot restore <snapshot.db>` with `--name <node-name>`, `--initial-cluster <nodes>=https://<addr>:2380`, `--initial-cluster-token ...`, `--initial-advertise-peer-urls https://<addr>:2380`, `--data-dir /var/lib/etcd-restored`.
5. Replace `/var/lib/etcd` with `/var/lib/etcd-restored` (or reconfigure kubelet to use restored dir).
6. Move the etcd static-pod manifests back, then the API-server manifests.
7. Wait for etcd and API servers to become healthy.
8. Verify: run `etcdctl endpoint health` for all three members.

Document that the live rehearsal is [L] and owned by task 26.

### 7. The offline rehearsal scope needs to be defined (OQ-T15-6)
**Issue ·** The brief says "an offline restore rehearsal" and "live on rehearsal [L]", but does not say what the offline test proves.  
**Severity ·** Medium — test boundaries.  
**Recommendation ·** Lock the frozen brief:
- **Offline test (Molecule):** render the CronJob manifest and restore playbook; run a containerized etcd cluster with the pinned etcd image; take a snapshot; write a test key; restore the snapshot to new data dirs; verify the key is present. This proves the restore *procedure* and the etcdutl commands work.
- **[L] live rehearsal:** run `restore-etcd.yml` against the rehearsal cluster after task 14 has built it; verify the cluster recovers. Owned by task 26.

### 8. No mention of the snapshot object key format
**Issue ·** AC1 says snapshots are written at the configured interval. The S3 object key must include a timestamp so task 23's age alert can identify the latest snapshot. The brief does not specify the key format.  
**Severity ·** Low — design detail with cross-task impact.  
**Recommendation ·** Lock the key format in the frozen brief, for example:
```
s3://<bucket>/<cluster-name>/etcd-snapshot-<YYYYMMDDTHHMMSS>.db
```
Use UTC time from the container. The prefix (`<cluster-name>/`) allows multiple clusters in one bucket and simplifies lifecycle rules.

### 9. No mention of how the job discovers the bucket name and node identity
**Issue ·** The CronJob needs the S3 bucket name, the local node name, and the etcd endpoints. The brief says inputs include node names/addresses and bucket name from CDK outputs. It does not say how these reach the pod.  
**Severity ·** Medium — config wiring.  
**Recommendation ·** Lock the frozen brief:
- The role renders the CronJob manifest with the bucket name and cluster initial cluster string from Ansible's rendered config.
- The pod uses `hostname` or the Kubernetes downward API to know its node name.
- The etcd endpoint is `https://127.0.0.1:2379` because the pod uses `hostNetwork` and runs on a control-plane node.

### 10. No mention of failure handling and alert support
**Issue ·** The constraint says "A failed snapshot must be visible: task 23 alerts on its age." The snapshot job should not silently fail. The brief does not say how failures are surfaced.  
**Severity ·** Low — mostly task 23, but T15 must enable it.  
**Recommendation ·** Lock the frozen brief:
- The CronJob has `restartPolicy: OnFailure` and `backoffLimit: 2`.
- On failure, the job pod exits non-zero; task 23's alert checks the age of the newest S3 object.
- The job does not send notifications itself.

### 11. AC table should be inlined
**Issue ·** The Phase 2 brief says "AC1–AC6 (phase 1)" without carrying the text. Readers must open Phase 1.  
**Severity ·** Low.  
**Recommendation ·** Inline the full AC table in the frozen brief so Phase 5–13 have one document.

### 12. `bootstrap.yml` modification is conditional
**Issue ·** The brief lists `bootstrap.yml` as a file to modify, but the CronJob cannot be applied until the cluster exists. The role can write the manifest file during bootstrap, but application must wait.  
**Severity ·** Low — sequencing.  
**Recommendation ·** Lock the frozen brief: T15's role runs during bootstrap **only** to write the CronJob manifest and any host scripts/config; a separate playbook or task 14 applies the manifest after the API server is available. If the role also runs post-bootstrap, it is idempotent.

---

## Open Questions

All six OQs need resolution before Phase 5. The proposed resolutions above are:
- **OQ-T15-1:** Kubernetes CronJob in `kube-system`; the role writes the manifest, task 14/post-bootstrap applies it.
- **OQ-T15-2:** S3 lifecycle expiration owned by CDK.
- **OQ-T15-3:** One snapshot per interval for the cluster.
- **OQ-T15-4:** etcd image + AWS CLI image, both pinned by digest; init container copies etcdctl/etcdutl.
- **OQ-T15-5:** `restore-etcd.yml` stops static pods, restores per member, swaps data dirs, restarts, verifies.
- **OQ-T15-6:** Offline Molecule test with containerized etcd; live rehearsal [L] in task 26.

Until these are locked, Phase 5 cannot proceed with confidence.
