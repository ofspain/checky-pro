# infra · T13 · Phase 0 — Repository Understanding

## 1. Architecture summary

- **L11:** each node runs a static-pod NGINX stream proxy on `127.0.0.1:7443`, forwarding to all three API servers.
  It sets `proxy_connect_timeout 2s` and `max_fails=1 fail_timeout=10s` explicitly, since the defaults wait 60 s
  on a dead backend (R50).
  - Kubelets and in-cluster clients use it.
  - kubeadm's `controlPlaneEndpoint` is that address, and the API server certificates carry every node address and
    `127.0.0.1` (task 14).
  - Operators reach the API through an SSM port-forward.
- **R50 [L]:** when one API server stops, every node's proxy sends new connections to a live one within 10 s.
- **R14:** 7443 is one of the ports that must be unreachable from outside. Binding to `127.0.0.1` keeps it off
  every interface but loopback.
- **Design §5 budget:** the API proxy shares a 450 MiB per-node line with Cilium, the EBS CSI node, Vector and the
  node exporter.

## 2. Existing code this task touches

| Exists | Role |
|---|---|
| `tools/tests/fixtures/nginx/{good,bad}-stream.conf` and the CI `nginx` job | T02's stand-in: `nginx -t` on a fixture "until T13 renders the API proxy config" |
| `NGINX_IMAGE` in `tools/ci-versions.env` | nginx 1.30.9 stable-alpine by digest, for syntax checks only. Its comment: "T13 pins the API proxy's own image in config" |
| T12's `baseline` and `containerd` roles; the Molecule platform; `bin/toolbox` | the pattern this role follows |
| `render.node_addresses()` (T9 D05) | the three fixed node addresses: the proxy's upstreams. Today they reach the cdk target only (`nodes.private_addresses`), not Ansible |
| `playbooks/bootstrap.yml` | task 14 adds kubeadm; the proxy's manifest must exist before `kubeadm init` |

## 3. Established patterns

- Config first, pinned by digest.
- Molecule with checks and named breaches.
- Mutation rows in fresh copies of `HEAD`.
- Measure before writing.

## 4. Known gaps / unknowns

- **Bootstrap order.** The static pod needs kubelet (task 14), and `kubeadm init` with `controlPlaneEndpoint
  127.0.0.1:7443` needs the proxy up as the API server starts. The manifest must sit in
  `/etc/kubernetes/manifests/` before init.
- **How Molecule tests a static pod without a kubelet.**
- **How R50's 10 s can be shown offline.**
- **How a config change restarts a static pod.** It cannot use a ConfigMap, and kubelet does not watch a
  hostPath file.
- **The image:** stock nginx or an unprivileged variant, its pin, and its user.
- **Probes, priority and resources** for a pod that must outlive everything else on the node.
