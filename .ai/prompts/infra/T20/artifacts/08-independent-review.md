# infra · T20 — Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T20 — Postgres on CloudNativePG |
| **Spec section** | L7, L12, R8, R9, R18, R19, L14, R35 |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

**Task statement (verbatim):**
> T20, Postgres on CloudNativePG.

---

## Method

Independent adversarial review of the T20 implementation (`gitops/infrastructure/postgres*/`, `infra/platform/config`, `infra/platform/tools/render.py`, `infra/platform/tools/inventory.py`, `infra/platform/tools/postgres-passwords.py`, the CDK/tool tests, and the `kind-base-layer.sh` extensions) against the frozen acceptance criteria and the Phase 7 self-review. No code was changed.

The implementation is very close to the S2-proven design: the Cluster manifest matches the handoff rules, the password flow is clean, the layers are wired correctly, and the kind test exercises the key behaviors. The findings below are the remaining issues before sign-off.

---

## Findings

### IR01 — The `_app` roles have no `CONNECT` and the kind test does not prove this is intentional
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/postgres/cluster.yaml:49-58`, `tools/kind-base-layer.sh:320-352` |
| **AC / rule** | AC3 / S2 handoff |

The implementation correctly does not grant `CONNECT` to the `_app` roles; task 22's migrations must grant it. The self-review notes this as expected behavior. However, the kind test connects as `auth_owner` and does not verify that `auth_app` is rejected before its migration grants. A regression that accidentally gave `_app` roles `CONNECT` would not be caught.

**Recommendation:** Add a negative kind test that attempts to connect as `auth_app` to `auth` before any migration grants and asserts it is refused with a permission-denied or `pg_hba` error.

---

### IR02 — The Postgres network policy admits any pod from the four service namespaces
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/postgres/network.yaml:11-26` |
| **AC / rule** | AC5 / R18 |

`network.yaml` allows ingress on 5432 from any pod in `auth`, `crypto`, `payment`, or `notification`. Those namespaces are default-denied, so only explicitly allowed pods run there, but the policy is still coarser than "the four services and their migration jobs."

**Recommendation:** Once task 22 stabilizes a label for service pods (e.g., `app.kubernetes.io/part-of: payment`), tighten the ingress selectors to match the label in addition to the namespace. Document the chosen label in the README.

---

### IR03 — The CNPG operator webhook admits `remote-node` and `host`
| | |
|---|---|
| **Severity** | Medium |
| **Location** | `gitops/infrastructure/postgres-operator/namespace.yaml:30-35` |
| **AC / rule** | AC1 / R18 |

The CiliumNetworkPolicy for `cnpg-system` admits `kube-apiserver`, `remote-node`, and `host` to the webhook port `9443`. The self-review (SR1) explains that Cilium cannot attribute API-server calls from other nodes, so `remote-node` is required. This is a real security trade-off: any host-network process (including the EBS CSI controller and the etcd-snapshot job) can reach the webhook port.

**Recommendation:** Document the trade-off in the README and confirm it is acceptable. If possible, restrict the `remote-node`/`host` ingress to the webhook port only (it already is) and keep the operator namespace default-denied for everything else.

---

### IR04 — The data-layer operator image digest check is missing from the kind test
| | |
|---|---|
| **Severity** | Medium |
| **Location** | `tools/kind-base-layer.sh:285-296` |
| **AC / rule** | AC1 / AC8 |

The kind test verifies that base-layer operator images have a digest, but it does not include the CNPG operator or the Barman Cloud plugin/sidecar images. A chart misconfiguration that dropped the digest would pass.

**Recommendation:** Extend the digest check to include namespaces `cnpg-system` and `postgres` (or pods matching `cloudnative-pg` / `barman-cloud`). Add a must-fail fixture that proves the check catches an unpinned image.

---

### IR05 — The kind test does not verify the isolation check is enabled
| | |
|---|---|
| **Severity** | Low |
| **Location** | `tools/kind-base-layer.sh:298-318` |
| **AC / rule** | AC2 / L7 |

The kind test checks three zones and a synchronous standby, but it does not assert that `spec.probes.liveness.isolationCheck.enabled` is `true`. The S2 spike did check this statically.

**Recommendation:** Add an assertion that the Cluster spec has `isolationCheck.enabled: true`.

---

### IR06 — The Barman Cloud plugin image pinning relies on chart parsing `tag@digest`
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/postgres-operator/barman-cloud.yaml:28-35` |
| **AC / rule** | AC1 / AC8 |

The Barman Cloud HelmRelease sets `image.tag` and `sidecarImage.tag` to values like `v0.16.0@sha256:...`. This works only if the chart template constructs the image string as `registry/repository:tag` without appending its own digest field. The kind test passed, but a chart update could silently break pinning.

**Recommendation:** Verify the chart's image template and, if it supports a separate `digest` field, use that field instead of embedding the digest in `tag`.

---

### IR07 — The CNPG operator image pinning relies on chart parsing `tag@digest`
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/postgres-operator/operator.yaml:25-27` |
| **AC / rule** | AC1 / AC8 |

Same as IR06: `image.tag` is set to `1.31.0@sha256:...`. Verify the chart constructs the image reference correctly or use a dedicated `digest` value.

---

### IR08 — `shared_buffers`, `max_connections`, and other Postgres parameters are not config-driven
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/postgres/cluster.yaml:35-41` |
| **AC / rule** | AC7 / R35 |

The Cluster only sets `archive_timeout` from config. `shared_buffers`, `max_connections`, and other tunables are left at CNPG/Postgres defaults. The S2 spike used `shared_buffers: 32MB` and `max_connections: 50` for its constrained environment; production values should come from config.

**Recommendation:** Add `data.postgres.shared_buffers_mib` and `data.postgres.max_connections` to config and render them into the Cluster's `postgresql.parameters`. This keeps memory sizing consistent with `data.postgres.memory_mib`.

---

### IR09 — The `storageClass` is hardcoded to `gp3`
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/postgres/cluster.yaml:21-23` |
| **AC / rule** | AC2 |

The Cluster uses `storageClass: gp3` directly. While `gp3` is the platform's StorageClass name and is unlikely to change, the value is typed in the manifest rather than coming from config or `platform-values`.

**Recommendation:** Move the storage class name to config (e.g., `data.postgres.storage_class`) or at least to `platform-values` so a future platform change does not require editing the manifest.

---

### IR10 — PrometheusRule resources for `CNPGOperatorUnavailable` are not present
| | |
|---|---|
| **Severity** | Medium |
| **Location** | `gitops/infrastructure/postgres/` (missing) |
| **AC / rule** | AC6 |

AC6 requires `CNPGOperatorUnavailable` (and WAL alerts) to be defined. The implementation has no `PrometheusRule` resources. The design challenge proposed T20 owns the rules and task 23 owns routing/delivery, but no rules were created.

**Recommendation:** Add `prometheus-rules.yaml` in `gitops/infrastructure/postgres/` with rules for:
- `CNPGOperatorUnavailable` — no available operator replicas for 5 minutes;
- `CNPGClusterFailover` — unexpected failover;
- `CNPGWALArchiveFailing` — `cnpg_collector_last_failed_archive_time` increasing;
- `CNPGBackupFailed` — backup phase `failed`.

Label them with `severity: critical` or `warning` so task 23 can route them.

---

### IR11 — No static test for the ObjectStore or ScheduledBackup
| | |
|---|---|
| **Severity** | Low |
| **Location** | `infra/platform/tools/tests/test_t20_postgres.py` |
| **AC / rule** | AC4 |

`test_t20_postgres.py` checks databases, roles, passwords, and `pg_hba`, but it does not assert that the `ObjectStore` uses `inheritFromIAMRole: true`, that the destination path points to the backups bucket, or that the `ScheduledBackup` schedule matches config.

**Recommendation:** Add tests that load `backups.yaml` and assert:
- `ObjectStore.spec.configuration.s3Credentials.inheritFromIAMRole` is `true`;
- `destinationPath` contains `${backups_bucket}/postgres/`;
- `ScheduledBackup.spec.schedule` equals `${data_postgres_base_backup_schedule}`;
- `retentionPolicy` equals `${data_postgres_base_backup_retention_days}d`.

---

### IR12 — The kind test only exercises an on-demand backup, not the scheduled one
| | |
|---|---|
| **Severity** | Low |
| **Location** | `tools/kind-base-layer.sh:354-374` |
| **AC / rule** | AC4 |

The kind test creates a `Backup` CR and waits for it to complete. This proves the plugin works, but it does not prove the `ScheduledBackup` cron is valid or that the operator will trigger it.

**Recommendation:** Add an assertion that the `ScheduledBackup` resource is admitted and has a `schedule` matching the rendered value. A full schedule trigger test can stay `[L]` because it takes too long for CI.

---

### IR13 — `refreshInterval: 1h` means password rotations take up to an hour
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/postgres/passwords.yaml` (all ExternalSecrets) |
| **AC / rule** | AC3 |

Every `ExternalSecret` has `refreshInterval: 1h`. The self-review (SR5) notes this. Changing a password in SSM will not reach CNPG or the services for up to an hour. CNPG may not pick up the new password automatically even after the Secret updates; pods may need rolling restart.

**Recommendation:** Document the password rotation procedure in the README: rotate in SSM, then restart the CNPG cluster (or the affected pods) and the service deployments. Consider a shorter `refreshInterval` (e.g., 5m) if the SSM API cost is acceptable.

---

### IR14 — The `postgres` namespace NetworkPolicy does not allow observability scraping
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/postgres/network.yaml` |
| **AC / rule** | AC5 / R18 |

CNPG exports metrics on port 9187. The current policy does not allow ingress from the observability namespace. Task 23 will need this.

**Recommendation:** Document that task 23 (or T20 if it lands first) must add an ingress rule from the observability namespace to port 9187.

---

### IR15 — The final kind run result is not available in the repository
| | |
|---|---|
| **Severity** | Low |
| **Location** | `artifacts/07-self-review.md` |
| **AC / rule** | AC1–AC7 |

The Phase 7 self-review says the final kind run was still running at commit time and its result would come in the next commit. This review is based on the implementation files, not the final run outcome.

**Recommendation:** Ensure the final run completed and its result (PASS/FAIL with any remaining issues) is recorded in the next self-review or test-review artifact before T20 is signed off.

---

## Non-findings (acknowledged as correct or acceptable)

- **Layering:** `data-postgres-operator` depends on `infra-secret-store` and `infra-storage`; `data-postgres` depends on `data-postgres-operator`. Satisfies L14/AC1.
- **Operator sizing and priority:** `cloudnative-pg` requests/limits 1 CPU / 512 MiB and uses the `data-operators` PriorityClass (value 1,000,000), addressing the S2 starvation finding.
- **Barman plugin:** deployed via Helm from the `cnpg` repository, with both plugin and sidecar images pinned by digest and using the same PriorityClass.
- **Cluster topology:** 3 instances, required zone anti-affinity, quorum synchronous replication `any 1` with `dataDurability: preferred`, isolation check enabled, TLS-only `pg_hba` with the S2 order.
- **Password flow:** `postgres-passwords.py` writes 8 random SecureStrings to SSM under the platform key once; ESO syncs them into the `postgres` namespace for CNPG and into each service namespace for apps/migrations.
- **Role/database wiring:** `test_t20_postgres.py` verifies 4 databases owned by `_owner` roles, 8 managed roles with matching `passwordSecret`s, 16 ExternalSecrets, and the `pg_hba` reject-first/reject-other-dbs ordering.
- **Backup/ObjectStore:** `inheritFromIAMRole: true`, destination path `s3://<backups-bucket>/postgres/`, `wal.compression: gzip`, retention from config, daily `ScheduledBackup` at 02:00 UTC.
- **Network policy:** ingress on 5432 from the four service namespaces and intra-cluster replication; egress to API server, DNS, S3, and STS.
- **kind test:** extends the T17 base-layer script to start LocalStack, patch the ObjectStore for static credentials, verify three zones, TLS-only access, cross-database rejection, WAL archiving, and an on-demand base backup.
- **Inventory/platform-outputs:** now includes `backups_bucket`, validated by `own_bucket`, and tested in tool/CDK tests.
- **Config/schema:** `data.postgres` fields, `data_charts`, and `data_images` are all schema-validated and rendered into `platform-values`.
- **Self-review SR2/SR4:** accepted as documented `[L]` risks.

---

## Summary

T20 is very close to completion. The three items that should be addressed before sign-off are:

1. **IR10:** add the PrometheusRule resources for `CNPGOperatorUnavailable` and related alerts.
2. **IR04:** extend the kind digest check to the data-layer operators.
3. **IR03:** document the `remote-node`/`host` webhook admission trade-off.

The remaining items (IR01, IR02, IR05–IR09, IR11–IR15) are smaller hardening, test-coverage, and documentation tasks. Once IR10 is resolved, AC6 is satisfied and the task is in excellent shape.
