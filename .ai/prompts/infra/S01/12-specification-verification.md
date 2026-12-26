<!-- MODEL: Claude Sonnet — Phase 12 (Specification Verification). Sonnet is the default working model; escalate to Opus/Fable ONLY when a phase needs architectural reasoning beyond the frozen brief. Kimi 2.7 runs the adversarial review phases (3, 8, 11). Human Approval gates (4, 9) are decisions, not model runs. -->

# infra · S01 · Phase 12 — Specification Verification

| | |
|---|---|
| **Service** | `infra` |
| **Task** | S01 — Gateway capability proof |
| **Spec section** | Spikes (before any task that installs into a cluster) |
| **Model** | Claude Sonnet |
| **Consumes** | every prior artifact under `artifacts/`, plus the `spec/infra/` package |
| **Produces** | `artifacts/12-specification-verification.md` (write it here; exactly one artifact) |

**Task statement (verbatim from `spec/infra/tasks.md`, task S1):**
> **Gateway capability proof.** On a throwaway `kind` cluster, at the versions to be pinned: NGINX Gateway Fabric routes from design §4c, per-route rate limits keyed on `CF-Connecting-IP`, body-size limits, streaming with no buffering for `/notifications/*`. Result recorded in `infra/platform/drills/`. If R26 cannot be met, L9's fallback goes to the owner before T17.

**Spec package:** `spec/infra/` → `package.md` · `requirements.md` · `design.md` · `tasks.md` · `agents.md`

- **Scoped requirement IDs:** `R26`
- **Scoped LOCKED decisions:** `L9`
- **Named tests (`package.md` §8):** none pre-mapped — derive from the acceptance criteria + `package.md` §8
- **Contracts:** see `design.md` §4c / §6
- **Standing rules:** `spec/infra/agents.md` is authoritative — never restate or violate it.

---

Consume all prior artifacts. Compare the final implementation and tests against `requirements.md`, `design.md`, and `tasks.md` for THIS task. Produce a **traceability matrix** with columns: `Requirement | Implemented? | Evidence (file:line) | Test? | Missing? | Deviation?`.

Then, as the approving principal engineer, answer: (1) Is the task fully complete? (2) Does it satisfy every acceptance criterion? (3) Does it violate any LOCKED decision? (4) Remaining risks? End with a single verdict line: **PASS** or **FAIL**, with a one-line reason.
---

## Guardrails (apply to every phase)
- Work ONLY on **S01**. Ignore every other task in the package.
- No unrelated refactoring. No speculative improvements. No scope beyond this task.
- Obey every LOCKED decision and `agents.md`. If one looks wrong, STOP and log it under Open Questions — never deviate silently.
- Never modify the specification files under `spec/`.
- Reference documents; do not paste whole specs into the artifact.
- Produce exactly one artifact: `artifacts/12-specification-verification.md`. Do this phase's work, write the one artifact, then STOP and wait.
