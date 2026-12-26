<!-- MODEL: Claude Sonnet — Phase 10 (Test Generation). Sonnet is the default working model; escalate to Opus/Fable ONLY when a phase needs architectural reasoning beyond the frozen brief. Kimi 2.7 runs the adversarial review phases (3, 8, 11). Human Approval gates (4, 9) are decisions, not model runs. -->

# infra · T03 · Phase 10 — Test Generation

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T03 — Service production readiness |
| **Spec section** | Foundation |
| **Model** | Claude Sonnet |
| **Consumes** | `artifacts/04-frozen-task-brief.md`, `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md` (write it here; exactly one artifact) |

**Task statement (verbatim from `spec/infra/tasks.md`, task 3):**
> **Service production readiness.** Do exactly L19: auth keys required; frontend `Dockerfile` (multi-stage, arm64, unprivileged NGINX, `/app` base path, the landing page and `/r/*` included); probe groups and graceful shutdown in each prod profile; the outbox producer in auth, crypto and payment built from Spring Boot's Kafka properties (S2 AC6b's change). Tests in each service for the profile values, and a test per service that a `spring.kafka.*` security setting reaches its outbox producer.

**Spec package:** `spec/infra/` → `package.md` · `requirements.md` · `design.md` · `tasks.md` · `agents.md`

- **Scoped requirement IDs:** none cited inline — derive them in Phase 1 from `requirements.md`
- **Scoped LOCKED decisions:** `L19`
- **Named tests (`package.md` §8):** none pre-mapped — derive from the acceptance criteria + `package.md` §8
- **Contracts:** see `design.md` §4c / §6
- **Standing rules:** `spec/infra/agents.md` is authoritative — never restate or violate it.

---

Consume the frozen brief (Phase 4) and the resolved implementation (Phase 9). Generate ONLY tests. Cover every acceptance criterion, every boundary, and every state transition; implement each named test listed in the header. Follow `agents.md` and `package.md` §8 — CDK `pytest` assertion tests and cdk-nag, `ansible-lint` and Molecule (a second run reports `changed=0`), `kubeconform`/`kube-linter`/`conftest` policy tests, the `kind` reconcile, `nginx -t`; every requirement marked [L] needs a recorded drill or live result under `infra/platform/drills/`. Each static test must fail when the property it guards is removed — prove it once by removing the property in a scratch worktree.

Do NOT change production code. Write the artifact as a **test manifest** mapping each test to the acceptance criterion / requirement ID it verifies.
---

## Guardrails (apply to every phase)
- Work ONLY on **T03**. Ignore every other task in the package.
- No unrelated refactoring. No speculative improvements. No scope beyond this task.
- Obey every LOCKED decision and `agents.md`. If one looks wrong, STOP and log it under Open Questions — never deviate silently.
- Never modify the specification files under `spec/`.
- Reference documents; do not paste whole specs into the artifact.
- Produce exactly one artifact: `artifacts/10-test-generation.md`. Do this phase's work, write the one artifact, then STOP and wait.
