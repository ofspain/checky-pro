# infra · T08 · Phase 7 — Self-Review

| ID | Finding | Severity | Disposition |
|---|---|---|---|
| SR1 | Whether ECR serves the referrers API is unmeasured. If it does, cosign stores bundles as untagged manifests with a `subject`, which ECR expires with the image (documented). If not, the `sha256-*` rule keeps them. Either way they are kept, but neither path has run against ECR | Medium | [L] at T04's first main publish (AC2/AC3) |
| SR2 | The receipts/observations policies can still be removed by an administrator (`DeleteBucketPolicy`), then deletes are possible in governance mode. In compliance mode (prod) S3 itself refuses deletes of locked versions, policy or not | Medium | as T07 SR2: visible in `cdk diff` and CloudTrail; prod relies on compliance mode, not the policy |
| SR3 | `DenyOtherWriters` uses `aws:PrincipalArn`; an assumed-role session matching is unexercised (same as T07 SR3) | Medium | [L] at task 11 |
| SR4 | The account's S3 Block Public Access, if it blocks public policies, makes the OIDC bucket's policy fail to apply at deploy | Low | task 11's read-only pre-deploy check (README) |
| SR5 | The push role may also read the five repositories (`BatchGetImage`, `GetDownloadUrlForLayer`): T4's syft scan and digest re-read need it | Low | stated in T4's task text ("and read actions") |
| SR6 | No lifecycle on backups, etcd snapshots or SSM transfer: their jobs own retention (L12, R10). A failed job leaves objects | Low | T20 and T13 alert on their jobs; cost model counts the retained sets |
