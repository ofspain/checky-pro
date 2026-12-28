# infra · T08 · Phase 2 — Task Implementation Brief

**Task:** T8, Data stack.

**Purpose:** everything that holds data outside the cluster, retained and encrypted. It also sets up the
receipts' and observations' tamper-proof storage (R12) and the only path for images into ECR (L19).

**Scope:**
- **In:**
  - The seven buckets, with their encryption, public-access settings, policies and Object Lock.
  - The five ECR repositories and their lifecycle.
  - The GitHub OIDC provider and the image-push role.
  - The SES identity (subject to OQ-T08-1).
  - The config keys.
  - The tests.
- **Out:**
  - The workload and node roles (task 9).
  - Uploading the OIDC discovery documents (task 9 or 12).
  - The CloudTrail trail (task 10).
  - Setting the repository variables (task 11's deploy).
  - Deploying.

**Business Rules:** R11; R12; R13; R16 (bucket half); R48 (names); L19/T4 (push path); R39.

**Locked Decisions:** L6; L8; L12; Q5; Q6 (pending); OQ-T04-1 (a); v0.3.5; agents.md.

**Dependencies:**
- `SecurityStack.keys` (T07) and `naming` (T06, T07).
- `tools/images_targets.py` (the workloads and the prefix).
- `images.yml`.

**Inputs:** `config/<env>.yaml`.
- The new keys are Object Lock mode and days per environment, ECR images kept, the GitHub repository and branch
  the push role trusts, and the Q6 email domain (`owner.email_domain`, when given).
- The workload list must not be typed twice: either config, or read from `images_targets.py`.

**Outputs:** Python attributes for tasks 9 and 10 (the buckets, the repositories, the push role). The push role's
ARN and the registry are CloudFormation outputs, for task 11 to set as repository variables.

**State Changes:** none until task 11 deploys.

**Files to Create:** `cdk/tests/test_t08_data.py`.

**Files to Modify:**
- `stacks/data.py`, `stacks/naming.py`.
- The config schema, `prod.yaml` and `rehearsal.yaml`, and `render.py`.
- `app.REQUIRED`, `replacement_guard.py`, `exports.*.json`, `cdk/README.md`.

**Files NOT to Modify:**
- `spec/`, without the owner.
- `images.yml` and the T04 tools, except to share the workload list.
- `stacks/security.py`, `stacks/network.py`.
- `infra/deploy/secrets/`.

**Acceptance Criteria:** AC1–AC7 (phase 1).

**Required Tests:**
- Per bucket: name, encryption, public access, TLS-only, `Retain`.
- R12: mode and days from config; no bypass, lock-configuration or delete grant.
- R16: one writer per locked bucket, plus fixtures that must fail.
- ECR: names equal T4's list; lifecycle; `Retain`.
- OIDC: provider URL and audience; the push role's exact `sub` and `aud`; resources limited to the five
  repositories.
- Both environments; mutation rows.

**Constraints:**
- No account id, ARN or domain typed in code.
- Nothing references a later stack.
- Compliance-mode retention can never be shortened once a production object exists: the production value must
  be exactly Q5's.
- Never use the account owner's email.

**Open Questions:**
- **OQ-T08-1 (owner, blocks AC6 only):** Q6's email domain.
- **OQ-T08-2:** cosign's storage in ECR versus the lifecycle and tag mutability (to be measured).
- **OQ-T08-3:** the R12/R16 bucket-policy statements.
- **OQ-T08-4:** whether a GitHub OIDC provider already exists (read-only check before deploy).
