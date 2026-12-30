# infra · T15 — Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T15 — etcd snapshots |
| **Spec section** | R10, R6, R17, R35, L8 |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

**Task statement (verbatim):**
> T15, etcd snapshots.

---

## Method

Independent adversarial review of the T15 implementation (`roles/etcd_snapshot`, `playbooks/restore-etcd.yml`, the CDK data stack, `tools/render.py`, and the Molecule scenario) against the frozen acceptance criteria and the Phase 7 self-review. No code was changed.

The implementation is strong overall: the CronJob design satisfies L8/R17, the offline rehearsal runs the real containers and commands, and the CDK test covers retention. The findings below are the issues that remain before the task can be considered fully reviewed.

---

## Findings

### IR01 — `checks.yml` hardcodes the CronJob schedule
| | |
|---|---|
| **Severity** | High |
| **Location** | `roles/etcd_snapshot/molecule/default/tasks/checks.yml:39` |
| **AC / rule** | AC6 / R35 |

`tools/render.py` derives the schedule from `data.etcd_snapshots.interval_minutes` and supports any interval that divides the hour (`*/30`, `*/20`, `*/15`, `*/10`, `*/5`, `*/2`, `*/1`). The Molecule check, however, asserts:

```yaml
etcd_snapshot_t_cj.spec.schedule == '0 * * * *'
```

If `interval_minutes` is changed to anything other than 60, the rendered CronJob will be correct but the test suite will fail. The check is testing the rendered artifact against a typed constant, not against the configured value it should carry.

**Recommendation:** Compare the schedule to `data_etcd_snapshots_schedule` from the rendered group vars, and add a breach that changes the schedule to an invalid value.

---

### IR02 — No negative control for the restore member-address guard
| | |
|---|---|
| **Severity** | Medium |
| **Location** | `playbooks/restore-etcd/guard.yml`, `roles/etcd_snapshot/molecule/default/verify.yml` |
| **AC / rule** | AC3 / R6 |

The Phase 7 self-review (SR1) left this open. `guard.yml` refuses to restore if the etcd members' peer URLs do not exactly match `nodes_private_addresses`. The Molecule suite tests the bucket-name guard (`tasks/refuse.yml`) but does **not** test that `guard.yml` catches a mismatched or tampered manifest. A regression that weakened the regex in `member.yml` or `guard.yml` would not be caught.

**Recommendation:** Add a Molecule case that mutates one rehearsal manifest's `--initial-advertise-peer-urls` to a wrong address and asserts that `guard.yml` is the task that fails.

---

### IR03 — `restore-etcd.yml` is fragile on rerun
| | |
|---|---|
| **Severity** | Medium |
| **Location** | `playbooks/restore-etcd.yml:124`, `playbooks/restore-etcd/args.yml:26-31` |
| **AC / rule** | AC5 |

The playbook is advertised as part of the Ansible-owned automation, but it is not rerunnable:

- `Start etcd` unconditionally moves `etcd.yaml` from `manifests-stopped/` back to `manifests/`. On a second run the source file is gone, so `mv` fails.
- The swap command moves `/var/lib/etcd` to `.pre-restore-<stamp>` and then moves `/var/lib/etcd-restore/data` to `/var/lib/etcd`. On rerun the old `.pre-restore` target may already exist and `/var/lib/etcd-restore/data` may be gone.

A real restore is a deliberate one-shot operation, but disaster-recovery playbooks often need to be resumed after a transient error (e.g., an SSM timeout or a bad snapshot key).

**Recommendation:** Either document the playbook as intentionally non-idempotent in the README, or make the move/swap steps idempotent (`creates`/state checks, overwriting the old backup only when a new restore dir exists). At minimum, add a `tags: [never]` or a prominent warning so it is not run by accident.

---

### IR04 — `restore-etcd.yml` crashes with an empty bucket
| | |
|---|---|
| **Severity** | Medium |
| **Location** | `playbooks/restore-etcd/fetch.yml:14-16` |
| **AC / rule** | AC3 / R6 |

When no snapshot exists, this expression:

```yaml
restore_etcd_key: >-
  {{ (restore_etcd_listed.s3_keys | select('match', '^etcd-snapshot-[0-9]{8}T[0-9]{6}Z\.db$') | max)
     if snapshot_key | default('latest') == 'latest' else snapshot_key }}
```

passes an empty sequence to Jinja's `max`, which raises a runtime error. The friendly assertion below (`restore_etcd_key in restore_etcd_listed.s3_keys`) is never reached.

**Recommendation:** Assert that the filtered key list is non-empty before calling `max`, with a clear message such as "no etcd snapshots found in s3://<bucket>".

---

### IR05 — The snapshot is copied to every node over the Ansible connection
| | |
|---|---|
| **Severity** | Low |
| **Location** | `playbooks/restore-etcd.yml:72-78` |
| **AC / rule** | AC3 / R6 |

The playbook downloads the snapshot to the operator's machine, then uses `ansible.builtin.copy` to push it to each of the three control-plane nodes. For a 2 GiB snapshot this is slow and memory-intensive over SSM, and it makes the operator's machine a bottleneck.

**Recommendation:** Consider having each node download its own copy from S3 using the node role/IMDS (the same mechanism the snapshot job uses). This keeps the snapshot out of the Ansible controller's memory and lets S3's bandwidth scale per node. The per-node checksum check against the original SHA-256 can still be done.

---

### IR06 — The offline rehearsal does not enforce the snapshot emptyDir size limit
| | |
|---|---|
| **Severity** | Low |
| **Location** | `roles/etcd_snapshot/molecule/default/files/run_pod.py:51-52` |
| **AC / rule** | AC4 |

`run_pod.py` creates a Docker volume for the `snap` emptyDir and does not enforce its `sizeLimit: 3Gi`. The real kubelet will enforce it, so this is not a functional gap, but the rehearsal cannot claim to validate that limit.

**Recommendation:** Document this as a known rehearsal limitation in the README's [L] section, or use Docker's `--storage-opt size=...` if the driver supports it.

---

### IR07 — The snapshot job runs as root because the etcd client key is root-owned
| | |
|---|---|
| **Severity** | Low |
| **Location** | `roles/etcd_snapshot/templates/cronjob.yaml.j2:56-61` |
| **AC / rule** | R17 / L8 |

The pod's `securityContext` sets `runAsUser: 0` because kubeadm creates `healthcheck-client.key` as `root:root` 0600. Running as root, even with dropped capabilities and read-only rootfs, is more privilege than ideal for a scheduled job.

**Recommendation:** Document the constraint. A future hardening could have the role create a dedicated group, make the key group-readable, and run the pod as a non-root user; that change would need its own design challenge because it touches kubeadm's file ownership expectations.

---

### IR08 — `[L]` items are not recorded in `drills/`
| | |
|---|---|
| **Severity** | Low |
| **Location** | `infra/platform/ansible/README.md`, `agents.md` |
| **AC / rule** | AC4 / agents.md |

The locked decisions require that `[L]` items be recorded in `drills/`. The README contains a well-written `[L]` section, but no `drills/` file exists in the repository. This creates a discoverability gap: a future operator looking for the live-rehearsal runbook may look in `drills/` and find nothing.

**Recommendation:** Create `drills/T15-etcd-snapshot-restore.md` that repeats (or points to) the README's `[L]` items, per the `agents.md` convention.

---

### IR09 — `restore-etcd.yml` does not pre-check available disk space
| | |
|---|---|
| **Severity** | Low |
| **Location** | `playbooks/restore-etcd.yml:58-64`, `playbooks/restore-etcd/args.yml:4-5` |
| **AC / rule** | AC3 |

The restore needs at least twice the etcd data size on disk (old data kept at `/var/lib/etcd.pre-restore-<stamp>` plus the restored data). The playbook does not check that `/var/lib` has enough free space before starting.

**Recommendation:** Add a pre-check that compares the snapshot size to available space on `/var/lib`, with a clear failure if there is not enough room for both copies.

---

### IR10 — The restore playbook does not verify the snapshot's S3 checksum
| | |
|---|---|
| **Severity** | Low |
| **Location** | `playbooks/restore-etcd/fetch.yml` |
| **AC / rule** | AC3 |

The playbook computes a SHA-256 of the downloaded file and propagates that checksum to each node, but it never compares it to an S3-side value (ETag or a metadata tag). S3 provides transport integrity, so this is unlikely to miss real corruption, but the current chain of trust is controller-local.

**Recommendation:** Store the snapshot's SHA-256 as S3 object metadata during upload and verify it in `fetch.yml`. This also gives the snapshot job a way to prove a successful upload was not corrupted in S3.

---

## Non-findings (acknowledged as correct or acceptable)

- **CronJob design:** `hostNetwork`, no service-account token, control-plane nodeSelector/tolerations, label `app.kubernetes.io/name: etcd-snapshot`, and `priorityClassName: system-cluster-critical` satisfy L8/R17.
- **Image pinning:** both the etcd image and the AWS CLI image are pinned by digest; `imagePullPolicy: IfNotPresent`.
- **Snapshot integrity:** `etcdctl snapshot save` followed by `etcdutl snapshot status` before upload.
- **Retention:** CDK owns the S3 lifecycle rule; the job deletes nothing; `test_t15_etcd_snapshots.py` checks the rule and its config-driven value.
- **Schedule derivation:** `render.py` correctly rejects intervals that do not divide the hour and renders `*/n * * * *`; this is the part that works — only the test is wrong.
- **Restore command lines:** centralized in `args.yml` and reused by the offline rehearsal, so the tested commands are the real commands.
- **Offline rehearsal scope:** it stands in for kubelet by starting/stopping containers, uses real TLS, real S3 stand-in (moto), and verifies data loss/gain, cluster health, member list, and revision bump.
- **Address guard on the role:** `vars/main.yml` defines a reasonable bucket-name regex and `tasks/refuse.yml` verifies it.
- **Cluster stack grants:** the node role has `s3:PutObject*` on the bucket and `s3:ListBucket` on the bucket, matching the job's and restore's needs.

---

## Summary

T15 is well implemented, but four issues should be fixed before the task is signed off:

1. **IR01** is a real correctness bug in the test suite: the Molecule checks assume a 60-minute interval.
2. **IR02** closes the self-review's SR1 gap by adding a negative test for the restore member guard.
3. **IR03** and **IR04** make the restore playbook more robust for a real disaster-recovery scenario.
4. **IR05–IR10** are operational hardening and documentation items.

Once IR01–IR04 are addressed, the implementation will be in very good shape.
