# infra · T08 · Phase 9 — Review Resolution

Every finding was checked against the source or AWS's documentation. Fixes: commit a534a5f8.

| ID | Sev | Verified | Decision | Reason / change |
|---|---|---|---|---|
| IR01 | Medium | True that there is no `ThumbprintList`; the risk is not | **Reject** | AWS's OIDC page: "AWS secures communication with OIDC identity providers (IdPs) using our library of trusted root certificate authorities (CAs)"; thumbprints are used "only then" when the certificate is not from a trusted CA. CloudFormation's `AWS::IAM::OIDCProvider`: `ThumbprintList` is optional, and "IAM will retrieve and use the top intermediate certificate authority (CA) thumbprint". Pinning thumbprints would add a rotation chore and protect nothing |
| IR02 | Medium | **False** | **Reject, and pin** | IAM's condition-operator page: "If the policy condition requires that the key is *not* matched, such as `StringNotLike` or `ArnNotLike`, and the right key is not present, the condition is *true*." So `ArnNotEquals` already denies a request without `aws:PrincipalArn`; `...IfExists` adds nothing. `aws:PrincipalArn` "is included in the request context for all signed requests". T07's key denies have the same shape. `test_a_request_without_a_principal_arn_is_still_denied_writing` pins the operator (E2: `ArnNotLike`, killed) |
| IR03 | Low | True | **Accept** | Noncurrent versions move to Glacier IR after the same days (E1 killed). An overwrite of a locked key keeps the old version for the retention period, so it should be priced like the rest |
| IR04 | Low | True | **Accept** | The encryption test picks the export whose name holds `Platform` and `Arn` |
| IR05 | Info | True, and intended | **Accept (documentation)** | README: the other four buckets rely on task 9's IAM and on `RETAIN`. Only R16 names writers |
| IR06 | Info | True, and intended | **Accept (documentation)** | README: a lock-configuration change needs the bucket policy deleted first. Production's can only be lengthened |
| IR07 | Info | True, and intended | **Already documented** | `cdk/README.md`, data-stack section: "Replacing T6's generated roles now needs `Allow-Replace` too" |

**Suites:** 103 cdk tests pass. The tool suite has 122 passed and 9 skipped. check_literals is 0.
