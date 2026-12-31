# infra · T19 · Phase 13 — PR Preparation

**Title:** `infra(T19): the edge — NGINX Gateway Fabric with design 4c's routes and per-client limits generated from config, cloudflared from SSM, default-deny flows`

**Summary:**
- `edge-gateway`: the Gateway API v1.7.0 CRDs (vendored, sha256-pinned) and NGF 2.9.2 by digest. The data plane is ClusterIP, and the client is taken from X-Forwarded-For past the pod CIDR.
- `edge-routes`: the Gateway `edge` with one listener per Q6 host. `tools/edge.py` (via render) writes the routes, the rate limits (config ÷ copies, 1 MiB zones, key-hashed names), the body limits and the unbuffered hour-long stream.
- `edge-cloudflared`: two spread connectors with a PDB. The token comes from SSM through ESO, and egress goes only to what cloudflared's precheck needs.
- The cloudflared scrape job (T23's tunnel alert).
- Local: Caddy's keys route first on both sites; the compose keys URL.
- Spec v0.3.8: design §4c's flows.

**Testing:**
- `tools/kind-base-layer.sh` with `KIND_STAGES=edge`: run 3 PASS (every T19 check) and run 4 PASS (81 ok, with memory). Runs 1–2 failed on the environment, before any T19 check: host memory, and Docker Hub's CDN.
- tools 200 passed, 9 skipped; cdk 138;
- render `--check`, `check_literals`, `check_workflow_pins`;
- kubeconform, kube-linter, conftest 1848/1848;
- shellcheck.

**Owner items:**
- None new. OQ-T19-1/2/3 frozen at (a).
- The tunnel itself needs T18, which waits on the owner's decision about the Cloudflare token.
- The edge layers stay not Ready until Q6 (as the apps layers do).

**References:** task 19; R15; R18; R19; R21; R26; R27; R28; R35; R36; L9; D01–D12; SR01–SR07; IR01–IR05; TR01–TR07.
