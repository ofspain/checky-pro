# infra · T06 · Phase 13 — PR Preparation

**Commit title:** `infra(T06): network stack — public subnets without NAT, S3 endpoint by exact bucket, no internet ingress`

**Commit message:**
```
Build one VPC per environment from config (prod 10.20.0.0/16, rehearsal 10.21.0.0/16): a public /20 in each AZ
with public addresses, an internet gateway and no NAT. The node security group admits only itself, and its
description is pinned. The S3 gateway endpoint allows the platform's buckets by exact name, owned by this
account, and, read-only, the AWS-managed buckets listed in config (R48 as amended). REJECT flow logs go to
CloudWatch for 14 days, and the default security group is stripped. Its custom resource is guarded, because
CDK's handler reopens the group on Delete. R14 is checked across every stack. The cost model gains the
flow-log line (USD 240.28 a month).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `cdk/stacks/network.py`, `cdk/stacks/naming.py`, `cdk/app.py`, `cdk/generated/context.*.json`
- `cdk/tests/test_t06_network.py`, `cdk/tests/harness.py`, `cdk/tests/test_t05_app.py`
- `config/{prod,rehearsal}.yaml`, `config/schema.json`, `tools/render.py`, the generated platform values
- `tools/replacement_guard.py`
- `tools/prices.py`, `tools/cost_model.py`, the T01 drill records
- `cdk/README.md`, `spec/infra/requirements.md` (R48), `spec/infra/package.md` (v0.3.6), `spec/infra/design.md` §4d,
  `ARCHITECTURE.md`

**Testing performed:**
- cdk tests: 71 passed. Tool tests: 117 passed, 9 skipped.
- CLI synth of both environments, with cdk-nag: exit 0, no findings.
- Render, check_literals and the pins are clean. There are no workflow changes, so actionlint is not needed.
- 22 mutation rows (N1–N13, N3b, P1–P3, K1–K5), all killed, with clean controls.

**Specification references:** task 6; L5; R14; R48 (v0.3.6); R51; agents.md (security-group descriptions);
frozen D01–D09; phase-8 IR01–IR09; phase-11 T01–T10.

**Follow-ups:**
- Task 11 [L]: the endpoint refuses another account's bucket; the default group has no rules.
- The task that chooses the node OS adds its package bucket, if it has one (R48).
- FU-T05-1: removals are unguarded (the owner's call).
