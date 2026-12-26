<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). Sonnet is the default working model; escalate to Opus/Fable ONLY when a phase needs architectural reasoning beyond the frozen brief. Kimi 2.7 runs the adversarial review phases (3, 8, 11). Human Approval gates (4, 9) are decisions, not model runs. -->

# intelligence · T08 · Phase 11 — Test Review

| | |
|---|---|
| **Service** | `intelligence-service` |
| **Task** | T08 — Evidence read endpoints |
| **Spec section** | Phase 1 — Evidence upload & storage (R1-R5) — no crypto-service dependency |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/09-review-resolution.md`, `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` (write it here; exactly one artifact) |

**Task statement (verbatim from `spec/intelligence-service/tasks.md`, task 8):**
> **Evidence read endpoints.** Metadata-only retrieval — no response DTO carries a byte-array/ stream field (R4); ArchUnit/reflection test enforces this across every DTO in the `evidence` module, not just the one endpoint reviewed by hand. Access scoped to the uploading account only (R24). Named tests: `shouldNeverExposeRawFileBytesViaAnyApiResponse`, `shouldScopeEveryReadAndWriteToCallersOwnAccount`.

**Spec package:** `spec/intelligence-service/` → `package.md` · `requirements.md` · `design.md` · `tasks.md` · `agents.md`

- **Scoped requirement IDs:** `R4`, `R24`
- **Scoped LOCKED decisions:** none cited inline — derive them in Phase 1 from `design.md` §4a
- **Named tests (`package.md` §8):** `shouldNeverExposeRawFileBytesViaAnyApiResponse`, `shouldScopeEveryReadAndWriteToCallersOwnAccount`
- **Contracts:** `contracts/events/intelligence/correlation-updated.v1.schema.json`
- **Standing rules:** `spec/intelligence-service/agents.md` is authoritative — never restate or violate it.

---

Consume the tests (Phase 10). Do the tests actually verify the specification? Do NOT rewrite. Look for: missing cases, weak/absent assertions, false positives, flakiness, duplicate tests, and coverage gaps against the acceptance criteria and named tests in the header.

Return recommendations only — each as **Gap · Why it matters · Suggested test.**
---

## Guardrails (apply to every phase)
- Work ONLY on **T08**. Ignore every other task in the package.
- No unrelated refactoring. No speculative improvements. No scope beyond this task.
- Obey every LOCKED decision and `agents.md`. If one looks wrong, STOP and log it under Open Questions — never deviate silently.
- Never modify the specification files under `spec/`.
- Reference documents; do not paste whole specs into the artifact.
- Produce exactly one artifact: `artifacts/11-test-review.md`. Do this phase's work, write the one artifact, then STOP and wait.
