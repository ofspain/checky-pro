# infra · T08 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

Test fixes: commit 7fb551d9.

| Gap | Verdict | Reason / change |
|---|---|---|
| T01 `ThumbprintList` | **Accepted as "deliberately absent"** | Phase 9 decided IR01 on AWS's docs: trusted-CA validation, and IAM fetches a thumbprint if none is given. The test now asserts the absence, with the reason (F2, a pinned list, killed) |
| T02 a negative trust test | **Rejected: already exact** | `test_trusted_only_by_main_of_the_config_repository` compares the whole trust statement, condition operator included, with `assertEqual`. `StringLike`, a wildcard, `...IfExists` or another `sub` all fail it (phase 6 D11, a `repo:<repository>:*` sub, was killed) |
| T03 termination protection | **Accepted** | `StackTest.test_the_data_stack_has_termination_protection` (F1 killed) |
| T04 existing provider in both environments | **Accepted** | Loops over `harness.ENVS` (F4, prod only, killed) |
| T05 unlocked buckets not versioned | **Accepted** | Asserted in `ObjectLockTest` (F3 killed) |
| T06 couple `R12_DENIED` to `LOCK_DENIED` | **Rejected** | That coupling is what let mutation D4 survive in phase 6. The template check already proves the implementation denies at least R12's list. An extra action denied in code is harmless. A missing one fails |
| T07 rehearsal teardown | **Accepted as [L]** | `cdk/README.md` lists task 11's checks for this stack, the teardown run once included |

## Traceability

| Requirement | Implemented | Evidence | Tests |
|---|---|---|---|
| Task 8: receipts and observations with Object Lock per Q5 (R12) | Yes | `stacks/data.py` `lock()`, `data.object_lock` | ObjectLockTest, R12R16Test, SchemaTest |
| Backup, etcd-snapshot, SSM-transfer, OIDC-discovery buckets (+ CloudTrail, v0.3.5) | Yes | `data.buckets`, `naming.bucket_name` | BucketsTest |
| ECR with `RETAIN` and a lifecycle rule | Yes | D01 | EcrTest |
| SES identity for Q6 | **Deferred (owner)** | FU-T08-1 | NoSesYetTest |
| All `RETAIN` (R11), encrypted (R13) | Yes | removal policies; encryption per bucket | BucketsTest, StatefulTest |
| GitHub OIDC provider and image-push role (OQ-T04-1) | Yes | `push_role()` | PushRoleTest, OutputsTest |
| R16, the bucket half | Yes | `DenyOtherWriters` | R12R16Test |
| L8 public discovery objects only | Yes | `PublicIssuerDocuments` | BucketsTest |

## Principal-engineer answers

1. **Complete?** Yes, except the SES identity, which the owner deferred until Q6 (FU-T08-1).
2. **Every acceptance criterion?** AC1–AC5 and AC7 are met in the template. AC6 is deferred by the owner.
3. **LOCKED decisions?** None violated.
4. **Remaining risks:**
   - cosign in ECR is unexercised (SR1, at T04's first main publish).
   - `aws:PrincipalArn` for assumed roles (SR3, [L]).
   - The account's Block Public Access and an existing provider (task 11's read-only checks).
