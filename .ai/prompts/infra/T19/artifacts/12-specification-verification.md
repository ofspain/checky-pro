# infra · T19 · Phase 12 — Specification verification

| Spec item | Evidence |
|---|---|
| **R15 / L9**: one way in, the tunnel; TLS at Cloudflare; the gateway plain HTTP on a ClusterIP | `nginx.service.type: ClusterIP`. The data-plane CNP admits only cloudflared (kind TP06: another namespace refused). The tunnel is [L] (T18 writes its ingress) |
| **R26**: limits per client, from config, per copy; the client from Cloudflare's X-Forwarded-For; body limits | static `LimitsTest`; kind TP02–TP04 (run 3 and run 4 PASS). OQ-T19-1/2 frozen (a): the figures in `edge.gateway_limits`, and the app host shares the verifications bucket |
| **R27**: design §4c's routes; no `/actuator`, no `/internal` | static `RoutesTest` from design.md's two tables; kind TP01, 26 routed and 15 404s on both hosts |
| **R28**: two copies of each, spread, with a PDB | NGF `nginx.replicas: ${edge_gateway_copies}`, hostname spread, PDB; cloudflared the same. Kind TP08: two data-plane copies on separate nodes |
| **R18**: default deny, named flows | three namespaces deny by default (T17's test). The CNPs carry design §4c's flows, amended below. cloudflared's egress was measured against its own precheck (SR01) |
| **R19**: restricted Pod Security | the three namespaces are restricted. The data plane ran under it (kind); the controller and cert Job passed `psa-check`; cloudflared was admitted (server dry-run) |
| **R21**: no secret in git | the tunnel token comes from SSM `<ssm_parameter_path>cloudflare/tunnel-token` through ESO (OQ-T19-3 frozen (a)) |
| **R35**: values in config | limits, copies, timeouts, memory and versions are in `config/*.yaml`. `check_literals` reports 0, and the vendored CRDs are pinned by sha256 |
| **R36**: the tunnel is watched | the cloudflared scrape job feeds T23's `TunnelConnectorsDown` ([L] until the tunnel runs) |
| **package.md 8**: config valid | kind: `nginx -t` on each copy, no `[emerg]`, every policy Accepted |
| **design §4c, the notification stream** | ProxySettingsPolicy, buffering off, read 3600 s; kind: chunked events one second apart |
| **design §4e, 400 MiB for the edge** | limits 2 × 96 + 2 × 64 + 80 = 400. Run 4 measured data-plane peaks of 47 and 48 MiB (cgroup `memory.peak`) and the controller's working set at 43 MiB (`kubectl top`; the image is distroless, so there is no cgroup read). The controller was 128 and is now 80, to fit the frozen row instead of widening it. 80 was not rerun in kind; it is 1.9× the measured figure |

**Spec amendments (v0.3.8, 23c7ad2c and this phase):**
- design §4c's flows add gateway → crypto:8080 (the keys route, which both route tables already named; D12) and gateway → its NGF controller:8443;
- cloudflared's egress names port 7844 TCP and UDP;
- the design §4e row is annotated with the components and the measured figures. The total is unchanged.

**[L], first live run:** the tunnel's connections and Cloudflare's own X-Forwarded-For; `TunnelConnectorsDown` on real metrics; the TCP liveness on a running connector.
