<!-- MODEL: Human Approval — Phase 9 (Review Resolution). Sonnet is the default working model; escalate to Opus/Fable ONLY when a phase needs architectural reasoning beyond the frozen brief. Kimi 2.7 runs the adversarial review phases (3, 8, 11). Human Approval gates (4, 9) are decisions, not model runs. -->

# infra · T22 · Phase 9 — Review Resolution

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T22 — Workloads |
| **Spec section** | Cluster platform (Flux) |
| **Model** | Human Approval |
| **Consumes** | `artifacts/07-self-review.md`, `artifacts/08-independent-review.md` |
| **Produces** | `artifacts/09-review-resolution.md` (write it here; exactly one artifact) |

**Task statement (verbatim from `spec/infra/tasks.md`, task 22):**
> **Workloads.** First the L19 producer change in auth, crypto and payment, each with a test that a `spring.kafka.*` security setting reaches the outbox producer (S2 AC6b's change). Then, per service: Deployment, Service, ServiceAccount (with its role), ExternalSecrets, ConfigMap from config, migration Job ordered before the Deployment (R29), probes, resources, PDB, topology spread, NetworkPolicy from design §4c (R30–R33); frontend and landing.

**Spec package:** `spec/infra/` → `package.md` · `requirements.md` · `design.md` · `tasks.md` · `agents.md`

- **Scoped requirement IDs:** `R29`, `R30`, `R31`, `R32`, `R33`
- **Scoped LOCKED decisions:** `L19`
- **Named tests (`package.md` §8):** none pre-mapped — derive from the acceptance criteria + `package.md` §8
- **Contracts:** see `design.md` §4c / §6
- **Standing rules:** `spec/infra/agents.md` is authoritative — never restate or violate it.

---

**Human Approval gate.** Consume the self-review (Phase 7) and independent review (Phase 8). A human decides which comments are ACCEPTED. Then apply ONLY the accepted comments.

Rules: do not refactor, do not optimize, do not change public APIs, do not rename classes. Write the artifact as a **resolution log**: each comment → accepted/rejected (+ reason) → the exact change made. If nothing is accepted, say so. Do not advance without human sign-off.
---

## Guardrails (apply to every phase)
- Work ONLY on **T22**. Ignore every other task in the package.
- No unrelated refactoring. No speculative improvements. No scope beyond this task.
- Obey every LOCKED decision and `agents.md`. If one looks wrong, STOP and log it under Open Questions — never deviate silently.
- Never modify the specification files under `spec/`.
- Reference documents; do not paste whole specs into the artifact.
- Produce exactly one artifact: `artifacts/09-review-resolution.md`. This is a **Human Approval gate** — a person makes the decision. The model only assembles the material for review; it does not advance the pipeline itself.
