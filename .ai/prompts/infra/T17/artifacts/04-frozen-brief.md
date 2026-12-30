# infra · T17 · Phase 4 — Frozen Brief

Frozen on the recommended defaults (standing rule). Kimi's phase-3 findings were checked against the source first.

## Kimi's phase 3: verdicts

| # | Verdict | Reason |
|---|---|---|
| 1 open questions | Accept | Answered below |
| 2 task 14 installs Cilium and Flux | Accept | D01 |
| 3 HelmRelease for charts, manifests for the rest, digests in values | Accept | D03, D04 |
| 4 versions in config | Accept | D04. Cilium and Flux are added too, for CI's cluster, and task 14 uses the same keys |
| 5, 11, 12 "EKS Pod Identity" | **Reject: false** | There is no EKS. L8: the cluster is its own OIDC issuer, T09's roles trust `WebIdentityPrincipal` on it (`cdk/stacks/cluster.py:158`), and the amazon-eks-pod-identity-webhook injects `AWS_ROLE_ARN` and `AWS_WEB_IDENTITY_TOKEN_FILE`. L8 also says the EBS CSI controller uses the **node role through IMDS**, and the node plugin uses the Kubernetes API. Kimi's alternative contradicts L8 (D05) |
| 6 namespace list | Accept, in part | D06: only the names config already fixes; later tasks add theirs the same way |
| 7 kind test | Accept | D09 |
| 8 layers | Accept, changed | D02: the charts install their own CRDs, so a separate CRD layer cannot be applied first |
| 9 `substituteFrom` | Accept | D04 |
| 10 "the workflow does not exist" | **Reject: false** | `.github/workflows/infra.yml` has the `kind` job, and its line 160 is T17's placeholder |
| 13 StorageClass | Accept | D05. The key ARN is a deploy output, not config (D07) |
| 14 layout | Accept | D02 |
| 15 [L] list | Accept | D10 |

## Decisions

- **D01 Boundary.** Task 14 installs Cilium and Flux, bootstraps `flux-system` from this repository, and applies
  `platform-outputs` (D07). T17 owns everything under `gitops/clusters/<env>/infrastructure.yaml` and
  `gitops/infrastructure/`.

- **D02 Layers** (L14). Each is a Flux `Kustomization` in `clusters/<env>/infrastructure.yaml`:

  | Layer | Contents | Depends on |
  |---|---|---|
  | `infra-base` | cert-manager, metrics-server, the namespaces (D06) | — |
  | `infra-identity` | the pod-identity webhook (its certificate is from cert-manager) | base |
  | `infra-secrets` | ESO (its pods start after the webhook, so they get credentials) | identity |
  | `infra-secret-store` | the `ClusterSecretStore` (ESO's CRDs exist only once `infra-secrets` is Ready) | secrets |
  | `infra-storage` | EBS CSI and the gp3 StorageClass | base |

  Later layers depend on `infra-secret-store` and `infra-storage`. Every layer has `wait: true`, `prune: true`,
  and `postBuild.substituteFrom` (D04, D07).

- **D03 Delivery.**
  - **HelmRelease**, from the projects' Helm repositories, for EBS CSI, metrics-server, cert-manager and ESO. Charts
    install their CRDs; Helm tests are not installed (the EBS chart's test hook pulls a 2 GB image).
  - **Manifests** for the rest: the pod-identity webhook (adapted from upstream `deploy/` at v0.6.20), the
    namespaces, the policies, the store and the StorageClass.

- **D04 Versions in config.** All arm64, by index digest, measured 2026-12-30:
  - **Helm charts:** `aws-ebs-csi-driver` 2.70.0, `metrics-server` 3.14.0, `external-secrets` 3.0.0, `cert-manager`
    v1.22.0 (`versions.cert_manager`, S2), `cilium` 1.20.6.
  - **Images:** the six EBS images, metrics-server, ESO, cert-manager's five, the webhook (ECR Public, v0.6.20).
  - **Flux:** v2.10.2.
  - The manifests read every value as `${versions_…}` from `platform-values`; `check_literals` already refuses
    typed copies.

- **D05 Storage and IMDS** (L8, R13, R17, L6).
  - **The EBS CSI controller:**
    - runs on the host network, so it reaches IMDS at hop limit 1 and uses the node role;
    - the chart has no option for this, so the HelmRelease adds it with a `postRenderers` patch;
    - its two copies must be on different nodes, a required anti-affinity, since host ports clash;
    - its region comes from config.
  - **The node plugin** uses `metadataSources: kubernetes`. Task 14 must set the kubelet's `--provider-id` to
    `aws:///<zone>/<instance-id>`, which it reads.
  - **StorageClass `gp3`:**
    - `ebs.csi.aws.com`, `type: gp3`, `encrypted: "true"`, `kmsKeyId: ${platform_key_arn}`;
    - `reclaimPolicy: Retain`, `WaitForFirstConsumer`, `allowVolumeExpansion: true`;
    - not the default class; a volume names it.

- **D06 Namespaces** (R18, R19). Each has PSA `restricted` on enforce, audit and warn, a default-deny ingress and
  egress `NetworkPolicy`, and, as a Cilium policy, exactly the allows its own workloads need. Allows to
  kube-apiserver use Cilium's `kube-apiserver` entity.
  - **Operator namespaces:** `cert-manager`, `external-secrets`, `pod-identity`. ESO's SSM and STS egress is by
    `toFQDNs`.
  - **Application namespaces** that config already names (`identities`): `auth`, `crypto`, `payment`,
    `notification`, `postgres`. They get no allows yet: tasks 20–22 add them.
  - **Exceptions:**
    - `kube-system` (CoreDNS, Cilium, the EBS node plugin, metrics-server) stays as kubeadm makes it. Denying it
      needs per-component allows that task 14 owns;
    - `flux-system` keeps Flux's own policies.

    This is my reading of R18's "every namespace", for Kimi to challenge.

- **D07 Deploy outputs.**
  - `platform_key_arn` and `aws_account_id` change with each rebuild, so they are not in git.
  - `tools/inventory.py` writes `ansible/generated/<env>/platform-outputs.yaml`, a ConfigMap; task 14 applies it.
  - The ARN needs a new `PlatformKeyArn` output in the security stack.
  - Role ARNs are `arn:aws:iam::${aws_account_id}:role/${…_role}`, with each role name rendered from config
    (`naming.role_name`).

- **D08 Pod identity.** The webhook runs in `pod-identity` with the upstream flags, audience `sts.amazonaws.com`
  (T09's `STS_AUDIENCE`).
  - Its certificate comes from a cert-manager self-signed issuer, and its CA is injected.
  - `failurePolicy: Fail`, so a pod created while the webhook is down is refused, not started without credentials.
    `kube-system`, `flux-system` and `pod-identity` are excluded, so it cannot block its own recovery.
  - The ESO service account carries the `eks.amazonaws.com/role-arn` annotation.

- **D09 The behavioural test.** `tools/kind-base-layer.sh`, run in CI's `kind` job and locally:
  - **Setup:** a kind cluster with Cilium (kube-proxy replacement off in kind) and Flux at the pinned versions. The
    tree is pushed as an OCI artifact to a registry container; the test swaps `GitRepository` for `OCIRepository`.
    `platform-outputs` gets dummy values.
  - **Asserts:**
    - every layer but `infra-storage` reconciles to Ready;
    - PSA refuses a privileged pod in `auth`;
    - a pod in `auth` cannot reach a pod in `crypto` (default deny, enforced by Cilium);
    - a pod using an annotated service account gets `AWS_ROLE_ARN` and the token file.
  - **Not asserted:** `infra-storage` gets a server dry-run only, since it needs AWS. metrics-server gets
    `--kubelet-insecure-tls` in kind only (D10).

- **D10 [L]:**
  - EBS volumes, encrypted with the platform key and retained;
  - the controller's use of IMDS;
  - ESO reading SSM;
  - real credentials from STS;
  - metrics-server against kubelet serving certificates (task 14: `serverTLSBootstrap`);
  - the operators' allows under real traffic.

- **D11 Lean** (owner, 2026-12-30): no mutation rows or breaches. The kind test plus lint, render `--check`,
  `check_literals` and the existing suites.
