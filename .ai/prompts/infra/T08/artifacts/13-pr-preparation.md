# infra · T08 · Phase 13 — PR Preparation

**Commit title:** `infra(T08): data stack — locked receipt and observation buckets, ECR, GitHub image-push role`

**Commit message:**
```
Create the platform's seven buckets by their R48 names, retained, TLS-only and encrypted. Receipts and
observations carry Object Lock per Q5 (compliance 7 years in production, governance 1 day in rehearsal) and
deny-only policies: only payment or crypto may write, nobody may delete, bypass or change the lock. The OIDC
discovery bucket is public for its two issuer documents only. The five ECR repositories (T4's list) keep release
tags immutable and cosign's fallback tag rewritable, with lifecycle rules for both. The GitHub OIDC provider and
the image-push role trust only main of the configured repository; its ARN and the registry are outputs for the
repository variables images.yml reads. The SES identity waits for Q6's domain (owner).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `cdk/stacks/data.py`, `cdk/app.py`, `cdk/flags.py`, `cdk/cdk.json` (one flag), `cdk/generated/context.*.json`,
  `cdk/exports.*.json`
- `cdk/tests/test_t08_data.py`, `cdk/tests/test_t05_app.py`
- `config/{prod,rehearsal}.yaml`, `config/schema.json`, `tools/render.py`, the generated platform values
- `tools/replacement_guard.py`, `tools/cost_model.py`, the T01 cost inputs and record
- `tools/tests/test_t02_tools.py`
- `cdk/README.md`

**Testing performed:**
- cdk tests: 104 passed. Tool tests: 122 passed, 9 skipped.
- CLI synth of both environments, with cdk-nag: exit 0, no warnings.
- Render, check_literals and the pins are clean.
- cosign v3.1.7's storage was measured in T04's dry run (internal network, nothing published).
- 27 mutation rows (D1–D21, E1–E2, F1–F4), all killed, with clean controls. D4 and D16 first survived, and both
  led to fixes.

**Specification references:** task 8; R11; R12; R13; R16; R48; L6; L8; L19; Q5; Q6; OQ-T04-1; v0.3.5; frozen
D01–D14; phase-8 IR01–IR07; phase-11 T01–T07.

**Follow-ups:**
- **FU-T08-1 (owner):** the SES identity with DKIM once Q6's email domain is given.
- **Task 9:** the writers' and pullers' IAM policies; the roles by `naming.role_name`.
- **Task 10:** the trail's statements in the `cloudtrail` bucket's policy.
- **Task 11 [L]:**
  - Read-only checks before deploy: Block Public Access, and an existing provider.
  - Set the two repository variables.
  - A writer refusal test, and the rehearsal teardown.
- **T04's first main publish:** cosign in ECR.
