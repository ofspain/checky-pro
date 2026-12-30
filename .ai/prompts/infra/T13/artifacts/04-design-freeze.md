# infra · T13 · Phase 4 — Design Freeze

Kimi's phase 3 (`03-design-challenge.md`, findings 1–12) was resolved on the recommended defaults, except where a
measurement disagreed. Measured 2026-12-28/30.

## Measured

| Fact | Source |
|---|---|
| A watch with no `timeoutSeconds` lasts `minRequestTimeout × (rand + 1)`, with `MinRequestTimeout: 1800`: 30–60 min | kube-apiserver v1.37.4, `handlers/get.go:276-277`, `server/config.go:454` |
| `system-node-critical` (priority 2000001000) is created by the API server's post-start hook in every cluster | `pkg/registry/scheduling/rest/storage_scheduling.go:169-183`, `pkg/apis/scheduling/types.go:41` |
| The pinned `nginx:stable-alpine@sha256:83cc137b…` (nginx 1.30.9, arm64 and amd64) is built `--with-stream`; its `nginx` user is uid/gid 101 | `nginx -V`, `id nginx` in the image |
| That image serves a stream listener on `127.0.0.1:7443` as uid 101 with a read-only root, a tmpfs `/tmp`, every capability dropped and no-new-privileges, using 4.6 MiB | `docker run` with those flags, then `nc` and `ps`, `docker stats` |
| **Kimi's finding 3 is false:** 7443 is not a privileged port (those are below 1024), so no root and no capability are needed | the run above |

## Decisions (frozen)

**D01 — The Molecule target (OQ-T13-1, Kimi 2, 9, 11).**
- Converge writes the config and the manifest on the systemd platform (T12's). No kubelet.
- **Verify:**
  - **Files:** the config is exactly D07, with rehearsal's three addresses **typed in the check**. The manifest
    is parsed, and each field of D02–D04 asserted.
  - **`nginx -t`:** run with the pinned image against the config fetched from the instance, on the Molecule host's
    Docker (delegated to localhost: the toolbox, or the CI runner).
  - **Failover (R50 offline):** on that Docker, a network `10.21.0.0/16` with three stand-in backends at exactly
    rehearsal's node addresses. Each runs the pinned image with a stream `return "<address>"`, so the fetched
    config runs **unchanged**.
    - The proxy runs that config with the manifest's security settings.
    - Before the stop: connections reach all three backends.
    - Then one backend stops. Ten sequential connections, started at once, must all be answered by a live backend,
      within 10 s in total.
    - Everything is removed afterwards.
  - Breaches for the file checks, as in T12.

**D02 — The image (OQ-T13-2, Kimi 3: rejected on root).**
- The official `nginx` alpine image, pinned by digest in config (`versions.api_proxy_image`).
- It runs as uid/gid 101 (`runAsNonRoot`), with `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false`, every
  capability dropped, and `seccompProfile: RuntimeDefault`.
- `/tmp` is an `emptyDir` (memory).
- `command: ["nginx", "-g", "daemon off;"]` bypasses the image's entrypoint scripts.
- `hostNetwork: true`.
- The config is a read-only `hostPath` file.

**D03 — Restart on change (OQ-T13-3, Kimi 4).**
- The manifest carries the annotation `themistra.io/config-sha256`: the sha256 of the rendered config, computed
  from the same template.
- A config change therefore changes the manifest, and kubelet recreates the pod.

**D04 — Probes, priority, resources (OQ-T13-4, Kimi 5).**
- Liveness: `tcpSocket` with `host: 127.0.0.1` and port 7443. The probe's default host would be the node address,
  where nothing listens.
- No readiness probe: a stream proxy cannot know its upstreams, and a static pod is not a Service backend.
- `priorityClassName: system-node-critical`. It always exists, measured; kubeadm's control-plane pods use it.
- Resources are in config (`api_proxy.*`): requests cpu 25m and memory 32Mi, limit memory 64Mi (4.6 MiB measured).
  They fit design §5's 450 MiB line.

**D05 — Order (OQ-T13-5, Kimi 6).**
- `bootstrap.yml` runs baseline, containerd, then api_proxy. Task 14's kubeadm comes after, so the manifest
  exists before `kubeadm init`.
- The upstreams are fixed addresses, so nginx starts with none of them up.
- The first node's cold start is task 14 [L].

**D06 — Timeouts and logs (OQ-T13-6, Kimi 7).**
- `proxy_timeout 1h`. No watch lives longer than 3600 s (measured), and client-go's HTTP/2 pings keep long
  connections active anyway.
- No `access_log` in the stream block; there is none by default. `error_log stderr warn`, so kubelet's container
  log has the failures.

**D07 — The exact config (Kimi 8).**

```nginx
worker_processes 1;
pid /tmp/nginx.pid;
error_log stderr warn;
events { worker_connections 1024; }
stream {
    upstream apiservers {
        server <node address>:6443 max_fails=1 fail_timeout=10s;   # one per node, from config
    }
    server {
        listen 127.0.0.1:7443;
        proxy_pass apiservers;
        proxy_connect_timeout 2s;
        proxy_timeout 1h;
    }
}
```

`worker_processes 1`: one worker is ample for a node's API traffic and keeps the memory measured.

**D08 — CI (Kimi 10).**
- Molecule's verify runs `nginx -t` on the role's real output, so the CI `nginx` job's good fixture goes.
- The bad fixture stays as the negative check, run with the config's image (`render.py --get`).
- `NGINX_IMAGE` leaves `ci-versions.env`, so the image is pinned once.

**D09 — The addresses (Kimi 11).**
- render's Ansible target gains `nodes.private_addresses` (`render.node_addresses()`, as the cdk target has).
- The role asserts that there are exactly `nodes_count` addresses, each IPv4 and not loopback.

**D10 — Acceptance criteria, inline (Kimi 12; phase 1, amended):**
- **AC1:** the static-pod manifest per D02–D04.
- **AC2:** the config exactly D07, and `nginx -t` with the pinned image.
- **AC3:** the D03 annotation.
- **AC4:** idempotent; Molecule; lint.
- **AC5:** D01's failover test.
- **AC6:** D08.

Kimi 1 (the open questions unanswered) is resolved by this freeze.
