# infra · T07 · Phase 13 — PR Preparation

**Commit title:** `infra(T07): security stack — three KMS keys, each restricted key usable by one workload role only`

**Commit message:**
```
Create the attestation (ECC P-256, sign), MFA key-encryption and platform keys per environment, retained,
with termination protection and aliases from the naming helper; the symmetric keys rotate per config. A key
policy's principals must already exist, so the restricted keys name task 9's workload roles by aws:PrincipalArn
on the account principal, and deny their use actions to everyone else. The account keeps administration
(PutKeyPolicy included) without any use action or grant. The platform key is usable only through EC2, S3 and
SSM, with grants only for AWS resources. The cost model bills the first two rotations of each rotated key.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `cdk/stacks/security.py`, `cdk/stacks/naming.py`, `cdk/app.py`, `cdk/generated/context.*.json`
- `cdk/tests/test_t07_security.py`
- `config/{prod,rehearsal}.yaml`, `config/schema.json`, `tools/render.py`
- `tools/cost_model.py`, `drills/2026-12-26-t01-cost-inputs.json`
- `tools/tests/test_t02_tools.py`, `tools/tests/test_prices_and_cost_model.py`
- `cdk/README.md`

**Testing performed:**
- cdk tests: 82 passed. Tool tests: 120 passed, 9 skipped.
- CLI synth of both environments, with cdk-nag: exit 0, no findings.
- Render, check_literals and the pins are clean. There are no workflow changes.
- 20 mutation rows (S1–S14, U1–U4, V1–V2), all killed, with clean controls.

**Specification references:** task 7; R16; R11; R51; L6; L8; L13; design §4c; frozen D01–D10; phase-8 IR01–IR10;
phase-11 T01–T06.

**Follow-ups:**
- Task 9: create the workload roles with `naming.role_name` (no path); their IAM policies must allow the actions too.
- Task 8: the OIDC-discovery bucket uses SSE-S3, not the platform key.
- Task 10: if the trail uses the platform key, edit `stacks/security.py`.
- Task 11 [L]: a real Sign, and a refusal; an assumed-role session; an EBS attach; the break-glass drill.
