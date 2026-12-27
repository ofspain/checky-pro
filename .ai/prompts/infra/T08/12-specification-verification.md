<!-- MODEL: Claude Sonnet — Phase 12 (Specification Verification). Sonnet is the default working model; escalate to Opus/Fable ONLY when a phase needs architectural reasoning beyond the frozen brief. Kimi 2.7 runs the adversarial review phases (3, 8, 11). Human Approval gates (4, 9) are decisions, not model runs. -->

# infra · T08 · Phase 12 — Specification Verification

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T08 — Data stack |
| **Spec section** | AWS (CDK, Python) |
| **Model** | Claude Sonnet |
| **Consumes** | every prior artifact under `artifacts/`, plus the `spec/infra/` package |
| **Produces** | `artifacts/12-specification-verification.md` (write it here; exactly one artifact) |

**Task statement (verbatim from `spec/infra/tasks.md`, task 8):**
> **Data stack.** Receipt and observation buckets with Object Lock per Q5 (R12); backup, etcd-snapshot, SSM-transfer and OIDC-discovery buckets; ECR repositories with `RETAIN` and a lifecycle rule; the SES domain identity with DKIM for the Q6 domain. All `RETAIN` (R11, R13). The GitHub OIDC identity provider and the image-push role (OQ-T04-1): trusted only by `repo:ofspain/checky-pro:ref:refs/heads/main`, allowed `ecr:GetAuthorizationToken` and, on the five `themistra/*` repositories only, the layer-upload, `PutImage` and read actions; its ARN and the registry are set as the repository variables `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY` that `images.yml` reads (T4).

**Spec package:** `spec/infra/` → `package.md` · `requirements.md` · `design.md` · `tasks.md` · `agents.md`

- **Scoped requirement IDs:** `R11`, `R12`, `R13`
- **Scoped LOCKED decisions:** none cited inline — derive them in Phase 1 from `design.md` §4a
- **Named tests (`package.md` §8):** none pre-mapped — derive from the acceptance criteria + `package.md` §8
- **Contracts:** see `design.md` §4c / §6
- **Standing rules:** `spec/infra/agents.md` is authoritative — never restate or violate it.

---

Consume all prior artifacts. Compare the final implementation and tests against `requirements.md`, `design.md`, and `tasks.md` for THIS task. Produce a **traceability matrix** with columns: `Requirement | Implemented? | Evidence (file:line) | Test? | Missing? | Deviation?`.

Then, as the approving principal engineer, answer: (1) Is the task fully complete? (2) Does it satisfy every acceptance criterion? (3) Does it violate any LOCKED decision? (4) Remaining risks? End with a single verdict line: **PASS** or **FAIL**, with a one-line reason.
---

## Guardrails (apply to every phase)
- Work ONLY on **T08**. Ignore every other task in the package.
- No unrelated refactoring. No speculative improvements. No scope beyond this task.
- Obey every LOCKED decision and `agents.md`. If one looks wrong, STOP and log it under Open Questions — never deviate silently.
- Never modify the specification files under `spec/`.
- Reference documents; do not paste whole specs into the artifact.
- Produce exactly one artifact: `artifacts/12-specification-verification.md`. Do this phase's work, write the one artifact, then STOP and wait.
