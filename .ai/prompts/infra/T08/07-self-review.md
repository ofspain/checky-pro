<!-- MODEL: Claude Sonnet — Phase 7 (Self Review). Sonnet is the default working model; escalate to Opus/Fable ONLY when a phase needs architectural reasoning beyond the frozen brief. Kimi 2.7 runs the adversarial review phases (3, 8, 11). Human Approval gates (4, 9) are decisions, not model runs. -->

# infra · T08 · Phase 7 — Self Review

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T08 — Data stack |
| **Spec section** | AWS (CDK, Python) |
| **Model** | Claude Sonnet |
| **Consumes** | `artifacts/06-implementation-notes.md` |
| **Produces** | `artifacts/07-self-review.md` (write it here; exactly one artifact) |

**Task statement (verbatim from `spec/infra/tasks.md`, task 8):**
> **Data stack.** Receipt and observation buckets with Object Lock per Q5 (R12); backup, etcd-snapshot, SSM-transfer and OIDC-discovery buckets; ECR repositories with `RETAIN` and a lifecycle rule; the SES domain identity with DKIM for the Q6 domain. All `RETAIN` (R11, R13). The GitHub OIDC identity provider and the image-push role (OQ-T04-1): trusted only by `repo:ofspain/checky-pro:ref:refs/heads/main`, allowed `ecr:GetAuthorizationToken` and, on the five `themistra/*` repositories only, the layer-upload, `PutImage` and read actions; its ARN and the registry are set as the repository variables `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY` that `images.yml` reads (T4).

**Spec package:** `spec/infra/` → `package.md` · `requirements.md` · `design.md` · `tasks.md` · `agents.md`

- **Scoped requirement IDs:** `R11`, `R12`, `R13`
- **Scoped LOCKED decisions:** none cited inline — derive them in Phase 1 from `design.md` §4a
- **Named tests (`package.md` §8):** none pre-mapped — derive from the acceptance criteria + `package.md` §8
- **Contracts:** see `design.md` §4c / §6
- **Standing rules:** `spec/infra/agents.md` is authoritative — never restate or violate it.

---

Consume the implementation (Phase 6). Self-review the diff against the frozen brief and `agents.md`. Do NOT rewrite. Evaluate: correctness, boundary conditions, null-safety, thread-safety, transaction boundaries, module boundaries, idempotency, money types, enumeration-safety/secret-handling, readability, complexity.

Return, per finding: **Issue · Severity · Evidence (file:line) · Recommendation.** Findings only — fixes are applied in Phase 9.
---

## Guardrails (apply to every phase)
- Work ONLY on **T08**. Ignore every other task in the package.
- No unrelated refactoring. No speculative improvements. No scope beyond this task.
- Obey every LOCKED decision and `agents.md`. If one looks wrong, STOP and log it under Open Questions — never deviate silently.
- Never modify the specification files under `spec/`.
- Reference documents; do not paste whole specs into the artifact.
- Produce exactly one artifact: `artifacts/07-self-review.md`. Do this phase's work, write the one artifact, then STOP and wait.
