# infra · T08 · Phase 10 — Test Manifest

Suites: `cdk/tests/test_t08_data.py`; `tools/tests/test_t02_tools.py` (the Object Lock schema); T05's
`ClassifiedTest`, `StatefulTest` and `ExportsTest`, inherited.

| Test | Verifies |
|---|---|
| `BucketsTest.test_exactly_the_config_buckets_by_their_r48_names` | AC1, R48, R11: names, `Retain`/`Retain`; both environments |
| `…encrypted_with_the_platform_key_but_the_two_that_cannot_be` | R13, D07, D13: KMS with the imported platform key and bucket keys; SSE-S3 for OIDC and CloudTrail |
| `…only_the_oidc_bucket_may_have_a_public_policy_and_no_bucket_takes_acls` | D07: public-access flags per bucket; `BucketOwnerEnforced` |
| `…every_bucket_refuses_plain_http` | D03: one TLS deny on the bucket and its objects |
| `…the_oidc_bucket_shows_exactly_its_two_documents` | L8, D07: one allow, `GetObject` on the two config objects; no allow anywhere else |
| `ObjectLockTest` (2) | R12, Q5, D10, D12: mode and period pinned per environment; versioning; Glacier IR for current and noncurrent versions; no lock or lifecycle elsewhere |
| `R12R16Test` (4) | R12, R16, D03: one writer and every R12 action denied (R12's list typed in the test); payment and crypto; the operator still denies when the key is missing; fixtures (an allowed delete, a second writer, no writer deny, no bypass deny, deletes only on the bucket) are each found |
| `EcrTest` (4) | D01, D04: T4's list; immutable with the `sha256-*` exclusion; two lifecycle rules, no untagged rule; the two tag patterns never cross |
| `PushRoleTest` (3) | AC5, D02, D06, D09: provider URL and audience; role name, session length, exact trust; push actions on the five repositories only; an existing provider by its fixed ARN |
| `OutputsTest` | D08: two plain outputs |
| `NoSesYetTest` | D05: the owner's decision |
| `LaterTasksTest` | the attributes tasks 9 and 10 use |
| `SchemaTest` Object Lock (3) | D10: the mode follows the environment; days or years, not both; a rehearsal file valid as prod |
| `ClassifiedTest` (T05) | D06: bucket policies and roles guarded |
| CLI synth of both environments, with cdk-nag | AC7 |

**Each guard removed once:** D1–D21 (phase 6) and E1–E2 (phase 9), 23 rows, all killed, with clean controls.
Phase 6's D4 and D16 first survived; both led to fixes.

**Not testable before deploy (task 11, [L], and T04's first main publish):**
- cosign in ECR (whether ECR serves the referrers API, and expiry).
- `aws:PrincipalArn` for an assumed-role session.
- The account's S3 Block Public Access.
- An existing GitHub provider.
