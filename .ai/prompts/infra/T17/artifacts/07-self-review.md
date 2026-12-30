# infra · T17 · Phase 7 — Self-Review

**Results:**
- kind, run three times: the last two PASS. The first stopped at the pins: macOS bash 3.2 cannot source a process
  substitution, so the pins are loaded with `eval`.
- tools 156 passed; cdk 136.
- render `--check`, `check_literals`, `check_workflow_pins`: clean.
- kubeconform, kube-linter, conftest: clean, after four webhook fixes (tag beside digest, PDB eviction policy,
  liveness probe, L17 memory).
- shellcheck: clean.

**Risks for Kimi:**
- **SR1** (D06): R18's "every namespace" is read as the namespaces this repository creates. `kube-system` and
  `flux-system` are left as made.
- **SR2:** the EBS controller on the host network is not exercised offline (kind has no IMDS); [L].
- **SR3:** the allows from the API server use Cilium's `kube-apiserver` entity. It worked in kind, where the API
  server runs on a node; on kubeadm it is the same shape.
- **SR4:** `failurePolicy: Fail` with 2 copies. If both are down, pods in application namespaces are refused until
  one is back (by design, D08).
- **SR5:** metrics-server's kubelet TLS rests on task 14's `serverTLSBootstrap`.
- **SR6:** cert-manager's ACME egress is not opened. The base layer issues nothing publicly; task 19 owns the edge.

**Pre-existing, not T17:**
- **FU-T05-2:** the secrets scan flags the placeholder git address at `example.invalid` in
  `cdk/tests/test_t05_guard.py:120,144` (since 273e7304). CI's `secrets` job fails on it. Owner: allowlist the
  reserved domain, or change the test.
