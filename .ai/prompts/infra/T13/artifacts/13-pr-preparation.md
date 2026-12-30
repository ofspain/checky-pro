# infra · T13 · Phase 13 — PR Preparation

**Commit title:** `infra(T13): api_proxy role, L11's static-pod NGINX stream proxy, with an offline failover test`

**Commit message:**
```
nginx.conf: one upstream per node address from config (max_fails=1 fail_timeout=10s), listen 127.0.0.1:7443,
proxy_connect_timeout 2s, proxy_timeout 1h.

The static pod: the pinned official nginx image as uid 101, read-only root, no capabilities, RuntimeDefault;
host network; system-node-critical; a loopback tcpSocket liveness probe; resources from config; the config's
sha256 as an annotation, so a change recreates the pod.

Molecule: exact config and manifest checks with 16 breaches; the address guard refuses four bad lists and
accepts the octet edges; failover.sh runs the role's config against three stand-in API servers, stops each in
turn, and requires ten new connections to reach live ones within 10 s.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `ansible/roles/api_proxy/` (role and scenario), `playbooks/bootstrap.yml`, `ansible/README.md`.
- `config/`: both environments and the schema; the generated values and literals.
- `tools/render.py`, `tools/ci-versions.env`; the good nginx fixture removed.
- `.github/workflows/infra.yml` (the nginx job).

**Testing performed:**
- Molecule from scratch, arm64: idempotence changed 0; 16 breaches, each caught by its named check; 4 refusals;
  the edge case; three failover runs (2.9–3.7 s each).
- `ansible-lint --profile production` is clean.
- Tool tests: 145 passed, 9 skipped. cdk tests: 131 passed.
- render `--check`, `check_literals` and `check_workflow_pins` are clean.
- 17 mutation rows (manual, in fresh copies of `HEAD`):
  - role rows P1–P6, P8, P9b and P10b killed; P7 equivalent; P9 and P10 weak, each replaced;
  - failover rows F1–F4 killed, F4 by 225 ms only (the exact config check is its real guard).

**Specification references:** task 13; L11; R35; R50; frozen D01–D10; phase-8 IR01–IR04; phase-11 TR01–TR08.

**Follow-ups:**
- **Task 14 [L]** (`ansible/README.md`):
  - kubelet starts the pod; the mirror pod and its probe;
  - the first node's cold start;
  - `emptyDir` and `hostPath type: File` in a static pod at the pinned kubelet.
- **Task 14/25 [L]:** R50 against real API servers.
