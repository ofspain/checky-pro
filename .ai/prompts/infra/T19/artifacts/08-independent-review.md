# infra · T19 · Phase 8 — Independent review

Self-produced. The owner ended the Kimi gates on 2026-12-30. This is an adversarial pass over phases 5–7, with each claim checked against the source.

**IR01 — the rate-limit zones could take a third of the data plane's memory (FIXED).** Each RateLimitPolicy is a separate NGINX shared-memory zone, and each was 10 MiB.
- NGINX keeps about 16 000 IPv4 (8 000 IPv6) client states per MiB, and evicts the oldest when a zone is full.
- A flood from many addresses, the case the limits exist for, would fill all three: 30 MiB of the copy's 96 MiB limit, on top of NGINX itself.
- The zones are now 1 MiB (`tools/edge.py` `ZONE`), so the worst case is 3 MiB. That still holds 8 000–16 000 clients per limit per copy, and at 5–30 requests a minute a client's state empties within seconds.
- The zone size was not in the spec or the brief.
- The kind run that is going now uses 10 MiB. Zone size does not change routing or limiting behaviour, only the memory bound, so its results stand for both. Its memory figure is a light-load baseline, not this worst case.

**IR02 — CI never renders the NGF chart (disclosed; same gap as T23 IR01).** `psa-check` ran locally over `helm template` with the substituted values, and every pod passed. CI lints only the HelmRelease, not what the chart produces. The kind stage installs the real chart under restricted Pod Security, which covers it whenever the `edge` stage runs.

**IR03 — before Q6, edge-routes and edge-cloudflared stay not Ready (accepted; consistent with T22).** edge-routes substitutes `apps-values`, which render emits only once Q6's hostnames are given. A missing substituteFrom ConfigMap fails the Kustomization, and edge-cloudflared waits on it. This is the same as T22's apps layers. Marking the ConfigMap optional would instead apply a Gateway with empty hostnames, which is worse.

**IR04 — the data plane's spread across 3 nodes, 2 copies (checked; no change).** L2 is three nodes. With `DoNotSchedule` and a PDB of 1, draining a node that holds a copy moves it to the free node, so the spread holds. A second drain waits for the PDB.

**IR05 — phase 7 SR02's measurement (re-checked).** cloudflared exited 1 on its precheck within a second (`hard_fail=true`), so a restart during an outage cannot help. The TCP liveness probe passes while the process runs: the metrics server starts before the precheck. That last point is inferred from the log order (`Metrics server stopped` after the precheck), not probed. The kind dry-run admits the Deployment; the live probe is [L].

**Carried to phase 12:** D12, design §4c's flow gateway → crypto:8080 for the keys route.
