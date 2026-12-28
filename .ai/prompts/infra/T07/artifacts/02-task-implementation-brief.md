# infra · T07 · Phase 2 — Task Implementation Brief

**Task:** T7, Security stack.

**Purpose:** the three customer-managed keys. Two of them are usable by exactly one workload each (R16), and all
three survive any stack deletion (R11, L6).

**Scope:**
- **In:**
  - The `attestation`, `mfa-kek` and `platform` keys, with their aliases and key policies.
  - Rotation on the two symmetric keys.
  - `RETAIN` and termination protection.
  - The config keys.
  - The R16 [S] tests, plus a fixture proving they can fail.
- **Out:**
  - The workload roles and the node role (task 9).
  - Bucket encryption and the bucket halves of R16 (task 8).
  - CloudTrail (task 10).
  - The live R16 check (task 11, [L]).

**Business Rules:**
- R16: only crypto can call `Sign` on the attestation key; only auth can call `GenerateDataKey`/`Decrypt` on the
  MFA key-encryption key.
- R11: the keys are retained.
- R39: tags (inherited).
- R51: the cost is already counted.

**Locked Decisions:** L6; L8; L13; design §4c "KMS keys"; agents.md (`cdk diff`; no secrets in code).

**Dependencies:**
- T05's app, guards and harness, and T06's `naming.py`.
- The service call shapes (phase 0).

**Inputs:** `config/<env>.yaml`, a new `security:` section (aliases, rotation period, pending window).

**Outputs:** the key ARNs, as Python attributes for tasks 8 and 9. There are no exports until those tasks
reference them.

**State Changes:** none at synth. On the first deploy (task 11), three keys at USD 1 a month each, already in
§4d.

**Files to Create:** `cdk/tests/test_t07_security.py`.

**Files to Modify:**
- `stacks/security.py`, `stacks/naming.py`.
- The config schema, `prod.yaml` and `rehearsal.yaml`, and `render.py`.
- `app.REQUIRED`, the generated contexts, `cdk/README.md`.

**Files NOT to Modify:**
- `spec/`, without the owner.
- The services' KMS code.
- `stacks/network.py`.
- `infra/deploy/secrets/`.

**Acceptance Criteria:** AC1–AC7 (phase 1).

**Required Tests:**
- Per key: spec, usage, rotation and `Retain`.
- R16: a fixture with a second role on `Sign` must be found. The account principal must not delegate the R16
  actions to IAM.
- The platform key's statements are exact.
- Both environments.
- Mutation rows, one per guard.

**Constraints:**
- No account id or ARN is typed in code.
- Nothing in the security stack references a later stack.
- The key policies must never be able to lock the account out of key administration.

**Open Questions:**
- **OQ-T07-1:** naming not-yet-created roles in a key policy (measure whether KMS rejects an ARN for a role that
  doesn't exist).
- **OQ-T07-2:** key administration, and stopping the account principal from delegating use through IAM.
- **OQ-T07-3:** the platform key's users and their `kms:ViaService` conditions.

All three are for phase 3. None is a blocker on the owner yet.
