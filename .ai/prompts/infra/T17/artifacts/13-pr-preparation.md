# infra · T17 · Phase 13 — PR Preparation

**Title:** `infra(T17): Flux base layer: cert-manager, metrics-server, pod identity, ESO and the SSM store, EBS CSI and gp3, locked-down namespaces and the IMDS deny`

**Testing:**
- `tools/kind-base-layer.sh` PASS (CI job `base-layer`);
- tools and cdk suites;
- render `--check`, `check_literals`, `check_workflow_pins`;
- kubeconform, kube-linter, conftest;
- shellcheck.

**References:** task 17; R17; R18; R19; L8; L13; L14; R35; D01–D11; IR01–IR10; TR01–TR12.

**Follow-ups:**
- **Task 14:** install Cilium and Flux at the config versions, bootstrap `clusters/<env>/`, and apply
  `platform-outputs`. Set each kubelet's `--provider-id`, and `serverTLSBootstrap`.
- **Owner:** does R18 cover kube-system and flux-system?
- **FU-T05-2:** the secrets scan fails on a T05 test placeholder.
- **Tasks 19–23:** their namespaces and allows, held to `test_t17_gitops`.
