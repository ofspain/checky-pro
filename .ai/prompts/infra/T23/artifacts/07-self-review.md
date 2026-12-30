# infra · T23 · Phase 7 — Self-review

I read every rule against what its metric means and every policy against what its pod calls. Each finding was checked against the source before it was fixed.

| # | Finding | Evidence | Fix |
|---|---|---|---|
| SR01 | **PostgresPrimaryUnavailable could not fire in the case it exists for.** `count(cnpg_pg_replication_in_recovery == 0) < 1` is empty, not true, when every instance is in recovery: `count()` of nothing is no series. Its `or absent(cnpg_pg_replication_in_recovery)` covered only the case where every series is gone. | PromQL semantics: comparison filters drop series, and aggregating nothing yields nothing | `absent(cnpg_pg_replication_in_recovery == 0)`, which covers both cases |
| SR02 | ~~kube-state-metrics had no egress to the API server~~ **Withdrawn: false.** I read a truncated view of the policy. It already allows `kube-apiserver` on 6443 and 443. My "fix" added a second `egress` key. PyYAML, kube-linter and conftest accept duplicate keys silently; only kubeconform refused it (`key "egress" already set in map`), after the commit (feb22ced). | `observability/network.yaml`, read in full | reverted |
| SR03 | **WatcherLag would page on any quiet address (FU-T23-1).** `crypto.watcher.lag.seconds` is set from `lastObservationAt`. That is updated in `handleObservationLocked`, once per transaction callback from `subscribeAddress` (`Watcher.java:164, 242`). So it measures time since the address's last transaction, not lag behind the chain head. | crypto source | Not fixed here: it is backend code, and nothing runs it (crypto is suspended, FU-T22-1/2). Recorded in the rule, the runbook and the README as a precondition for running crypto. |
| SR04 | The routing layer as first built (`suspend` per D09, then a layer that is always present) would sit failing in prod until Q7 | Flux fails a Kustomization whose `substituteFrom` ConfigMap is missing | render writes the layer itself (phase 5, B2); `--check` refuses an orphan |
| SR05 | The rules ConfigMap key `platform.yml` was not the file vmalert reads | helm template: `--rule=/config/alert-rules.yaml` | the key is `alert-rules.yaml` (B4) |
| SR06 | `OutboxBacklogAge`'s summary uses `$labels.datname`. Whether CNPG adds `datname` to a `target_databases` query is from memory, not measured. | — | kind check: the auth outbox series carries `datname=auth` |

**Checked and kept:**
- **APIServerDown's** `absent()` branch covers zero healthy servers, and its `count < count` covers fewer than the node count.
- **Micrometer names:** `crypto.provider.disagreements` becomes `crypto_provider_disagreements_total`, with tag `chain` (`ProviderHealthTracker.java:109`); `crypto.watcher.lag.seconds` keeps its name (no base unit).
- **The open-holds query** is `HoldDecisionRepository.OPEN_HOLDS` without its projection.
- **The three outbox tables** have `created_at` and `published_at`. Notification has no outbox.
- **CNPG's exporter** runs as the local superuser, so the custom queries can read each service's schema.
- **Escaping:** Flux leaves `{{ $labels.x }}` alone (measured), and Vector's `tpl` escape was validated in the build.

**Lint and suites after the fixes** (rerun after SR02's revert: kubeconform 224 resources, 0 invalid, 0 errors):
- the T23 and T17 tests: 12 passed;
- vmalert `-dryRun`: no error;
- shellcheck: clean.
