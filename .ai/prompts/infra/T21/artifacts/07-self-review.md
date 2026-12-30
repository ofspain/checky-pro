# infra · T21 · Phase 7 — Self-Review

**Results:**
- **kind `KIND_STAGES=kafka`, run 2: PASS.**
  - Run 1 failed my no-SASL check. `kafka-broker-api-versions` gets an `ApiVersions` answer before authentication
    (KIP-43, by design), so the check now lists topics, which needs metadata.
  - In run 2 I stopped the idle load consumer by hand. It waited out a 15-minute `--timeout` for records the
    saturated producer never sent. The timeout is now 60 s; the peaks were already recorded.
- tools 171 passed; cdk 138.
- render, literals, pins: clean. kubeconform (124 resources), kube-linter, conftest (792): clean. shellcheck: clean.

**After run 2, not re-run:**
- `entity_operator_memory_mib` 256 → 384 (D10, from the peak 219), a larger limit;
- the consumer's `--timeout` 900 s → 60 s.
- The Postgres stage's script paths were touched (`if has postgres`; the layer filter), but its checks were not
  re-run since T20's run 7. The CI matrix runs both.

**Risks for Kimi:**
- **SR1:** the brokers' egress to the API server is wide (any verb the RBAC allows). It is for the rack init
  container, and Strimzi's broker ClusterRole limits it to reading nodes.
- **SR2:** the `kafka-ca` ClusterSecretStore can be named by an ExternalSecret in any namespace. The Role limits it
  to the public CA certificate, so the exposure is a public certificate.
- **SR3:** the sizing comes from a saturated laptop. The heap was not varied, and smaller brokers need a heap
  measurement first (T27).
- **SR4:** `auth.security.audit` and `chain.provider.degraded` have producers but no consumers yet. Their topics
  exist and nothing reads them.
- **SR5:** `data-kafka-operator` depends on `data-postgres-operator` only for the PriorityClass. Moving the class to
  the base layer would remove that coupling (a T20 change, not made).
