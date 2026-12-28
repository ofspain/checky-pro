# infra · T13 · Phase 1 — Specification Extraction

## Business Rules

- **L11:** the exact listener, upstreams and timeouts (`proxy_connect_timeout 2s`; `max_fails=1 fail_timeout=10s` on
  each server).
- **R50 [L]:** failover of new connections within 10 s.
- **R14:** not reachable from outside, so it listens on loopback only.
- **R35:** values from config: the image and digest, and the upstream addresses (`render.node_addresses()`).
- **agents.md:** arm64; pinned; idempotent; measured.

## Locked Decisions

- **L11** (above).
- **L2:** three nodes, one per zone.
- **L4:** Ansible owns the hosts.
- **L8:** the issuer (task 14).

## Files involved

- `ansible/roles/api_proxy/**` and its Molecule scenario.
- `config/*` and the schema (the proxy image).
- `render.py` (the node addresses to Ansible).
- `playbooks/bootstrap.yml`.
- The CI `nginx` job (the real config replaces the fixture).
- `ansible/README.md`.

## Acceptance Criteria

- **AC1:** `/etc/kubernetes/manifests/` holds a static-pod manifest: the pinned proxy image, `hostNetwork`, and the
  config mounted read-only from the host.
- **AC2:** the NGINX config is exactly L11's:
  - listen `127.0.0.1:7443`;
  - one upstream per node address from config, on 6443, each with `max_fails=1 fail_timeout=10s`;
  - `proxy_connect_timeout 2s`.
  - `nginx -t` passes with the pinned image.
- **AC3:** a config change restarts the pod.
- **AC4:** idempotent, with Molecule and lint.
- **AC5 (R50, offline half):** with one of three backends stopped, new connections through the proxy succeed, within
  10 s. [L] on real API servers.
- **AC6:** the CI `nginx` job checks the rendered config, not the fixture.

## Open Questions

- **OQ-T13-1:** the Molecule target with no kubelet. Render the manifest and the config, `nginx -t` in the pinned
  image, and run the proxy container itself against stand-in backends?
- **OQ-T13-2:** the image (`nginx` or `nginxinc/nginx-unprivileged`, alpine), its user and capabilities.
- **OQ-T13-3:** restart on config change (a config checksum annotation in the manifest?).
- **OQ-T13-4:** the pod's `priorityClassName`, resources, and liveness/readiness probes (what a stream proxy can
  probe).
- **OQ-T13-5:** the bootstrap order with task 14 (the manifest before `kubeadm init`), and what the first node's
  proxy does while two upstreams are absent.
- **OQ-T13-6:** stream timeouts beyond L11 (`proxy_timeout` for long-lived watches) and access logging.
