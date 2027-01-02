# infra · T14 · Phase 13 — PR preparation

**Commits:**
- 66d56312: phases 0-4;
- 3eda4d9e: the kubeadm role;
- 41eee126: `cluster.yml`, `infra-cni`, the kind stage;
- da44cebe: phases 5-9 and the Cilium `--wait` fix;
- this commit: phases 10-13.

**Summary:** task 14's kubeadm bootstrap, everything that can be built and tested offline.
- The `kubeadm` role: binaries pinned by sha256, upstream's units, the three API server files, kubeadm's config.
- `playbooks/cluster.yml`:
  - the key from SSM, generated once;
  - init and guarded joins;
  - Cilium from the `infra-cni` HelmRelease's values;
  - CSR approval;
  - T15's CronJob;
  - the OIDC documents;
  - Flux following git over HTTPS.
- The kind `control-plane` CI job proves encryption at rest, the audit policy and the Pod Security default.

**Test evidence:**
- Molecule `kubeadm`: converge, idempotence, verify.
- kind `control-plane`: PASS on the laptop and in CI run 29. The Secrets-rule probe fails, as it should.
- tools suite: 203 passed, 9 skipped.
- ansible-lint production: passed. actionlint, shellcheck and gitleaks: clean.

**[L] on rehearsal (after T11):**
- init and join through the proxy;
- Cilium's WireGuard and its adoption by Flux;
- Flux syncing from GitHub;
- STS against the uploaded documents;
- a rerun's recap with no change;
- the audit log's volume on three nodes;
- the SSM lookup when the key is absent (S5).

**Follow-ups:**
- FU-T14-1: a kubelet-serving CSR approver that checks the SANs (S2).

**Done alongside:**
- FU-T23-2 (0afdf46a): `helm template` plus a server dry-run of every HelmRelease in CI; it catches K2.
- FU-T03-1 (93d9a08c): `ci.yml` runs all four services' suites.
