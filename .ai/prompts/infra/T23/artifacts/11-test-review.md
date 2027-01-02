# infra · T23 · Phase 11 — Test Review

Self-produced (owner, 2026-12-30). An adversarial pass over phase 10 against the source.

| ID | Gap · why it matters | Verdict |
|---|---|---|
| TR01 | **"28 rules, none in error" can pass on a rule that never matches.** A rule with a misspelt metric evaluates cleanly and never fires | **Accept as scoped.** TP07 checks that each metric the rules name is present, and K6 was exactly such a case (an empty `datname`), which TP07 caught. Not added: firing each rule |
| TR02 | **TP07's series are taken at one instant.** A series present once says nothing about 30-day retention | **Reject for kind.** Retention is a flag (`RetentionTest` pins it against R36's and R23's days). Keeping the data 30 days is [L] |
| TR03 | **The watchdog proves routing for one alert.** A route matching only `T23Watchdog` would pass | **Reject.** The tree has one receiver, `ops`; its one sub-route (`severity="ticket"`, a 24 h repeat) goes to the same receiver (`gitops/infrastructure/observability/releases.yaml:208-222`). Any alert reaches `ops`. T23 D09 |
| TR04 | **The audit check appends a synthetic event to the log file** (`tools/kind-base-layer.sh:1031`). It proves shipping and the store split, not what the API server writes | **Accept; handed to task 14.** The audit policy is task 14's (tasks.md: "the audit policy (R23)"), not built yet. Task 14 writes it; the live run checks that a write and a Secret read appear in the audit store |
| TR05 | **The memory figures are from a cluster with almost no data.** VictoriaMetrics' 204 MiB holds a few minutes of two services | **Accept.** That is why the limits keep room over the peaks and the §4e row uses the limits, not the peaks. T27 measures under load |
| TR06 | **No CI check renders the charts** (FU-T23-2) | **Already recorded.** Owner |

No new tests.
