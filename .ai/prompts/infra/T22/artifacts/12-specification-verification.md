# infra · T22 · Phase 12 — Specification Verification

Evidence: CI run 21 (53147012371, all 12 jobs green), its `apps` notices, the static suite and the files below.
All paths are under `infra/platform/gitops/apps/`.

| Requirement | Implemented? | Evidence (file:line) | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| Task 22: Deployment, Service, ServiceAccount, ExternalSecrets, ConfigMap per service; frontend, landing | Yes | `{auth,crypto,payment,notification}/workload.yaml`, `auth/secrets.yaml` (signing keys, clients), `payment/secrets.yaml`, `web/web.yaml`; each namespace's database and Kafka credentials come from T20's `infrastructure/postgres/passwords.yaml` and T21's `infrastructure/kafka/credentials.yaml` | `EnvTest`; kind B3 | — | crypto's layer `suspend: true` (FU-T22-1/2, owner) |
| R29 migration Job before the Deployment; a failure stops the rollout, old copies serve | Yes | `<svc>/migrate/generated/migrate.yaml`; each `apps-<svc>` depends on `apps-<svc>-migrate` | kind B1, B6; `MigrationTest` | [L] live rollout | — |
| R30 requests, limit = request, probes on health groups, PDB, zone spread | Yes | `auth/workload.yaml:52-62` (hostname DoNotSchedule, zone ScheduleAnyway), `:145-158` (probes), `:192-197` (PDB); the same in each | kube-linter, conftest; kind B3 | — | — |
| R31 two copies on different nodes (notification one) | Yes | replicas from `config/*.yaml` `apps.<svc>.replicas`; hostname spread | kind B3: 2/2 on 2 nodes | [L] three nodes | — |
| R32 one at a time; readiness, preStop, graceful shutdown | Yes | `auth/workload.yaml:29-33` (maxSurge 1, maxUnavailable 0), `:45` grace, `:158` preStop; `config` `pre_stop_seconds` 10, `termination_grace_seconds` 40 | static | [L] zero 5xx under T27's load | notification `Recreate` (phase 7 S11, R31) |
| R33 auth only with configured keys | Yes | `SPRING_PROFILES_ACTIVE=prod` (`auth/workload.yaml:70`) → `services/auth/.../application-prod.properties:30` `require-configured=true`; keys from SSM through ESO | kind B5: JWKS kid `k-t22`, the ESO key | [L] two copies' tokens accepted everywhere | set by the profile, not the env var; same property |
| R18 NetworkPolicy from design §4c | Yes | `<svc>/network.yaml`, `<svc>/migrate/network.yaml` | kind: every flow above under default-deny; B5 `default` refused | — | auth → `api.pwnedpasswords.com` (S1): the spec is amended |
| R19 restricted Pod Security | Yes | namespaces restricted (T17) | kind: the pods ran | — | — |
| R21 no secret in git | Yes | ExternalSecrets only; `tools/platform-passwords.py` | gitleaks | — | — |
| R35 values in config | Yes | `config/*.yaml` `apps:` | `check_literals` 0; render `--check` | — | — |
| D05 `auth_app` privileges | Yes | `auth/after-migrate.sql` (REVOKE on Flyway's history, K2) | kind B4 | — | — |

## Spec amendment (v0.3.10, this phase)

- design §4c, the flows: auth → `api.pwnedpasswords.com`:443 (auth-service R10's breach check).
- design §4c, the `toFQDNs` list: the same host for auth.

## The approving engineer's answers

1. **Complete?** Yes for what this task can build. crypto waits on the owner's Q9 and the token allowlist
   (FU-T22-1/2), and its layer ships suspended.
2. **Every acceptance criterion?**
   - The [S]/[K] parts are met and measured.
   - The [L] parts (R29 live, R31 on three nodes, R32 under load, R33 across copies) wait for the first live run.
3. **Any LOCKED decision violated?** No.
   - L17's memory is the §4e row, 2 × 768 per Java service.
   - The one flow §4c did not name (S1) is amended, not left implicit.
4. **Remaining risks:**
   - **crypto, notification and web never ran in kind** (memory). Their bindings are static-only until task 11.
   - **The breach check fails open.** A wrong FQDN rule would silently skip it (TR07, [L]).
   - **A migration runs while the old version serves** (phase 7 S10, the services' expand-then-contract rule).
   - **Every apps layer waits for the image digests.** The hostnames are now in config (Q6).

**PASS**: every buildable criterion is implemented and measured in kind or statically; the rest is [L] or owner-gated, and recorded.
