# infra · T17 · Phase 0 — Repository Understanding

## What exists

- **`infra/platform/gitops/`:** READMEs only (`gitops/`, `infrastructure/`, `apps/`), plus
  `clusters/<env>/generated/platform-values.yaml`.
  - That file is the ConfigMap render writes from config for Flux's `postBuild.substituteFrom`.
  - The Flux target carries `environment.name`, `edge`, `data`, `observability.retention_days` and `versions`.
- **Pinned in config (`versions.*`):**
  - `kubernetes` 1.37.4, and `kind_node` (CI, 1.37.0);
  - `cert_manager` v1.22.0, from S2;
  - `ngf`, `cnpg`, `barman_cloud_plugin`, `strimzi`, `kafka` and the Postgres image, for later tasks.
  - **Not pinned:** Flux, the EBS CSI driver, metrics-server, External Secrets Operator, the pod-identity webhook,
    Cilium.
- **CI** (`.github/workflows/infra.yml`, job `kind`):
  - creates a kind cluster at the configured minor;
  - dry-runs the generated values on the server;
  - leaves a placeholder: "T17 adds the Flux tree here: kustomize build, then kc apply --dry-run=server -f -".
- **`policy/`:** conftest policies, and kube-linter, from T02.
- **AWS side (T09), already built:**
  - the workload roles, each trusted by one service account through the cluster's OIDC issuer;
  - the node role, which has the EBS CSI volume actions on tagged volumes.

## Patterns to follow

- Versions only in config; `tools/check_literals.py` refuses typed copies.
- A behavioural test where it matters, run for real; lint and the existing suites (owner, 2026-12-30).
- kind is the offline cluster (S1 and S2 used it).

## Known gaps / unknowns

- **Who installs Flux** and how: `flux bootstrap`, or the install manifests applied by task 14.
- **Cilium:** task 14 installs it before Flux, but it is not in this task's list. I do not know whether T17 owns its
  `HelmRelease` afterwards.
- **How charts are pinned by digest** (L14 "images by digest"): each chart's image values.
- **EBS CSI controller and IMDS:** with hop limit 1 (R17), it must be on the host network, or get credentials
  another way. Whether the chart supports host networking for the controller: I do not know.
- **kind cannot run** the EBS CSI driver or ESO's SSM store for real: there is no AWS.
