# infra · T15 — Phase 11 — Test Review

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T15 — etcd snapshots |
| **Spec section** | R10, R6, R17, R35 |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

**Task statement (verbatim):**
> T15, etcd snapshots.

---

## Method

Reviewed the Phase 10 test manifest and the current test implementation for `roles/etcd_snapshot`, `playbooks/restore-etcd.yml`, `tools/tests/test_t15_render.py`, `cdk/tests/test_t15_etcd_snapshots.py`, and `tools/tests/test_t12_inventory.py`. No code was changed.

The manifest matches the implementation well. The two highest-severity Phase 8 findings (IR01 schedule hardcoding and IR02 missing member-guard negative control) are both resolved. The remaining gaps are mostly about edge cases and operational limits that the current suite does not exercise.

---

## Resolved Phase 8 findings

| Finding | Resolution |
|---|---|
| **IR01 — hardcoded schedule in `checks.yml`** | `tasks/checks.yml:40` now compares the schedule to `data_etcd_snapshots_schedule`. `tools/tests/test_t15_render.py` covers the derivation logic, including intervals that divide the hour and intervals that do not. |
| **IR02 — no negative control for the restore member guard** | `verify.yml:259-274` now runs `guard.yml` with a wrong node address and asserts that the task `Refuse unless the members are the nodes` is the one that fails. |

---

## Gaps

### 1. `checks.yml` still hardcodes `startingDeadlineSeconds` and `activeDeadlineSeconds`
**Gap ·** The Molecule check asserts `startingDeadlineSeconds == 600` and `activeDeadlineSeconds == 900`. These values come from `data_etcd_snapshots_starting_deadline_s` and `data_etcd_snapshots_active_deadline_s` in the rendered config. If the config changes, the check will fail even though the template is correct.  
**Why it matters ·** Same class of bug as IR01; the test is not config-driven for deadline values.  
**Suggested test ·** Compare to `data_etcd_snapshots_starting_deadline_s` and `data_etcd_snapshots_active_deadline_s`, and add `tools/tests/test_t15_render.py` cases (or extend existing ones) that vary these values and verify the rendered CronJob carries them.

### 2. No breach for `activeDeadlineSeconds` / `startingDeadlineSeconds`
**Gap ·** The 15 breaches do not mutate either deadline. A regression that removed or changed them would only be caught by the positive check, not by a breach that proves the check is load-bearing.  
**Suggested test ·** Add two breaches: one that changes `startingDeadlineSeconds` and one that changes `activeDeadlineSeconds`, each expecting the schedule/limits check to fail.

### 3. No breaches for pod-level security or placement properties
**Gap ·** The checks verify `priorityClassName`, `nodeSelector`, `tolerations`, `dnsPolicy`, `automountServiceAccountToken`, and the pod `securityContext` (runAsUser, runAsGroup, seccompProfile). None of these have a dedicated breach.  
**Why it matters ·** A regression that dropped `automountServiceAccountToken: false` is covered, but one that dropped `hostNetwork` is covered; however, regressions in `nodeSelector`, `tolerations`, `priorityClassName`, `dnsPolicy`, or the pod `securityContext` are only caught by the positive checks, not proven to be caught.  
**Suggested test ·** Add a small number of high-value breaches:
- remove the `nodeSelector`;
- remove the `tolerations`;
- change `dnsPolicy` to `ClusterFirst`;
- change `priorityClassName`;
- add `runAsNonRoot: true` or remove `seccompProfile`.

### 4. No test that `fetch.yml` refuses an empty bucket or a missing key
**Gap ·** The offline rehearsal always has two snapshots. `playbooks/restore-etcd/fetch.yml` uses `max` on a filtered list before asserting anything; with an empty bucket it would raise a Jinja runtime error rather than a clear failure. There is no test for the `snapshot_key=<missing>` path either.  
**Why it matters ·** Disaster recovery is the worst time to get an unclear error.  
**Suggested test ·** Add two negative cases to the rehearsal (or a separate unit test of `fetch.yml`):
- run `fetch.yml` against an empty bucket and assert a clear "no snapshots found" message;
- run `fetch.yml` with `snapshot_key=etcd-snapshot-nonexistent.db` and assert "is not in".

### 5. No test for restore playbook idempotency / resumability
**Gap ·** Phase 8 IR03 noted that `restore-etcd.yml` is not rerunnable. The test manifest does not claim to test this.  
**Why it matters ·** AC5 says idempotent. While the role is idempotent, the restore playbook is a production artifact that may need to be resumed after a transient failure.  
**Suggested test ·** Either document the playbook as intentionally non-idempotent in the README, or add a test that runs it a second time against the already-restored rehearsal cluster and asserts it does not fail or corrupt state.

### 6. No test that the downloaded snapshot's checksum propagates and is enforced per node
**Gap ·** The playbook computes a SHA-256 on the operator's machine and compares each node's copy to it, but the rehearsal copies the file with `ansible.builtin.copy` and does not simulate corruption.  
**Why it matters ·** A corrupted copy would only be caught in production, not in rehearsal.  
**Suggested test ·** After copying the snapshot to one rehearsal member, append a byte to it and assert that the restore playbook's checksum assertion is the task that fails.

### 7. No test for a corrupt snapshot object
**Gap ·** The snapshot job runs `etcdutl snapshot status` before upload, so a corrupt snapshot never reaches S3. But if an object were corrupted in S3 (e.g., by a malicious or buggy process), `etcdutl snapshot restore` would fail during restore.  
**Suggested test ·** Optional: create a deliberately corrupt object in moto, run `fetch.yml`, and assert that the restore step fails with a clear "snapshot status" or "restore" error.

### 8. Mutation rows were not fully run
**Gap ·** The manifest states: "E1–E6 and R1–R4 killed; R5 now covered by the IR02 case; R6 equivalent. No further rows were run, per the owner on 2026-12-30."  
**Why it matters ·** Mutation testing is the suite's strongest validation. Stopping early leaves surviving mutants unverified.  
**Suggested test ·** Run the remaining mutation rows (or at least enumerate them in the artifact) and kill any survivors before sign-off.

### 9. No breach for the memory `emptyDir` (the `/tmp` volume)
**Gap ·** The checks assert the `tmp` volume is a memory `emptyDir` with `sizeLimit: 16Mi`. There is no breach that removes the `medium: Memory` or the `sizeLimit`.  
**Suggested test ·** Add a breach that removes `medium: Memory` from the `tmp` volume and expects the mounts check to fail.

### 10. No test that the rendered inventory refuses a malformed etcd bucket name at the role level
**Gap ·** `tools/tests/test_t12_inventory.py` verifies the inventory tool refuses bad `EtcdSnapshotsBucketName` values. `tasks/refuse.yml` verifies the role's bucket-name guard. The two overlap but do not fully match; for example, the role guard's regex (`^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$`) is not the same as the inventory check.  
**Why it matters ·** A bucket name that passes inventory but is rejected by the role (or vice versa) would fail at deploy time.  
**Suggested test ·** Align the two sets of refusal cases, or at least document which check owns which malformed shape.

### 11. The offline rehearsal does not test the `Start the API server and the controllers` step
**Gap ·** The rehearsal has no kube-apiserver/kube-controller-manager static pods, so the final part of `restore-etcd.yml` is not exercised offline.  
**Why it matters ·** This is acknowledged as `[L]` in the README, so it is not a hidden gap, but the test review should note it explicitly.

### 12. No test that the snapshot upload stores or verifies object metadata
**Gap ·** Phase 8 IR10 recommended storing the snapshot's SHA-256 as S3 object metadata and verifying it on download. The manifest does not include this.  
**Suggested test ·** If implemented, add an assertion that the uploaded object has a `x-amz-meta-sha256` (or similar) header equal to the snapshot's checksum, and that `fetch.yml` verifies it.

---

## Non-gaps (acknowledged as covered)

- **Molecule sequence** runs destroy, syntax, create, converge, idempotence, verify, destroy.
- **9 checks** cover the CronJob, labels, network/placement, snapshot/check, upload, security/resources, mounts, and file modes.
- **15 breaches** are listed and each targets a specific check.
- **`tasks/refuse.yml`** covers 5 malformed bucket names.
- **Offline rehearsal** uses real etcd 3.7.0 binaries, TLS, moto S3, the rendered CronJob's containers, and the restore playbook's own task files.
- **`tools/tests/test_t15_render.py`** tests schedule derivation, valid intervals, invalid intervals, and schema limits.
- **`cdk/tests/test_t15_etcd_snapshots.py`** tests the 7-day lifecycle rule, config-driven expiry, and the bucket output.
- **`tools/tests/test_t12_inventory.py`** widened its refusal cases for the etcd-snapshots bucket.
- **`ansible-lint --profile production`** is clean.
- **IR02 is now covered** by a dedicated guard-refusal case in `verify.yml`.

---

## Summary

T15's test suite is comprehensive and the two highest-severity Phase 8 findings are resolved. The remaining work is mainly edge-case hardening: make the deadline checks config-driven, add breaches for security/placement properties, test empty/missing snapshots in `fetch.yml`, test restore resumability and checksum enforcement, and finish the mutation row run. These are all small additions; the core coverage is strong.
