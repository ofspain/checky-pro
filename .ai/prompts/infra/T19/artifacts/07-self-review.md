# infra · T19 · Phase 7 — Self-review

Self-produced, adversarial: each finding is checked against the source or measured.

**SR01 — cloudflared's egress matches what it needs (measured; no change).** cloudflared 2026.12.2 (the pinned digest) was run offline with a dummy token. It runs a startup precheck and exits when it hard-fails. Its targets:
- DNS: the SRV `_v2-origintunneld._tcp.argotunnel.com`, `cfd-features.argotunnel.com`;
- TCP and UDP connectivity to `region1` and `region2.v2.argotunnel.com`;
- the Cloudflare API, `api.cloudflare.com:443`.

The CNP allows exactly these: DNS with any name, 7844 TCP and UDP to the two regions, and 443 to the API.

**SR02 — the liveness probe would delay recovery from a Cloudflare outage (FIXED).** The probe was `/ready`, which fails when every connection to Cloudflare is down. During an outage the kubelet would restart each connector. The restarted process meets the precheck (SR01), exits, and goes into CrashLoopBackOff, whose backoff reaches 5 minutes. Left running, cloudflared reconnects by itself. conftest requires a liveness probe on every container (`policy/kubernetes.rego:39`), so it is now a TCP check on the metrics port, which tracks the process only. Readiness stays `/ready`.

**SR03 — X-Real-IP is assumed, not yet measured (open until the kind run).** The checker expects NGF to pass the rewritten client as `X-Real-IP` and to replace a client-sent one. The kind stage measures both.

**SR04 — the trusted CIDR is the whole pod CIDR (accepted, disclosed).** Any pod the data-plane CNP admitted could choose its client address. The CNP admits only cloudflared, and the kind stage shows a pod in another namespace refused (TP06). The boundary is the network policy, and it is written in `release.yaml`.

**SR05 — the test's resolver is mine, not NGF's (accepted, disclosed).** `test_t19_edge.py` resolves paths with its own reading of Gateway API matching (Exact before PathPrefix, longest by segment). A wrong reading would pass statically. The kind stage sends the same paths through real NGINX (TP01).

**SR06 — the edge-routes layer depends only on apps-web (checked; no change).** The ReferenceGrants go into `auth`, `crypto`, `payment` and `notification`, which `infra-base` creates (`base/namespaces/applications.yaml`). `web` is created by apps-web, which edge-routes already waits for.

**SR07 — bursts (checked; no change).** The kind checks assume one request passes and the next is refused. Every `burst` in config is 0.
