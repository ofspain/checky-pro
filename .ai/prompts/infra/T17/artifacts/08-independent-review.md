# infra · T17 — Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T17 — Flux base layer |
| **Spec section** | L14, R18, R19, R17, R13, R35 |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

**Task statement (verbatim):**
> T17, Flux base layer.

---

## Method

Independent adversarial review of the T17 implementation (`gitops/infrastructure/**`, `.github/workflows/infra.yml`, `tools/kind-base-layer.sh`, `infra/platform/config`, `infra/platform/tools/render.py`, `infra/platform/tools/inventory.py`, and the CDK/tool tests) against the frozen acceptance criteria and the Phase 7 self-review. No code was changed.

The implementation is very strong: the Flux layering is clean, every image and chart version is pinned, the kind test exercises PSA, default-deny and pod-identity injection, and the render/inventory tooling is well tested. The findings below are the remaining issues before sign-off.

---

## Findings

### IR01 — `kube-system` and `flux-system` are not default-denied
| | |
|---|---|
| **Severity** | High |
| **Location** | `gitops/infrastructure/base/namespaces/` |
| **AC / rule** | AC7 / R18 |

R18 says "every namespace default-denies ingress and egress." The implementation default-denies only the application and operator namespaces it creates (`auth`, `crypto`, `payment`, `notification`, `postgres`, `cert-manager`, `pod-identity`, `external-secrets`). `kube-system` and `flux-system` are left as made. The self-review (SR1) acknowledges this interpretation, but it is a literal deviation from the business rule.

**Recommendation:** Either add default-deny `NetworkPolicy`/`CiliumNetworkPolicy` to `kube-system` and `flux-system` with the necessary allows for DNS, the API server, Git, OCI/registry and cross-Flux traffic, or get the spec owner to confirm that "every namespace" means "every namespace created by this repository" and record that interpretation in the README.

---

### IR02 — No cluster-wide IMDS policy enforces R17
| | |
|---|---|
| **Severity** | High |
| **Location** | `gitops/infrastructure/` (missing) |
| **AC / rule** | AC7 / R17 |

R17 says only the etcd-snapshot job and the EBS CSI controller may reach IMDS. The base layer has no `CiliumClusterwideNetworkPolicy` (or per-namespace policy) that denies IMDS (`169.254.169.123`) to everything else. Because the EBS CSI controller is patched to `hostNetwork` (Finding IR03), it can reach IMDS regardless of Cilium, but every other pod in `kube-system` or elsewhere can also reach IMDS unless a policy blocks it.

**Recommendation:** Add a `CiliumClusterwideNetworkPolicy` that:
- denies egress to `169.254.169.123/32` from all endpoints;
- allows it only from pods with the etcd-snapshot job's labels/namespace and, if needed, the EBS CSI controller's labels/namespace.

Validate it in kind by attempting an IMDS connection from a generic pod and asserting it is blocked.

---

### IR03 — EBS CSI controller runs on the host network
| | |
|---|---|
| **Severity** | Medium |
| **Location** | `gitops/infrastructure/storage/ebs-csi.yaml:26-36` |
| **AC / rule** | AC2 / R17 |

The controller is forced to `hostNetwork: true` with `dnsPolicy: ClusterFirstWithHostNet` so it can reach IMDS at hop limit 1. This is an unusual and privileged posture for a CSI controller: it shares the node's network namespace, bypasses Cilium egress enforcement for its own traffic, and requires a hard `podAntiAffinity` on hostname because two hostNetwork pods on the same node would collide on ports.

The self-review (SR2) notes this is not exercised offline.

**Recommendation:** Re-evaluate whether the controller can avoid IMDS entirely by using the node plugin's `metadataSources: kubernetes` and Pod Identity (or IRSA) for credentials. If the controller truly cannot function without IMDS, document the hostNetwork decision, the port-collision mitigation, and the residual risk. If it can be removed, delete the `postRenderers` patch and the anti-affinity workaround.

---

### IR04 — The application namespace list is incomplete
| | |
|---|---|
| **Severity** | Medium |
| **Location** | `gitops/infrastructure/base/namespaces/applications.yaml` |
| **AC / rule** | AC7 / R18, R19 |

The implementation creates application namespaces only for identities that already exist in config (`auth`, `crypto`, `payment`, `notification`, `postgres`). The architecture also calls for `frontend`, `edge`, `observability`, and possibly `data` as application namespaces. These are missing, so their PSA labels and default-deny policies will have to be added later by other tasks, risking inconsistency.

**Recommendation:** Add the remaining application namespaces to the base layer now, with the same PSA `restricted` labels and default-deny `NetworkPolicy`, even if no workload is deployed into them yet. Update `test_t17_gitops.py` accordingly.

---

### IR05 — pod-identity webhook only accepts `v1beta1` AdmissionReview
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/identity/pod-identity-webhook.yaml:179` |
| **AC / rule** | AC6 |

The `MutatingWebhookConfiguration` lists `admissionReviewVersions: [v1beta1]`. Kubernetes has supported `v1` since 1.16 and `v1beta1` is deprecated; in some recent minors the API server prefers `v1` and may refuse a webhook that does not support it.

**Recommendation:** Change to `admissionReviewVersions: [v1, v1beta1]` (v1 first) to be future-proof.

---

### IR06 — Image references rely on the chart parsing `tag@digest`
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/base/metrics-server.yaml`, `gitops/infrastructure/storage/ebs-csi.yaml`, `gitops/infrastructure/secrets/external-secrets.yaml` |
| **AC / rule** | AC8 |

`metrics-server`, EBS CSI and ESO set `image.tag` to a value like `v0.9.0@sha256:...`. This works only if the chart template constructs the image string as `repository:tag` and does not append its own digest field. The implementation passed the kind dry-run, but a chart update that introduces a separate `digest` value or changes its image template could break pinning silently.

**Recommendation:** Verify each chart's image template and, where supported, use the chart's dedicated `digest` field instead of embedding the digest in `tag`. At minimum, document which charts accept `tag@digest`.

---

### IR07 — The kind test does not validate IMDS blocking
| | |
|---|---|
| **Severity** | Medium |
| **Location** | `tools/kind-base-layer.sh` |
| **AC / rule** | AC7 / R17 |

The excellent kind script tests PSA, default-deny between application namespaces, and pod-identity injection, but it does not test that IMDS is denied to non-allowed pods or allowed to the EBS CSI controller. Because the IMDS policy is not implemented (IR02), there is nothing to test yet.

**Recommendation:** Once IR02 is resolved, add a kind test that starts a pod in `auth` (or `kube-system`) and asserts a connection to `169.254.169.123` fails, and—if hostNetwork is kept—a test that the EBS CSI controller can still reach it.

---

### IR08 — The kind script mutates `metrics-server.yaml` fragilely
| | |
|---|---|
| **Severity** | Low |
| **Location** | `tools/kind-base-layer.sh:63` |
| **AC / rule** | AC3 |

The script appends `args: [--kubelet-insecure-tls]` to a stage copy of `metrics-server.yaml` with a hard-coded indentation `printf`. If the HelmRelease values structure changes, the appended YAML will be mis-indented or placed at the wrong level.

**Recommendation:** Apply the kind-only override with a small kustomize patch in the stage directory instead of string appending.

---

### IR09 — `infra-storage` depends only on `infra-base`, not on the identity layer
| | |
|---|---|
| **Severity** | Low |
| **Location** | `gitops/infrastructure/layers/layers.yaml:113-114` |
| **AC / rule** | AC1 |

`infra-storage` includes the EBS CSI driver, which uses the node role via IMDS and does not need Pod Identity, so the current dependency is correct. However, the StorageClass refers to `${platform_key_arn}`, which comes from `platform-outputs` applied by task 14. If `platform-outputs` is missing, reconciliation will fail. The dependency chain does not express this because `platform-outputs` is not a Flux-managed Kustomization.

**Recommendation:** Document in the README that `infra-storage` requires `platform-outputs` to be applied by task 14 before Flux reconciles it.

---

### IR10 — The `gitops/infrastructure/README.md` is too minimal
| | |
|---|---|
| **Severity** | Low |
| **Location** | `infra/platform/gitops/infrastructure/README.md` |
| **AC / rule** | AC1 |

The README is one line. It should explain the layer layout, the `postBuild` substitution model, the dependency order, and the `[L]` items.

**Recommendation:** Expand it with:
- what each subdirectory contains;
- how `platform-values` and `platform-outputs` are consumed;
- how to run the kind test locally;
- the list of live-only validations.

---

## Non-findings (acknowledged as correct or acceptable)

- **Layering and dependencies:** `infra-base` → `infra-identity` → `infra-secrets` → `infra-secret-store`, with `infra-storage` depending on `infra-base`, satisfies L14 and AC1.
- **Image and chart pinning:** every HelmRelease pins a chart version and every container image is pinned by digest, sourced from config.
- **Substitution coverage:** `tools/tests/test_t17_gitops.py` proves every `${...}` in the gitops tree resolves to a `platform-values` key or a `platform-outputs` key.
- **Namespace lock-down:** every namespace the implementation creates has PSA `restricted` and a default-deny `NetworkPolicy`.
- **Pod-identity webhook:** 2 replicas, `failurePolicy: Fail`, self-signed cert-manager certificate, correct exclusions for recovery namespaces, and the kind test proves injection.
- **ESO ClusterSecretStore:** uses the controller's Pod Identity credentials and is scoped to the region from config.
- **gp3 StorageClass:** `Retain`, encrypted with the platform KMS key, `WaitForFirstConsumer`, `allowVolumeExpansion: true`.
- **CI coverage:** `config`, `cdk`, `ansible`, `kubernetes`, `kind`, `base-layer`, and `secrets` jobs are all present with must-fail fixtures.
- **Kind base-layer test:** reconciles the non-storage layers, verifies PSA rejection, verifies default-deny + explicit allow, and verifies both probe-pod and ESO controller credential injection.
- **Tool tests:** `test_t17_render.py`, `test_t17_outputs.py`, `test_t17_gitops.py`, and `test_t17_outputs.py` (CDK) cover role names, platform key output, platform-outputs generation, and gitops variable resolution.
- **Self-review SR3–SR6:** accepted as documented risks or deferred to later tasks.
- **FU-T05-2:** pre-existing, not T17.

---

## Summary

T17 is close to done. The two issues that must be resolved before sign-off are:

1. **IR01/IR02:** decide and implement the treatment of `kube-system`/`flux-system` and the IMDS policy so R18 and R17 are fully satisfied.
2. **IR03:** confirm whether the EBS CSI controller must stay on `hostNetwork`; if it does, document the rationale and risk.

The remaining items (IR04–IR10) are smaller hardening and documentation tasks. Once the IMDS and namespace-coverage gaps are closed, the base layer will be in excellent shape.
