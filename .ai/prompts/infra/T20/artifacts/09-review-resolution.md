# infra · T20 · Phase 9 — Review Resolution

Kimi's phase-8 file is `08-independent-review.md`.

| ID | Sev | Decision | Reason / change |
|---|---|---|---|
| IR01 `auth_app` refusal untested | Low | **Accept** | kind: `auth_app` with ESO's password is refused with `permission denied for database "auth"` until task 22 grants it |
| IR02 the namespace-wide 5432 allow | Low | **Defer to task 22** | No service pod label exists yet. README: name it once the services carry one |
| IR03 the webhooks admit remote-node | Medium | **Accept, documented** | README: why (measured on four nodes), what is open (each webhook port only), and why it is accepted |
| IR04 data-layer digests | Medium | **Accept** | The kind digest check now covers `cnpg-system` and `postgres`. The must-fail fixture is rejected as scaffolding (owner, 2026-12-30) |
| IR05 isolation check | Low | **Reject** | `cluster.yaml` sets it, and the running instances are what kind checks. A static re-assertion of the file's own value is breach-style |
| IR06, IR07 `tag@digest` | Low | **Already verified** | Phase 4 measured both templates (`repository:tag`; plugin `registry/repository:tag`). IR04's check now asserts the running images carry the digest |
| IR08 `shared_buffers` and `max_connections` | Low | **Reject** | No source gives values. Postgres's defaults (128 MB, 100) fit 768 MiB; S2's 32 MB / 50 were for a squeezed laptop. Inventing a config value is not R35 |
| IR09 `gp3` typed | Low | **Reject** | `gp3` is a name this repository defines (`storage/storage-class.yaml`), not an external value. Config for it is churn |
| IR10 PrometheusRules | Medium | **Reject, again** (frozen D08) | The rule CRD comes with task 23's VictoriaMetrics (L15). A rule here stops `data-postgres` reconciling. The expressions are in the README for task 23 |
| IR11 static ObjectStore and ScheduledBackup tests | Low | **Reject** | kind archives WAL and completes a backup through that ObjectStore. `data-postgres` Ready (`wait: true`) means the ScheduledBackup was admitted |
| IR12 the scheduled backup | Low | **Reject; [L]** | Admitted, as IR11. The trigger is [L] |
| IR13 rotation | Low | **Accept, documented** | README procedure; steps 2–4 are [L] |
| IR14 scraping 9187 | Low | **Accept, documented** | README, for task 23 |
| IR15 the final kind result | Low | **Accept** | Recorded below |

## The kind runs

- **Run 3** (the tree at 259980bb, probe as `auth_owner`): **void**.
  - Everything through `data-postgres Ready` passed.
  - Then bash died on a "syntax error" at a correct line. I had edited the script on disk mid-run (the IR01 and
    IR04 fixes), and bash reads a script as it runs. The script parses (`bash -n`), and run 2 passed that line.
- **Run 4** (with IR01 and IR04): running at this commit; its result follows in the next commit.
