# infra · T17 · Phase 1 — Specification Extraction

## Business Rules
- **L14:** Flux; one `Kustomization` per layer with explicit `dependsOn` (CRDs → operators → data → services); images
  by digest.
- **R18** [S][L]: every namespace default-denies ingress and egress. The allowed flows are design §4c's; T17 adds the
  default deny, and each later layer its allows.
- **R19** [S][K]: Pod Security `restricted`, enforced by Pod Security Admission on every application namespace.
- **R17 / L8:** IMDS reachable only by the EBS CSI controller and the etcd-snapshot job.
- **R13:** the gp3 StorageClass is encrypted, with the platform key.
- **R35:** versions in config.
- **L6:** data volumes survive (`Retain`).

## Locked Decisions
L4, L6, L8, L10, L14, R35.

## Files involved
- **New:**
  - `gitops/clusters/<env>/*.yaml`: the Flux `Kustomization`s per layer;
  - `gitops/infrastructure/{ebs-csi, metrics-server, cert-manager, eso, pod-identity, namespaces}/`.
- **Extend:**
  - `config/*` and the schema (the new versions and digests);
  - `tools/render.py` (the Flux target);
  - the CI `kind` job (the tree).
- **Read:** `cdk/stacks/cluster.py` (role names, the issuer), `stacks/naming.py`.

## Dependencies
- task 14: Flux and Cilium installed on the cluster;
- T09's roles and issuer;
- SSM parameters (task 11 onwards);
- render's ConfigMap.

## Acceptance Criteria
- **AC1 (L14):** one Flux `Kustomization` per layer, with `dependsOn` in order. The tree builds, and applies to a
  cluster.
- **AC2:** the EBS CSI driver, and a gp3 `Retain` StorageClass encrypted with the platform key,
  `WaitForFirstConsumer`.
- **AC3:** metrics-server.
- **AC4:** cert-manager, at `versions.cert_manager`.
- **AC5:** ESO, with a `ClusterSecretStore` for SSM Parameter Store under the platform's path.
- **AC6:** the pod-identity webhook. A pod using an annotated service account gets web-identity credentials
  injected.
- **AC7 (R18, R19):** application namespaces with PSA `restricted` (enforce) and a default-deny ingress and egress
  `NetworkPolicy`.
- **AC8:** every version and digest from config.

## Tests required
- **CI:** the tree builds (kustomize) and passes a server dry-run in kind.
- **Behaviour, in kind:**
  - PSA refuses a privileged pod in an application namespace;
  - default deny blocks a connection;
  - the webhook injects into an annotated service account's pod.
- **[L]:** EBS volumes, the SSM store, metrics on real nodes.

## Open Questions (for phase 3)
- **OQ-T17-1:** Flux's install and version (`flux bootstrap` in task 14 vs install manifests), and who owns Cilium's
  `HelmRelease` after bootstrap.
- **OQ-T17-2:** the delivery form: `HelmRelease` from each project's chart, or vendored manifests. And how images are
  pinned by digest (chart values).
- **OQ-T17-3:** versions to pin, measured: EBS CSI, metrics-server, ESO, pod-identity webhook, Flux.
- **OQ-T17-4:** the EBS CSI controller's path to IMDS at hop limit 1.
- **OQ-T17-5:** the application namespace list (auth, crypto, payment, notification, frontend, data, edge,
  observability?), and which are PSA `restricted` (R19 says application namespaces).
- **OQ-T17-6:** what the kind test proves, and what stays [L]. kind's CNI must enforce `NetworkPolicy` for the
  deny test.
