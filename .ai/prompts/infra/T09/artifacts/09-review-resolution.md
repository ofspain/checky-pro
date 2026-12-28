# infra · T09 · Phase 9 — Review Resolution

Each finding was checked against the source. Fixes: commit 763bf309.

| ID | Sev | Verified | Decision | Reason / change |
|---|---|---|---|---|
| IR01 | Low | True that auth holds no `kms:Encrypt`; not an inconsistency | **Clarify, keep** | The R16 table restricts: it says who *alone* may call an action, not who holds it. Keeping `kms:Encrypt` makes any other role's Encrypt on mfa-kek a breach, matching T07's `DenyOtherUse` (which denies `Encrypt` to everyone but auth). auth wraps with `GenerateDataKey` (`MfaSeedEncryption.java:145`), so no grant is added. The comment above the table now says so |
| IR02 | Low | True that no `ThumbprintList` is set; the risk is not | **Reject** | As T08 IR01, on AWS's OIDC page: AWS validates with "our library of trusted root certificate authorities" and uses thumbprints "only then" when the CA is not trusted. S3's certificate is Amazon-issued. Pinning would only need rotating. `ClusterIssuerTest` asserts the absence (C20 killed) |
| IR03 | Info | True | **Accept** | `test_notification_can_send_nothing_yet` asserts the role has no policy at all (G1: a non-SES grant, killed) |
| IR04 | Info | True | **Accept** | The R16 fixtures add crypto writing receipts. G2 (receipts' writer set to crypto in the stack) is killed by the R16 check itself |
| IR05 | Info | True | **Accept ([L], documented)** | The etcd-snapshot delete is needed, because the job owns the 7-day retention (R10, T8 SR6). The SSM-transfer delete is task 11's removal trial |
| IR06 | Info | True | **Accept ([L])** | README task-11 list: inspect one role's rendered trust in IAM |
| IR07 | Info | Already covered | **No change** | `test_each_identity_has_exactly_its_permissions` owns the exact allow-side; its expected table is typed in the test, not read from the stack |
| IR08 | Info | True, documented | **No change** | The cost model has no Spot input (`git grep spot tools/` finds none), and the README cluster section already covers task 16's runbook (SR1) |

**Suites:** 121 cdk tests pass, check_literals 0.
