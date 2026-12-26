<!-- MODEL: Claude Sonnet — Phase 13 (PR / Commit Preparation). Sonnet is the default working model; escalate to Opus/Fable ONLY when a phase needs architectural reasoning beyond the frozen brief. Kimi 2.7 runs the adversarial review phases (3, 8, 11). Human Approval gates (4, 9) are decisions, not model runs. -->

# infra · T20 · Phase 13 — PR / Commit Preparation

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T20 — Postgres |
| **Spec section** | Cluster platform (Flux) |
| **Model** | Claude Sonnet |
| **Consumes** | `artifacts/12-specification-verification.md` |
| **Produces** | `artifacts/13-pr-preparation.md` (write it here; exactly one artifact) |

**Task statement (verbatim from `spec/infra/tasks.md`, task 20):**
> **Postgres.** CloudNativePG operator and the Barman Cloud plugin; cluster `themistra-pg` (three instances, anti-affinity by zone, TLS); the four databases and roles; WAL archive and daily backups (R8, R9). The operator is sized explicitly (S2: limits 1 CPU / 512 Mi), runs under a PriorityClass above the workloads, and `CNPGOperatorUnavailable` pages (owner 2026-12-26: failover is the operator's job; starved in S2 run 4, it never promoted). Handoff rules from `infra/platform/drills/2026-12-26-s2-data.md`.

**Spec package:** `spec/infra/` → `package.md` · `requirements.md` · `design.md` · `tasks.md` · `agents.md`

- **Scoped requirement IDs:** `R8`, `R9`
- **Scoped LOCKED decisions:** none cited inline — derive them in Phase 1 from `design.md` §4a
- **Named tests (`package.md` §8):** none pre-mapped — derive from the acceptance criteria + `package.md` §8
- **Contracts:** see `design.md` §4c / §6
- **Standing rules:** `spec/infra/agents.md` is authoritative — never restate or violate it.

---

Consume the verification (Phase 12) — proceed only if it is **PASS**. Prepare the task for merge. Produce, in the artifact: **Commit title**, **Commit message** (imperative; end with the `Co-Authored-By:` trailer naming THE MODEL YOU ARE ACTUALLY RUNNING AS - e.g. `Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>` - and never a model name you have not verified, since a hardcoded one here went stale and three tasks in a row had to decline it), **Files changed**, **Summary**, **Testing performed**, and **Specification references** (task number + the requirement and LOCKED-decision IDs from the header). No code. Branch off `main`; `main` stays deployable.
---

## Guardrails (apply to every phase)
- Work ONLY on **T20**. Ignore every other task in the package.
- No unrelated refactoring. No speculative improvements. No scope beyond this task.
- Obey every LOCKED decision and `agents.md`. If one looks wrong, STOP and log it under Open Questions — never deviate silently.
- Never modify the specification files under `spec/`.
- Reference documents; do not paste whole specs into the artifact.
- Produce exactly one artifact: `artifacts/13-pr-preparation.md`. Do this phase's work, write the one artifact, then STOP and wait.
