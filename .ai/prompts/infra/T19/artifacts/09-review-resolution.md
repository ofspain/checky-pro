# infra · T19 · Phase 9 — Review Resolution

The phase-8 file is `08-independent-review.md` (self-produced). Frozen on the recommended defaults.

| ID | Sev | Decision | Reason / change |
|---|---|---|---|
| IR01 rate-limit zones 30 of 96 MiB | Medium | **Accept, fixed in phase 8** (baca8c56) | Zones 1 MiB. The static test pins the value |
| IR02 CI never renders the NGF chart | Low | **Accept, disclosed** | The local `psa-check` passed. The kind `edge` stage installs the real chart under restricted Pod Security. A CI chart render for every release is a cross-task change (T23 IR01 has the same gap); it is not added here |
| IR03 edge layers wait for Q6 | Low | **Reject a change** | Consistent with T22's apps layers. An optional ConfigMap would apply a Gateway with empty hostnames |
| IR04 spread on three nodes | — | **No change** | Checked |
| IR05 TCP liveness, inferred from log order | Low | **Accept; [L]** | The kind dry-run admits it. A live probe needs a tunnel |
| SR03 X-Real-IP unmeasured | Medium | **Accept** | Measured by the kind `edge` stage; result in phase 10 |

Nothing needs the owner. OQ-T19-1/2/3 stay frozen at (a).
