# infra · T22 · Phase 11 — Test Review

Self-produced: the owner ended the Kimi gates on 2026-12-30. An adversarial pass over phase 10 against the source,
looking for checks that pass for the wrong reason.

| ID | Gap · why it matters | Verdict |
|---|---|---|
| TR01 | **B1 compares timestamps to the second.** A Job that completed in the same second the ReplicaSet was created passes with `≤`, which would also pass if both happened together by chance | **Reject.** Flux applies `apps-<svc>` only after `apps-<svc>-migrate` is Ready, and that readiness waits for the Job. Run 21 shows 20 s and 50 s gaps. B6 measures the ordering itself: a failed Job holds the Deployment |
| TR02 | **B5's refusal from `default` could be a DNS failure**, not the policy | **Reject.** `default` has no policy, so DNS works there, and exit 124 is the client's timeout, not a resolution error. It is the pod pattern T17's checks use, with a control |
| TR03 | **B6 bumps the template with an annotation.** A real release changes the image. If Flux treated an image change differently, the check would not see it | **Reject.** Both are one change to the same Kustomization, gated by the same `dependsOn`. The hold comes from the migrate layer's readiness, not from what changed |
| TR04 | **B4 reads a table with 0 rows.** A read of an empty table proves SELECT, nothing more | **Accept as scoped.** D05 grants SELECT/INSERT/UPDATE/DELETE. The services' own suites exercise writes through the same role name. Not added: the lean rule |
| TR05 | **crypto, notification and web have no behavioural test** | **Reject for this task; recorded.** Phase 7 S9, memory. `EnvTest` covers their bindings; the first live run covers the rest ([L]) |
| TR06 | **`MigrationTest` names the callbacks explicitly** (auth, payment, crypto) | **Keep.** Deriving the list from which files exist would pass if a file were deleted (phase 9 K4) |
| TR07 | **No test checks auth's egress to `api.pwnedpasswords.com` works** | **Reject.** Cilium's `toFQDNs` was measured in T19 (cloudflared). The breach client fails open, so a wrong rule degrades R10 silently: the [L] run changes a password and checks that no `password.breach_check_failed` audit event is recorded |

No new tests. TR07's live check joins [L].
