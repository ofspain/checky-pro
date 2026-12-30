# infra · T17 · Phase 5 — Implementation

Commit bdffd502.

## Deliverable

- **`gitops/clusters/<env>/kustomization.yaml`:** platform-values, plus the layers.
- **`gitops/infrastructure/layers/layers.yaml`:** five Flux `Kustomization`s (D02). Each has wait, prune, and
  `substituteFrom` platform-values and platform-outputs.
- **`base/`:**
  - the namespaces (D06): three operator namespaces, each with Cilium allows (API server, DNS, and for ESO
    `toFQDNs` ssm/sts.<region>:443); five application namespaces with deny only;
  - the Helm repositories;
  - cert-manager, with all five images by digest;
  - metrics-server.
- **`identity/`:** the pod-identity webhook (D08):
  - 2 copies with a PDB, uid 65534, port 8443;
  - a cert-manager certificate with its CA injected;
  - `failurePolicy: Fail`, excluding kube-system, flux-system, pod-identity and cert-manager;
  - regional STS and the region injected.
- **`secrets/`:** ESO. Its service account is annotated with `arn:aws:iam::${aws_account_id}:role/${roles_external_secrets}`.
- **`secret-store/`:** `ClusterSecretStore ssm` (ParameterStore, `${aws_region}`).
- **`storage/`:**
  - EBS CSI: the controller on the host network by a post-renderer, with required anti-affinity and its region;
    the node plugin with `metadataSources: kubernetes`;
  - StorageClass `gp3`: encrypted with `${platform_key_arn}`, Retain, WaitForFirstConsumer, expandable.
- **Config:** `versions.base_charts` (4), `versions.flux`, and `versions.base_images` (14, with repository, tag and
  digest), plus the schema.
- **render:** `aws.region` and `roles_<identity>` in platform-values.
- **CDK:** the security stack's `PlatformKeyArn` output.
- **`tools/inventory.py`:** writes `platform-outputs.yaml`, refused unless the key is a KMS key in this region.
  Gitignored.

## Test scaffolding

- `tools/kind-base-layer.sh` and CI job `base-layer`;
- `ci-versions.env`: the Flux CLI and agnhost images;
- tool tests `test_t17_{render,outputs,gitops}.py`, `cdk/tests/test_t17_outputs.py`, and widened T02/T12 tests;
- the CI manifest checks skip kustomize files and custom-resource kinds (kubeconform has no schemas for them; the
  base-layer job applies them to a cluster).

## Deviation from the frozen brief

None.
