# infra · T17 — Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T17 — Flux base layer |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim):**
> T17, Flux base layer.

---

## Scope and method

This is an adversarial review of `artifacts/02-task-implementation-brief.md` for **infra · T17 — Flux base layer**. Findings are against the brief itself; no code was changed.

The brief correctly maps the scope and ACs, but it leaves all six open questions unresolved and is missing several design details needed for Phase 5. The design challenge below proposes concrete resolutions so the frozen brief can move to implementation.

---

## Findings

### 1. The six open questions are referenced but not answered
**Issue ·** The Phase 2 brief ends with "Open Questions: OQ-T17-1 to OQ-T17-6, for phase 3." Without answers, Phase 5 cannot implement and Phase 6 cannot test.  
**Severity ·** High — incomplete brief.  
**Recommendation ·** Resolve all six in the frozen brief. Proposed resolutions are in Findings 2–7 below.

### 2. Flux bootstrap and Cilium ownership need a decision (OQ-T17-1)
**Issue ·** The brief says task 14 installs Flux and Cilium, but it does not say whether T17 owns a Cilium `HelmRelease` or any Flux bootstrap manifests.  
**Severity ·** High — determines the boundary between task 14 and T17.  
**Recommendation ·** Lock the frozen brief to:
- **Task 14** installs Cilium (the CNI must be present before non-hostNetwork pods can run) and bootstraps Flux with `flux bootstrap` using the Flux version from config. Task 14 commits the `flux-system` namespace/GitRepository to the repo.
- **T17** owns every other `Kustomization` under `gitops/clusters/<env>/` and `gitops/infrastructure/`. Cilium is **out** of T17's scope; if a Cilium `HelmRelease` is desired later, it belongs to a separate maintenance task, not T17.
- Add `versions.flux` to config so task 14 and CI pin the same Flux release.

### 3. Delivery form and image pinning need a decision (OQ-T17-2)
**Issue ·** The brief does not choose between HelmRelease charts and vendored manifests, or how images are pinned by digest.  
**Severity ·** High — determines manifest structure and config schema.  
**Recommendation ·** Lock the frozen brief to:
- **HelmRelease** for upstream components that publish charts: EBS CSI driver, metrics-server, cert-manager, External Secrets Operator. Pin the chart version in the `HelmRelease.spec.chart.spec.version` and pin every container image by digest in `spec.values`.
- **Vendored manifests** for components without a suitable chart or for very small custom resources: the pod-identity webhook (deploy its webhook/deployment/service directly), the namespaces, the default-deny `NetworkPolicy`s, the `ClusterSecretStore`, and the gp3 `StorageClass`.
- **Image pinning:** add to config `versions.ebs_csi_driver`, `versions.metrics_server`, `versions.eso`, and `versions.pod_identity_webhook`. For chart-based components, include both the chart version and the image digests (chart values accept `image.digest`). For cert-manager, extend the existing `versions.cert_manager` to include the controller/webhook/cainjector image digests (or rely on the chart's image tag matching the version and add a digest override).
- Use `postBuild.substituteFrom` with the generated `platform-values` ConfigMap so no version is typed in the manifests.

### 4. The version list is incomplete (OQ-T17-3)
**Issue ·** The brief says "the versions in config" but config currently only has `cert_manager` for T17's components.  
**Severity ·** High — AC8 requires every version/digest from config.  
**Recommendation ·** Lock the frozen brief to add these config keys (all arm64 images, by digest):
- `versions.flux` — the CLI/controllers version used by task 14 and CI.
- `versions.ebs_csi_driver` — chart version and sidecar/controller image digests.
- `versions.metrics_server` — chart version and image digest.
- `versions.cert_manager` — already a version string; add image digests for controller, webhook, cainjector.
- `versions.eso` — chart version and image digest.
- `versions.pod_identity_webhook` — image and digest.
- `versions.cilium` — if Cilium's chart version is tracked in config rather than hardcoded in task 14; otherwise leave it to task 14.

### 5. EBS CSI controller and IMDS need a decision (OQ-T17-4)
**Issue ·** R17 keeps IMDSv2 hop limit 1 so only hostNetwork pods can reach IMDS. The EBS CSI controller is allowed to reach IMDS, but a normal pod cannot.  
**Severity ·** High — a design contradiction if not resolved.  
**Recommendation ·** Lock the frozen brief to the following resolution:
- The EBS CSI driver is deployed with **EKS Pod Identity** (the same mechanism the rest of the platform uses) and is configured to read the AWS region and availability zone from Kubernetes node labels and downward API rather than from IMDS.
- The Cilium IMDS allow policy still names the EBS CSI controller namespace/labels as a defensive exception, but the controller **does not use IMDS in normal operation**.
- The design is validated in [L]: if the driver cannot function without IMDS, the fallback is to run the controller as a `hostNetwork` pod in its own namespace and label it exactly for the Cilium exception. This fallback must be recorded as a locked decision update because it changes the security posture.

### 6. Application namespace list and PSA scope need a decision (OQ-T17-5)
**Issue ·** The brief lists possible namespaces but does not lock them, and does not say whether infrastructure namespaces (e.g., `cert-manager`, `external-secrets`) are also PSA `restricted`.  
**Severity ·** Medium — affects R18/R19 compliance and later layer NetworkPolicies.  
**Recommendation ·** Lock the frozen brief to:
- **Application namespaces** (R19 `restricted` enforce, default-deny ingress/egress): `auth`, `crypto`, `payment`, `notification`, `frontend`, `data`, `edge`, `observability`.
- **Infrastructure namespaces** (not application namespaces, but still non-root and least-privilege): `cert-manager`, `external-secrets`, `ebs-csi`, `metrics-server`, `pod-identity`. They run their operators; each later task adds the NetworkPolicy allows they need. They are **not** required to be `restricted` by R19, but should run as non-root with dropped capabilities where the upstream charts permit it.
- Label every application namespace with:
  ```yaml
  pod-security.kubernetes.io/enforce: restricted
  pod-security.kubernetes.io/audit: restricted
  pod-security.kubernetes.io/warn: restricted
  ```
- Add a default-deny `NetworkPolicy` in every application namespace:
  ```yaml
  spec:
    podSelector: {}
    policyTypes: [Ingress, Egress]
  ```

### 7. kind test scope needs a decision (OQ-T17-6)
**Issue ·** The brief says "the tree builds and dry-runs in kind" and "in kind: PSA refuses a privileged pod, default deny blocks a connection, the webhook injects," but does not define the exact setup or what stays [L].  
**Severity ·** Medium — test boundaries.  
**Recommendation ·** Lock the frozen brief:
- **CI kind setup:** create a kind v1.37.0 cluster, install Cilium (needed for NetworkPolicy enforcement), install the pinned Flux CLI and run `flux install` (or use the pinned manifest set), then `kustomize build gitops/clusters/<env>/ | kubectl apply --server-side --dry-run=server`. This validates YAML, API versions, and server-side admission.
- **Behavior tests, in kind:**
  1. **PSA:** apply a privileged pod in an application namespace and assert it is rejected.
  2. **Default deny:** run two pods in an application namespace and assert `curl` between them fails (Cilium enforces the NetworkPolicy).
  3. **Pod-identity webhook:** create a service account with the pod-identity annotation, run a pod using it, and assert the webhook-injected environment variables/files are present (the credentials themselves will be dummy in kind).
- **[L] items (real AWS):** real EBS volumes via the gp3 StorageClass, real SSM Parameter Store reads via ESO, metrics-server scraped by the observability stack, cert-manager issuing real certificates, pod-identity delivering real AWS credentials.

### 8. Layer ordering and `dependsOn` are not defined
**Issue ·** AC1 requires one `Kustomization` per layer with `dependsOn` in order. The brief does not propose the layers.  
**Severity ·** High — AC1 cannot be implemented without this.  
**Recommendation ·** Lock the frozen brief to the following T17 layers under `gitops/clusters/<env>/`:
- `kustomization-flux-system.yaml` — created by task 14; not owned by T17.
- `kustomization-infra-crds.yaml` — CRDs for cert-manager, ESO, EBS CSI, metrics-server, pod-identity webhook.
  - `dependsOn: []` (or on `flux-system`).
- `kustomization-infra-operators.yaml` — deployments for cert-manager, ESO, EBS CSI, metrics-server, pod-identity webhook.
  - `dependsOn: [infra-crds]`.
- `kustomization-infra-base.yaml` — namespaces, default-deny NetworkPolicies, gp3 StorageClass, ClusterSecretStore.
  - `dependsOn: [infra-operators]`.

Later tasks add `infra-data`, `infra-edge`, `infra-observability`, `infra-apps`, each depending on `infra-base`.

### 9. The `platform-values` ConfigMap is generated but not wired into Kustomizations
**Issue ·** `tools/render.py` already writes `gitops/clusters/<env>/generated/platform-values.yaml`. The brief says values come from config, but does not say how the Kustomizations consume it.  
**Severity ·** Medium — wiring detail.  
**Recommendation ·** Lock the frozen brief: every `Kustomization` uses:
```yaml
postBuild:
  substituteFrom:
    - kind: ConfigMap
      name: platform-values
```
Manifests use `${versions_cert_manager}` etc. as placeholders. This avoids typing values twice and lets `tools/check_literals.py` enforce that no literal versions appear in `gitops/`.

### 10. The CI workflow file does not exist yet
**Issue ·** The brief lists `.github/workflows/infra.yml` as a file to modify, but no workflow exists in the repository.  
**Severity ·** Low — expected for a new project, but the brief should say "create" not "modify."  
**Recommendation ·** Change the brief to "Create `.github/workflows/infra.yml`" and document the kind job steps.

### 11. The pod-identity webhook mechanism is unspecified
**Issue ·** AC6 says "the pod-identity webhook. A pod using an annotated service account gets web-identity credentials injected." The brief does not say which webhook (EKS Pod Identity Webhook, IRSA webhook, etc.) or how it is authenticated to AWS.  
**Severity ·** High — implementation detail for AC6.  
**Recommendation ·** Lock the frozen brief to the **Amazon EKS Pod Identity Webhook** (not IRSA), because:
- The cluster stack already creates workload roles and maps them to service accounts via EKS Pod Identity (T09, L8).
- The webhook injects `AWS_CONTAINER_CREDENTIALS_FULL_URI` and `AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE` into pods whose service account has the `eks.amazonaws.com/role-arn` annotation.
- The webhook is deployed as a vendored manifest in `gitops/infrastructure/pod-identity/`.
- A `ServiceAccount` in an application namespace is annotated with the role ARN; the webhook mutates pods using that account.

### 12. The ESO `ClusterSecretStore` details are unspecified
**Issue ·** AC5 says ESO with a `ClusterSecretStore` for SSM Parameter Store under the platform's path. The brief does not say which AWS auth method ESO uses.  
**Severity ·** Medium — implementation detail.  
**Recommendation ·** Lock the frozen brief:
- ESO's `ClusterSecretStore` uses the `external-secrets` service account, which is mapped to the `external-secrets` workload role via EKS Pod Identity.
- The store's `provider.aws.service` is `ParameterStore` with `region: ${aws_region}` and `role` omitted (uses the pod's own role).
- The path prefix is `/themistra/${environment_name}/`, derived from config.

### 13. The gp3 StorageClass details are unspecified
**Issue ·** AC2 says gp3 `Retain` StorageClass encrypted with the platform key, `WaitForFirstConsumer`. The brief does not say which parameters are set.  
**Severity ·** Low — implementation detail.  
**Recommendation ·** Lock the frozen brief:
```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: gp3-retain
  annotations:
    storageclass.kubernetes.io/is-default-class: "false"
provisioner: ebs.csi.aws.com
volumeBindingMode: WaitForFirstConsumer
reclaimPolicy: Retain
parameters:
  type: gp3
  encrypted: "true"
  kmsKeyId: ${platform_key_arn}
```
The `platform_key_arn` must be added to `platform-values` by `render.py` (from CDK outputs or config).

### 14. The `gitops/infrastructure/` layout is not defined
**Issue ·** The brief says create `gitops/infrastructure/**` but does not say the subdirectories.  
**Severity ·** Low — organization.  
**Recommendation ·** Lock the frozen brief to:
```
gitops/infrastructure/
  ebs-csi/          # HelmRelease + StorageClass
  metrics-server/   # HelmRelease
  cert-manager/     # HelmRelease
  eso/              # HelmRelease + ClusterSecretStore
  pod-identity/     # webhook manifests
  namespaces/       # namespaces + NetworkPolicies
```

### 15. The `[L]` list should be explicit
**Issue ·** The brief says "[L] listed" but does not list them.  
**Severity ·** Low — documentation.  
**Recommendation ·** Inline the `[L]` items in the frozen brief:
- Real EBS volume provisioning and encryption with the platform key.
- Real SSM Parameter Store read by ESO.
- metrics-server serving metrics on real nodes.
- cert-manager issuing a real certificate.
- pod-identity webhook injecting real AWS credentials.
- Cilium IMDS policy allowing only the etcd-snapshot job and EBS CSI controller.

---

## Open Questions

All six OQs need resolution before Phase 5. Proposed resolutions:
- **OQ-T17-1:** task 14 installs Cilium and bootstraps Flux; T17 owns all other Kustomizations.
- **OQ-T17-2:** HelmRelease for upstream charts with chart version + image digests in values; vendored manifests for the rest.
- **OQ-T17-3:** add `versions.flux`, `ebs_csi_driver`, `metrics_server`, `eso`, `pod_identity_webhook`, and cert-manager image digests.
- **OQ-T17-4:** EBS CSI uses Pod Identity and node labels, not IMDS; Cilium allow is defensive; fallback to hostNetwork only if [L] proves it needed.
- **OQ-T17-5:** application namespaces are `auth`, `crypto`, `payment`, `notification`, `frontend`, `data`, `edge`, `observability`, all PSA `restricted` with default-deny NetworkPolicy.
- **OQ-T17-6:** kind does server-side dry-run and behavior tests for PSA, default deny, and pod-identity injection; real AWS behavior is [L].

Until these are locked, Phase 5 cannot proceed with confidence.
