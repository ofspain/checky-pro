# infra · T13 · Phase 2 — Task Implementation Brief

**Task:** T13, API proxy role (L11).

**Purpose:** every node reaches a live Kubernetes API server through `127.0.0.1:7443`, without a load balancer, and
loses no more than 10 s when one API server stops (R50).

**Scope:**
- **In:**
  - `roles/api_proxy`: the NGINX config and the static-pod manifest.
  - Its Molecule scenario, including an offline failover test.
  - The image pinned in config, and the node addresses rendered for Ansible.
  - `bootstrap.yml` runs it before task 14's kubeadm.
  - The CI `nginx` job checks the rendered config.
- **Out:**
  - kubeadm, kubelet and the certificate SANs (task 14).
  - The live R50 measurement (task 14/25).
  - Alerting on the proxy (task 23).

**Business Rules:** L11; R50; R14; R35; agents.md.

**Locked Decisions:** L11; L2; L4.

**Dependencies:** T12's roles and Molecule platform; `render.node_addresses()`; the CI `nginx` job.

**Inputs:** config (`versions.api_proxy_image` and its digest, `nodes`, `network`).

**Outputs:**
- `/etc/kubernetes/api-proxy/nginx.conf`.
- `/etc/kubernetes/manifests/api-proxy.yaml`.

**State Changes:** host files only. kubelet starts the pod (task 14).

**Files to Create:** `ansible/roles/api_proxy/**`.

**Files to Modify:**
- `config/*` and the schema, `tools/render.py`.
- `playbooks/bootstrap.yml`.
- `.github/workflows/infra.yml` (the `nginx` job), with the fixtures kept as negative checks.
- `ansible/README.md`.

**Files NOT to Modify:** `spec/`, the CDK stacks, the services, `infra/deploy/`.

**Acceptance Criteria:** AC1–AC6 (phase 1).

**Required Tests:**
- Molecule (converge, idempotence, verify with breaches).
- `nginx -t` with the pinned image.
- The offline failover test.
- The CI job.
- Mutation rows.

**Constraints:**
- Loopback only.
- The image by digest, arm64.
- No value typed twice.
- No kubelet assumed in T13's tests.

**Open Questions:** OQ-T13-1 to OQ-T13-6, for phase 3.
