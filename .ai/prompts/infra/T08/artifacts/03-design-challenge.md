# infra · T08 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T08 — Data stack |
| **Target** | `.ai/prompts/infra/T08/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-28 |

Adversarial review of the T08 implementation brief before it is frozen. No code is written and no live resource is touched.

---

## Findings

### T8-D01 — OQ-T08-2 (cosign storage) is load-bearing and must be measured first (High)

- **Evidence**: OQ-T08-2 asks how cosign v3 stores signatures and attestations in ECR; the repository understanding notes this affects both the lifecycle rule and tag mutability.
- **Issue**: If cosign stores signatures as image tags, a "keep N images" lifecycle rule could delete them and break verification. If it uses OCI referrers, the lifecycle rule must be written differently. Implementing ECR repositories without this measurement risks a broken image-pipeline on the first real publish.
- **Recommended brief amendment**: Make OQ-T08-2 a phase-5 gate. Run `tools/images_dry_run.sh` (or a local registry exercise with cosign v3.1.7), list the tags and/or referrers created, and only then specify the lifecycle rule and tag mutability. State that ECR lifecycle implementation is blocked until the measurement is recorded.
- **Confidence**: High.

### T8-D02 — OQ-T08-4 (existing GitHub OIDC provider) can block the first deploy (High)

- **Evidence**: OQ-T08-4 asks whether a GitHub OIDC provider already exists; the repository understanding notes an account allows only one provider per URL.
- **Issue**: If `token.actions.githubusercontent.com` is already registered in the account, `AWS::IAM::OIDCProvider` creation will fail. The brief does not say whether to import the existing provider, skip creation, or remove it.
- **Recommended brief amendment**: Add a pre-deploy step: run `aws iam list-open-id-connect-providers` and, if the GitHub URL is present, import the provider ARN into the stack (e.g., `iam.OpenIdConnectProvider.from_open_id_connect_provider_arn`) instead of creating it. Add a note that this check is read-only and must happen before task 11.
- **Confidence**: High.

### T8-D03 — The R12/R16 bucket-policy shape is not specified (Medium)

- **Evidence**: OQ-T08-3 asks for the exact R12/R16 statements; AC2 and AC3 require Object Lock, one writer per bucket, no bypass/delete grants, and TLS-only.
- **Issue**: Without a specified shape, the implementation may miss a deny (e.g., `s3:DeleteObjectVersion`) or grant too much to the account root. The brief's required tests mention fixtures, but the policy design they test against is absent.
- **Recommended brief amendment**: Add a "Bucket policy shape" subsection:
  - `Administration`: account root may list, get, put policy, but not delete the bucket or bypass retention.
  - `WriterOnly`: the one workload role (payment for receipts, crypto for observations) may `s3:PutObject`, conditioned on `aws:PrincipalArn`.
  - `DenyLockBypass`: explicit deny of `s3:BypassGovernanceRetention`, `s3:PutBucketObjectLockConfiguration`, `s3:DeleteObject`, `s3:DeleteObjectVersion` to `*`.
  - `TlsOnly`: deny non-HTTPS.
  Provide the fixture breaches (second writer, delete action, bypass) the tests must kill.
- **Confidence**: High.

### T8-D04 — The workload list source is not decided (Medium)

- **Evidence**: The brief says "The workload list must not be typed twice: either config, or read from `images_targets.py`"; the repository understanding lists `tools/images_targets.py` as the source of workloads.
- **Issue**: Duplicating the list in config invites drift. Importing `images_targets.py` directly from `stacks/data.py` couples the CDK app to the tools directory and may complicate `sys.path`.
- **Recommended brief amendment**: Have `render.py` read `tools/images_targets.py` and include `ecr.workloads` in the CDK context (render.py already derives values). Add the path to `app.REQUIRED` so the context-coverage test enforces it. The CDK app then reads the list from context, with no duplication.
- **Confidence**: Medium.

### T8-D05 — SES identity handling for missing Q6 is ambiguous (Medium)

- **Evidence**: OQ-T08-1 blocks AC6 until `owner.email_domain` is given; the repository understanding says design §4b says "stop and ask".
- **Issue**: The brief says the SES identity is "subject to OQ-T08-1" but does not say whether the stack synthesizes without it, stubs it, or waits. A null domain will fail synth if the stack tries to build the identity.
- **Recommended brief amendment**: State explicitly that T08 will synthesize without the SES identity when `owner.email_domain` is null, and that adding the identity is a follow-up task once Q6 is given. Add a test asserting SES resources are absent when the domain is null.
- **Confidence**: Medium.

### T8-D06 — The image-push IAM role is not classified for the replacement guard (Medium)

- **Evidence**: The data stack will create an `AWS::IAM::Role` (and probably an inline `AWS::IAM::Policy`) for the GitHub image push. `replacement_guard.py` currently classifies `AWS::IAM::Role` as `UNGUARDED` (from T06). The brief says modify `replacement_guard.py` if new types appear.
- **Issue**: Replacing the push role would break `images.yml` and CI image pushes. It should be guarded. Its policy can remain unguarded or guarded depending on whether policy replacement is allowed.
- **Recommended brief amendment**: Move `AWS::IAM::Role` to `GUARDED` with a reason referencing L19/T4. Keep `AWS::IAM::Policy` in `UNGUARDED` or add it to `GUARDED` if policy replacement is also unacceptable. Add classification tests.
- **Confidence**: Medium.

### T8-D07 — The OIDC-discovery bucket public-read policy is underspecified (Medium)

- **Evidence**: AC1 says the OIDC-discovery bucket allows public read of its two objects only; L8 says public read of the discovery document and JWKS.
- **Issue**: S3 Block Public Access, when enabled, prevents any public bucket policy from taking effect. The brief does not say how to allow public read for just this bucket, nor the exact object keys.
- **Recommended brief amendment**: Specify that this bucket has block public access disabled (all four flags false) and a bucket policy allowing `s3:GetObject` only on `.well-known/openid-configuration` and `keys.json` to principal `*`. All other buckets keep full block public access.
- **Confidence**: Medium.

### T8-D08 — Output vs export for task 11 variables is not decided (Low)

- **Evidence**: The brief says the push role ARN and registry are "CloudFormation outputs, for task 11 to set as repository variables"; AC7 says "the exports for the cluster stack recorded."
- **Issue**: Plain outputs and cross-stack exports are different. If these values are exported, they appear in `exports.<env>.json` and can be imported by other stacks. If they are plain outputs, task 11 must read them with the AWS CLI.
- **Recommended brief amendment**: Decide and document: use plain `CfnOutput` (no `export_name`) for the push role ARN and registry, because task 11 reads them at deploy time, not at synth time. Reserve exports for values the cluster/ops stacks import.
- **Confidence**: Low.

### T8-D09 — The ECR lifecycle rule is blocked on OQ-T08-2 (Low)

- **Evidence**: AC4 requires a lifecycle rule; OQ-T08-2 is unresolved.
- **Issue**: The brief cannot yet say whether the rule counts image tags, referrers, or untagged manifests.
- **Recommended brief amendment**: State that the lifecycle rule will be implemented after OQ-T08-2 is measured. Until then, add a placeholder test that asserts a lifecycle rule exists once the measurement is in.
- **Confidence**: Low.

### T8-D10 — The GitHub repository/branch config keys are not in the schema yet (Low)

- **Evidence**: The brief lists the GitHub repository and branch the push role trusts as inputs, but the schema has no `github` section.
- **Issue**: Without schema validation, a malformed repository string or missing branch could reach the push role trust policy.
- **Recommended brief amendment**: Add `github.repository` (pattern `owner/repo`) and `github.branch` (string) to `config/schema.json` and the CDK render target. Use them to build the `sub` claim in the trust policy.
- **Confidence**: Low.

### T8-D11 — Object Lock mode and retention are not constrained enough (Low)

- **Evidence**: AC2 requires compliance mode and 7 years in production, governance and 1 day in rehearsal; the brief notes production retention can never be shortened once objects exist.
- **Issue**: The schema should enforce the mode/retention per environment and prevent shortening the compliance period. A typo in rehearsal could set compliance mode and a long retention, or production could set governance.
- **Recommended brief amendment**: Use JSON Schema `if/then` to enforce `prod` → `COMPLIANCE` and `rehearsal` → `GOVERNANCE`. Add a `render.py` cross-field rule that compliance days are >= the current prod value and warn if changed.
- **Confidence**: Low.

### T8-D12 — The first cross-stack reference (data → security key) requires export discipline (Info)

- **Evidence**: The data stack uses `deps["security"].keys["platform"]`. CDK will create a CloudFormation export from the security stack.
- **Issue**: `exports.<env>.json` will no longer be empty for `security`. The two-step deploy rule for removing exports applies immediately.
- **Recommended brief amendment**: Add a note that T08 is the first task to create real cross-stack exports, so `exports.<env>.json` must be regenerated and reviewed, and the removal rule from `cdk/README.md` now applies to the security stack's key export.
- **Confidence**: Low.

---

## Open Questions

- D01 and D09 together block ECR lifecycle implementation until cosign storage is measured.
- D02 must be resolved before the first deploy.
- D03 and D07 determine the exact bucket policies, which are the core of R12/R16/L8.
- D04 and D10 determine how config and code share the workload and GitHub trust values.

## Sources

- `.ai/prompts/infra/T08/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T08/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T08/artifacts/02-task-implementation-brief.md`
- `infra/platform/cdk/stacks/data.py` (shell)
- `infra/platform/cdk/stacks/security.py` (T07)
- `infra/platform/cdk/stacks/naming.py`
- `infra/platform/tools/replacement_guard.py`
- `infra/platform/tools/images_targets.py`
- `infra/platform/config/{prod,rehearsal}.yaml`
- `infra/platform/config/schema.json`
- `spec/infra` R11, R12, R13, R16, L6, L8, L12, L19
