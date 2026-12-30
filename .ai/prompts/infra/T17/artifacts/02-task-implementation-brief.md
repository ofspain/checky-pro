# infra · T17 · Phase 2 — Task Implementation Brief

**Task:** T17, Flux base layer.

**Purpose:** the in-cluster foundation every later layer depends on: storage, metrics, certificates, secrets from
SSM, pod identity, and locked-down namespaces. All of it is reconciled by Flux from this repository.

**Scope:**
- **In:**
  - the Flux layout and per-layer `Kustomization`s;
  - EBS CSI and the gp3 `Retain` StorageClass;
  - metrics-server;
  - cert-manager;
  - ESO and the SSM `ClusterSecretStore`;
  - the pod-identity webhook;
  - namespaces with PSA `restricted` and default deny;
  - the versions in config;
  - the CI `kind` job;
  - kind behaviour tests.
- **Out:**
  - installing Flux and Cilium, the bootstrap (task 14);
  - the per-workload allows (tasks 19–23);
  - the gateway (19), Postgres (20), Kafka (21), workloads (22), observability (23).

**Business Rules:** L14; R18; R19; R17; R13; R35.

**Locked Decisions:** L4; L6; L8; L10; L14.

**Dependencies:** task 14 (Flux and Cilium); T09 (roles and issuer); render's `platform-values`.

**Inputs:** config (versions and digests, environment, region, the SSM path, the platform key).

**Outputs:** `gitops/clusters/<env>/` and `gitops/infrastructure/*`.

**State Changes:** cluster objects reconciled by Flux. None in AWS.

**Files to Create:** `gitops/clusters/<env>/*.yaml`, `gitops/infrastructure/**`, tests.

**Files to Modify:** `config/*` and the schema, `tools/render.py`, `.github/workflows/infra.yml` (the `kind` job),
the READMEs.

**Files NOT to Modify:** `spec/`, `infra/deploy/`, the CDK stacks (unless an output is missing), the services.

**Acceptance Criteria:** AC1–AC8 (phase 1).

**Required Tests:**
- the tree builds and dry-runs in kind;
- in kind: PSA refuses a privileged pod, default deny blocks a connection, the webhook injects;
- lint and the existing suites;
- [L] listed.

**Constraints:**
- arm64 images by digest;
- no secret in the repository;
- no value typed twice;
- IMDS stays closed to pods (R17).

**Open Questions:** OQ-T17-1 to OQ-T17-6, for phase 3.
