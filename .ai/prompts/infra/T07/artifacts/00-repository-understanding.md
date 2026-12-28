# infra · T07 · Phase 0 — Repository Understanding

## 1. Architecture summary

- **The CDK app** (`infra/platform/cdk/`, T05) builds five stacks per environment, in a fixed order:
  network → security → data → cluster → ops.
  - The security stack has no dependency of its own. The data, cluster and ops stacks may use it.
  - The order is enforced before and after synth (`app.illegal_dependencies`).
- **`stacks/security.py`** is still a shell: `SecurityStack(NAME="security", TERMINATION_PROTECTION=True)`.
  Until something is in it, it carries T05's empty-stack acknowledgement (`acknowledge_if_empty`).
- **Synth-time guards** (`stacks/guards.py`):
  - **R39 tags.**
  - **`Stateful`:** `AWS::KMS::Key` is a stateful type. It is allowed only in security and data, and both
    `DeletionPolicy` and `UpdateReplacePolicy` must be `Retain` (R11, L6).
  - **cdk-nag** runs on every stack, and a finding fails synth.
- **The replacement guard** (T05 §8) already lists `AWS::KMS::Key` and `AWS::KMS::Alias` in `GUARDED`.
- **The config** (`config/<env>.yaml` → `cdk/generated/context.<env>.json`) has no `security:`/`kms` section yet.
- **The cost model** already counts three keys, 100,000 symmetric requests and 10,000 `kms:Sign` a month
  (design §4d).

## 2. Existing code this task touches

| Exists | New |
|---|---|
| `stacks/security.py` (shell) | the three keys, their aliases and key policies |
| `stacks/naming.py` (T06: bucket names) | the workload-role names the key policies refer to, if that is the approach |
| `config/schema.json`, `render.py` cdk target, `app.REQUIRED` | the config keys (aliases, rotation, pending window) |
| `cdk/tests/harness.py` | `tests/test_t07_security.py` |
| `exports.<env>.json` (empty) | none yet: task 8 and task 9 add the references |

**Callers, measured in the services:**
- **crypto** (`services/crypto/.../attest/KmsSigner.java`) calls `kms:Sign` with `ECDSA_SHA_256` and
  `kms:GetPublicKey`. Its key id comes from `themistra.crypto.kms.key-id`.
- **auth** (`services/auth/.../mfa/MfaSeedEncryption.java`) calls `kms:GenerateDataKey` (`AES_256`) and
  `kms:Decrypt`. It passes **no encryption context**. Its key ARN comes from `MFA_SEED_KEK_ARN`.

## 3. Established patterns

- Values come from config, and `check_literals` refuses a duplicated literal.
- A stateful resource is `RETAIN` and passes the `Stateful` aspect.
- Every new resource type is classified for the replacement guard in the same commit.
- Names that cross stacks come from `stacks/naming.py` (T06 D02), not from references back up the stack order.
- Tests use the cached `harness.template(env, stack)`, cover both environments, and use fixtures to prove each
  negative check can fail.

## 4. Testing conventions

- `pytest` over the synthesized templates (package.md §8: "`kms:Sign` granted to a second role" must fail a
  test).
- Python mutation rows, run in a scratch copy with `python3 -B` and clean controls.
- The live half of R16 is `[L]`, at task 11.

## 5. Known gaps / unknowns

- **The roles that R16 names don't exist yet.** The workload roles are task 9's, in the cluster stack, which
  comes *after* security. A key policy cannot reference them by CloudFormation reference. How the policy names
  them is a design question for phase 3.
- **Whether KMS accepts a key policy whose principal ARN doesn't exist yet: I do not know.** It has to be
  measured from AWS's documentation.
- **Who administers the keys** (the deploy role, the account root): I do not know what the spec intends. Nothing
  in `spec/infra/` says.
- **Users of the platform key** (EBS, S3, SSM, possibly CloudTrail in task 10): their principals and conditions
  are not specified beyond design §4c's one line.
