# infra · T08 — Data stack

Complete 14-phase prompt workflow for **Task 8** of the `infra` spec package.
Run the phases in order. Each writes exactly one artifact of its own and reads its predecessor's, and five phases read one earlier artifact as well - the Consumes column below is authoritative.

**Task (verbatim, `spec/infra/tasks.md` task 8):**
> **Data stack.** Receipt and observation buckets with Object Lock per Q5 (R12); backup, etcd-snapshot, SSM-transfer and OIDC-discovery buckets; ECR repositories with `RETAIN` and a lifecycle rule; the SES domain identity with DKIM for the Q6 domain. All `RETAIN` (R11, R13). The GitHub OIDC identity provider and the image-push role (OQ-T04-1): trusted only by `repo:ofspain/checky-pro:ref:refs/heads/main`, allowed `ecr:GetAuthorizationToken` and, on the five `themistra/*` repositories only, the layer-upload, `PutImage` and read actions; its ARN and the registry are set as the repository variables `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY` that `images.yml` reads (T4).

**Spec section:** AWS (CDK, Python)

**Scoped IDs** — requirements: `R11`, `R12`, `R13` · locked: derive in Phase 1 · tests: derive from §8

## Phases

| # | Prompt | Phase | Responsible agent | Input | Output artifact | When to stop |
|---|---|---|---|---|---|---|
| 0 | [`00-repository-understanding.md`](00-repository-understanding.md) | Repository Understanding | Claude Sonnet | — | `artifacts/00-repository-understanding.md` | after artifact written |
| 1 | [`01-specification-extraction.md`](01-specification-extraction.md) | Specification Extraction | Claude Sonnet | `00-repository-understanding.md` | `artifacts/01-specification-extraction.md` | after artifact written |
| 2 | [`02-task-implementation-brief.md`](02-task-implementation-brief.md) | Task Implementation Brief | Claude Sonnet | `01-specification-extraction.md` | `artifacts/02-task-implementation-brief.md` | after artifact written |
| 3 | [`03-design-challenge.md`](03-design-challenge.md) | Design Challenge | Kimi 2.7 | `02-task-implementation-brief.md` | `artifacts/03-design-challenge.md` | after artifact written |
| 4 | [`04-freeze-task.md`](04-freeze-task.md) | Freeze Task Brief | Human Approval | `03-design-challenge.md` | `artifacts/04-frozen-task-brief.md` | after human sign-off |
| 5 | [`05-implementation-plan.md`](05-implementation-plan.md) | Implementation Plan | Claude Sonnet | `04-frozen-task-brief.md` | `artifacts/05-implementation-plan.md` | after artifact written |
| 6 | [`06-implementation.md`](06-implementation.md) | Implementation | Claude Sonnet | `04-frozen-task-brief.md`, `05-implementation-plan.md` | `artifacts/06-implementation-notes.md` | after artifact written |
| 7 | [`07-self-review.md`](07-self-review.md) | Self Review | Claude Sonnet | `06-implementation-notes.md` | `artifacts/07-self-review.md` | after artifact written |
| 8 | [`08-independent-review.md`](08-independent-review.md) | Independent Code Review | Kimi 2.7 | `06-implementation-notes.md`, `07-self-review.md` | `artifacts/08-independent-review.md` | after artifact written |
| 9 | [`09-review-resolution.md`](09-review-resolution.md) | Review Resolution | Human Approval | `07-self-review.md`, `08-independent-review.md` | `artifacts/09-review-resolution.md` | after human sign-off |
| 10 | [`10-test-generation.md`](10-test-generation.md) | Test Generation | Claude Sonnet | `04-frozen-task-brief.md`, `09-review-resolution.md` | `artifacts/10-test-generation.md` | after artifact written |
| 11 | [`11-test-review.md`](11-test-review.md) | Test Review | Kimi 2.7 | `09-review-resolution.md`, `10-test-generation.md` | `artifacts/11-test-review.md` | after artifact written |
| 12 | [`12-specification-verification.md`](12-specification-verification.md) | Specification Verification | Claude Sonnet | all prior artifacts | `artifacts/12-specification-verification.md` | after artifact written |
| 13 | [`13-pr-preparation.md`](13-pr-preparation.md) | PR / Commit Preparation | Claude Sonnet | `12-specification-verification.md` | `artifacts/13-pr-preparation.md` | after artifact written |

- **Purpose:** turn task 8 of `infra` into merged, spec-verified code with a full audit trail.
- **Inputs:** the `spec/infra/` package (+ `agents.md`) and, per phase, the artifacts named in its own **Consumes** header - its predecessor, plus an earlier one where the phase needs it.
- **Outputs:** the 14 artifacts under `artifacts/`, plus the implementation + tests in `infra/platform/`.
- **Expected final artifact:** `artifacts/13-pr-preparation.md` (a merge-ready commit package), gated on a Phase 12 **PASS**.
- **When to stop:** each phase stops after its single artifact; the human gates (Phases 4 and 9) stop until sign-off. Do not skip an earlier artifact.

See [`../../../WORKFLOW.md`](../../../WORKFLOW.md) for the full pipeline and [`../README.md`](../README.md) for this service's task index.
