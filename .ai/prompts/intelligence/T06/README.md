# intelligence · T06 — Evidence upload endpoint

Complete 14-phase prompt workflow for **Task 6** of the `intelligence-service` spec package.
Run the phases in order. Each writes exactly one artifact of its own and reads its predecessor's, and five phases read one earlier artifact as well - the Consumes column below is authoritative.

**Task (verbatim, `spec/intelligence-service/tasks.md` task 6):**
> **Evidence upload endpoint.** Accept file + transaction hash + chain; validate size/content-type (R3) before any S3 call; compute SHA-256 digest; persist `EvidenceItem`, upload to S3, ack (R1). Named tests: `shouldStoreEvidenceFileInS3AndPersistEvidenceItemBeforeAck`, `shouldRejectOversizedOrDisallowedContentTypeWithoutStoring`.

**Spec section:** Phase 1 — Evidence upload & storage (R1-R5) — no crypto-service dependency

**Scoped IDs** — requirements: `R1`, `R3` · locked: derive in Phase 1 · tests: `shouldStoreEvidenceFileInS3AndPersistEvidenceItemBeforeAck`, `shouldRejectOversizedOrDisallowedContentTypeWithoutStoring`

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

- **Purpose:** turn task 6 of `intelligence-service` into merged, spec-verified code with a full audit trail.
- **Inputs:** the `spec/intelligence-service/` package (+ `agents.md`) and, per phase, the artifacts named in its own **Consumes** header - its predecessor, plus an earlier one where the phase needs it.
- **Outputs:** the 14 artifacts under `artifacts/`, plus the implementation + tests in `services/intelligence/`.
- **Expected final artifact:** `artifacts/13-pr-preparation.md` (a merge-ready commit package), gated on a Phase 12 **PASS**.
- **When to stop:** each phase stops after its single artifact; the human gates (Phases 4 and 9) stop until sign-off. Do not skip an earlier artifact.

See [`../../../WORKFLOW.md`](../../../WORKFLOW.md) for the full pipeline and [`../README.md`](../README.md) for this service's task index.
