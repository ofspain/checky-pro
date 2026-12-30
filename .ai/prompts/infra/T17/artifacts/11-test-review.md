# infra · T17 — Phase 11 — Test Review

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T17 — Flux base layer |
| **Spec section** | L14, R18, R19, R17, R13, R35 |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

**Task statement (verbatim):**
> T17, Flux base layer.

---

## Method

Reviewed the Phase 10 test manifest against the current T17 implementation, the CI workflow, the kind script, and the tool/CDK tests. No code was changed.

The manifest is accurate and the Phase 9 additions close the two highest-severity Phase 8 findings (IMDS policy test and operator image digest verification). The remaining gaps are about completeness of namespace coverage and a few robustness details.

---

## Phase 8 findings resolved in Phase 9/10

| Phase 8 finding | Resolution |
|---|---|
| **IR02 — no IMDS policy** | Added `gitops/infrastructure/base/imds-deny.yaml` (`CiliumClusterwideNetworkPolicy` denying `169.254.169.254/32` to all endpoints). The kind script now stands in an off-node IMDS and verifies pods in `default` and `auth` are refused, while a `hostNetwork` pod reaches it. |
| **IR05 — `admissionReviewVersions: [v1beta1]` only** | Changed to `[v1]` in `pod-identity-webhook.yaml:180`. |
| **IR07 — kind test does not validate IMDS blocking** | The kind script now includes the IMDS test (lines 186–216). |
| **IR06 — image references rely on chart parsing `tag@digest`** | The kind script now verifies every running operator container image contains `@sha256:` (lines 218–229). |
| **IR08 — fragile `metrics-server.yaml` mutation in kind** | The kind script now modifies the HelmRelease values with a Python YAML edit (lines 64–70). |

---

## Gaps

### 1. `test_t17_gitops.py` does not verify the IMDS policy exists
**Gap ·** `test_t17_gitops.py` checks namespaces, NetworkPolicies and variable substitution, but it does not assert that a `CiliumClusterwideNetworkPolicy` named `deny-instance-metadata` exists or that it denies `169.254.169.254/32`.  
**Why it matters ·** The kind test covers behavior, but a static unit test would catch a regression that dropped or weakened the policy before running a cluster.  
**Suggested test ·** Add an assertion in `test_t17_gitops.py` that scans the gitops tree for a `CiliumClusterwideNetworkPolicy` with `egressDeny` to `169.254.169.254/32` and `endpointSelector: {}`.

### 2. `test_t17_gitops.py` does not verify the pod-identity webhook configuration
**Gap ·** AC6 is covered by the kind script, but the static test suite does not assert that the webhook has `failurePolicy: Fail`, two replicas, a PDB, or the correct `namespaceSelector` exclusions.  
**Suggested test ·** Add a test that loads `identity/pod-identity-webhook.yaml` and asserts:
- `MutatingWebhookConfiguration` has `failurePolicy: Fail` and `admissionReviewVersions` includes `v1`;
- `Deployment` replicas >= 2;
- `PodDisruptionBudget` `minAvailable` >= 1;
- `namespaceSelector` excludes `kube-system`, `flux-system`, `pod-identity`, `cert-manager`.

### 3. The application namespace list is still incomplete
**Gap ·** The test manifest says AC7 is covered by `test_t17_gitops` verifying every namespace is restricted with a deny. However, the implementation still only creates `auth`, `crypto`, `payment`, `notification`, `postgres`. `frontend`, `edge`, `observability`, and `data` are not created or tested.  
**Why it matters ·** If these are application namespaces, they will be added later without the same base-layer guarantees, risking inconsistent PSA labels and default-deny policies.  
**Suggested test ·** Update the expected namespace list in `test_t17_gitops.py` once the namespaces are added to `applications.yaml`. Until then, document the deferred namespaces in the README.

### 4. No static test that `kube-system` and `flux-system` are intentionally excluded
**Gap ·** R18 says every namespace default-denies. The implementation deliberately leaves `kube-system` and `flux-system` unmanaged (SR1). There is no test or README assertion that documents this exception.  
**Suggested test ·** Either add default-deny policies for those namespaces, or add a test/README entry that explicitly lists them as excluded from R18 with the owner's approval.

### 5. The kind IMDS test does not verify refusal from an operator namespace
**Gap ·** The kind script tests refusal from `default` and `auth`. It does not test that a pod in `cert-manager`, `external-secrets`, or `pod-identity` is also blocked.  
**Why it matters ·** The IMDS policy selects all endpoints; every namespace should be covered by the negative control.  
**Suggested test ·** Add a probe pod in one operator namespace and assert it cannot reach `169.254.169.254`.

### 6. The kind IMDS test does not verify the EBS CSI controller specifically
**Gap ·** The script verifies that `hostNetwork` pods can reach the IMDS address, which stands in for the EBS CSI controller. It does not actually deploy the EBS CSI controller in kind (storage is dry-run only).  
**Why it matters ·** The EBS CSI controller's `hostNetwork` patch is the only path that must work; a regression in the patch would not be caught.  
**Suggested test ·** Optional: in the storage dry-run, assert the rendered controller Deployment has `hostNetwork: true` and `dnsPolicy: ClusterFirstWithHostNet`.

### 7. The kind script's IMDS stand-in is a single container without TLS
**Gap ·** The stand-in is a simple `agnhost netexec` HTTP server. Real IMDSv2 requires a PUT token request. The test only checks TCP reachability.  
**Why it matters ·** A policy that blocked only IMDSv1 HTTP GET might pass this test while still violating R17 for IMDSv2.  
**Suggested test ·** Make the stand-in require a `PUT http://169.254.169.254/latest/api/token` step and assert that path is also blocked for pods.

### 8. No negative control for the digest check
**Gap ·** The kind script checks that every operator image has a digest. There is no must-fail fixture that proves the check would catch an unpinned image.  
**Suggested test ·** Add a one-off test (or a fixture HelmRelease with an unpinned image) that the script rejects.

### 9. The storage dry-run is not validated for `gp3` StorageClass fields
**Gap ·** AC2 requires `Retain`, `WaitForFirstConsumer`, encryption with the platform key. The kind script only server dry-runs the storage manifest and reports "admitted." It does not assert the rendered StorageClass has those properties.  
**Suggested test ·** After `envsubst`, assert that `storage.yaml` contains `reclaimPolicy: Retain`, `volumeBindingMode: WaitForFirstConsumer`, `encrypted: "true"`, and the dummy KMS key ARN.

### 10. No test verifies the layer dependency order
**Gap ·** AC1 says layers reach Ready in order. The kind script waits for `infra-base`, `infra-identity`, `infra-secrets`, `infra-secret-store` sequentially, but it does not assert that `infra-identity` was not Ready before `infra-base`, etc.  
**Why it matters ·** A dependency misconfiguration could still result in all layers being Ready eventually; the test would not catch a race.  
**Suggested test ·** Poll the conditions and assert each layer becomes Ready only after its `dependsOn` predecessors are Ready, or use the Flux events log to verify order.

### 11. `test_t17_outputs.py` does not test a malformed account id in `PlatformKeyArn`
**Gap ·** It tests missing, wrong region, alias, and short account. It does not test a non-numeric or empty account id extraction.  
**Suggested test ·** Add a case where the ARN's account component is not 12 digits.

### 12. The README is still minimal
**Gap ·** `infra/platform/gitops/infrastructure/README.md` is one sentence. It should document the test boundaries, especially what is [L].  
**Suggested test/doc ·** Expand the README; no code test needed.

---

## Non-gaps (acknowledged as covered)

- **AC1 layers:** kind waits for `infra-base`, `infra-identity`, `infra-secrets`, `infra-secret-store`; storage is server dry-run.
- **AC2 storage:** StorageClass is encrypted, `Retain`, `WaitForFirstConsumer`; [L] real volume.
- **AC3 metrics-server:** Ready inside `infra-base` in kind with kind-only `--kubelet-insecure-tls`.
- **AC4 cert-manager:** Ready; its certificate is served by the pod-identity webhook.
- **AC5 ESO:** Ready; store admitted; controller role injected; [L] SSM read.
- **AC6 webhook:** Probe pod gets `AWS_ROLE_ARN`, token file, and `AWS_REGION`.
- **AC7 R18/R19:** PSA refuses privileged pod; auth→crypto refused then allowed by policy; `test_t17_gitops` verifies every created namespace is restricted with default-deny.
- **AC8 config:** `test_t17_gitops` checks every `${var}`; `check_literals`; `render --check`; `test_t17_render`.
- **D07 outputs:** `test_t17_outputs` covers the ConfigMap and refusals; CDK test covers the output and role names.
- **Lint:** kubeconform, kube-linter, conftest, shellcheck clean.
- **Lean mandate:** one behavioral test (kind base-layer) plus lint/suites; no mutation rows, as owner decided.

---

## Summary

T17's test suite is lean but effective after Phase 9/10. The IMDS policy, image digest check, and webhook admission version are now covered. The remaining work is mostly about making the static test suite (`test_t17_gitops.py`) assert the IMDS policy and webhook details, completing the application namespace list, documenting the `kube-system`/`flux-system` R18 exception, and adding a few robustness checks to the kind script (operator-namespace IMDS refusal, IMDSv2 token path, storage field assertions, layer ordering). These are small additions; the core coverage is strong.
