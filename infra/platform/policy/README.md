# Policy (conftest)

Rules from spec/infra design §4a for every manifest: memory limit equal to the request (L17), readiness and
liveness probes, `runAsNonRoot` (Pod Security `restricted`). Unit tests are in `kubernetes_test.rego`
(`conftest verify`). `tests/fixtures/bad-deployment.yaml` must be denied. PodDisruptionBudget and NetworkPolicy
presence span several resources, so those rules arrive with the workloads (T22).
