<!-- MODEL: Claude Sonnet — Phase 12 (Specification Verification). Sonnet is the default working model; escalate to Opus/Fable ONLY when a phase needs architectural reasoning beyond the frozen brief. Kimi 2.7 runs the adversarial review phases (3, 8, 11). Human Approval gates (4, 9) are decisions, not model runs. -->

# intelligence · T16 · Phase 12 — Specification Verification

| | |
|---|---|
| **Service** | `intelligence-service` |
| **Task** | T16 — Extraction pipeline |
| **Spec section** | Phase 3 — AI evidence interpretation (R11-R14) — no crypto-service dependency |
| **Model** | Claude Sonnet |
| **Consumes** | every prior artifact under `artifacts/`, plus the `spec/intelligence-service/` package |
| **Produces** | `artifacts/12-specification-verification.md` (write it here; exactly one artifact) |

**Task statement (verbatim from `spec/intelligence-service/tasks.md`, task 16):**
> **Extraction pipeline.** Triggered after an image/PDF evidence item is stored; persists `ExtractionResult` with model/vendor identifier, version, and per-field confidence (R11, R12). Named tests: `shouldSubmitImageOrPdfToVisionModelAndPersistExtractionResult`, `shouldRecordModelIdentifierVersionAndConfidencePerField`.

**Spec package:** `spec/intelligence-service/` → `package.md` · `requirements.md` · `design.md` · `tasks.md` · `agents.md`

- **Scoped requirement IDs:** `R11`, `R12`
- **Scoped LOCKED decisions:** none cited inline — derive them in Phase 1 from `design.md` §4a
- **Named tests (`package.md` §8):** `shouldSubmitImageOrPdfToVisionModelAndPersistExtractionResult`, `shouldRecordModelIdentifierVersionAndConfidencePerField`
- **Contracts:** `contracts/events/intelligence/correlation-updated.v1.schema.json`
- **Standing rules:** `spec/intelligence-service/agents.md` is authoritative — never restate or violate it.

---

Consume all prior artifacts. Compare the final implementation and tests against `requirements.md`, `design.md`, and `tasks.md` for THIS task. Produce a **traceability matrix** with columns: `Requirement | Implemented? | Evidence (file:line) | Test? | Missing? | Deviation?`.

Then, as the approving principal engineer, answer: (1) Is the task fully complete? (2) Does it satisfy every acceptance criterion? (3) Does it violate any LOCKED decision? (4) Remaining risks? End with a single verdict line: **PASS** or **FAIL**, with a one-line reason.
---

## Guardrails (apply to every phase)
- Work ONLY on **T16**. Ignore every other task in the package.
- No unrelated refactoring. No speculative improvements. No scope beyond this task.
- Obey every LOCKED decision and `agents.md`. If one looks wrong, STOP and log it under Open Questions — never deviate silently.
- Never modify the specification files under `spec/`.
- Reference documents; do not paste whole specs into the artifact.
- Produce exactly one artifact: `artifacts/12-specification-verification.md`. Do this phase's work, write the one artifact, then STOP and wait.
