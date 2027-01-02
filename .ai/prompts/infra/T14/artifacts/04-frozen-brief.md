# infra · T14 · Phase 4 — Frozen Brief

Frozen on the recommended defaults (owner rule), with phase 3's changes. OQ-T14-1/2/3 frozen at (a).

| # | Decision |
|---|---|
| D01 | Role `kubeadm`: kubeadm, kubelet and kubectl from `dl.k8s.io` and crictl from its release, each checked against a sha256 in config per architecture. The kubelet unit and kubeadm's drop-in come from kubernetes/release at a pinned tag, by sha256. `conntrack` comes from apt. |
| D02 | `/etc/kubernetes/kubeadm.yaml` (v1beta4), rendered per node: `controlPlaneEndpoint` 127.0.0.1:7443; certSANs = every node address and 127.0.0.1; `podSubnet` = `network.pod_cidr`; kube-proxy skipped; the taint list empty; `provider-id`; the issuer and JWKS URI; L2's two timings; etcd `listen-metrics-urls` on the node address :2381 and `imageTag` from `versions.etcd_image`; KubeletConfiguration `cgroupDriver: systemd`, `serverTLSBootstrap: true`. |
| D03 | `/etc/kubernetes/encryption/config.yaml` (0600): `secretbox` with the SSM key, then `identity` (C2, C3). |
| D04 | `/etc/kubernetes/audit/policy.yaml` (OQ-T14-1 (a)): `None` for leases, Events, node and pod status updates by nodes, and read-only requests other than Secrets; `Metadata` for Secrets (every verb) and every other write; stage `RequestReceived` omitted. The log goes to `/var/log/kubernetes/audit/audit.log`, with its rotation from config. |
| D05 | `/etc/kubernetes/admission/config.yaml`: PodSecurity defaults enforce `baseline`, audit and warn `restricted`; `kube-system` exempt. |
| D06 | Init on the first node with `--upload-certs`; join the others as control-plane with a fresh token and certificate key (`no_log`). Guards as C8. |
| D07 | `playbooks/cluster.yml`, from the first node: Cilium by `helm upgrade --install` with values rendered from config (`kubeProxyReplacement`, `k8sServiceHost` 127.0.0.1, `k8sServicePort` 7443, WireGuard, Hubble relay off, `ipam.operator.clusterPoolIPv4PodCIDRList` = `pod_cidr`); the same values in the `infra-cni` layer's HelmRelease (C5). |
| D08 | Flux: its pinned `install.yaml` (sha256 in config); a GitRepository for `github.repository` / `github.branch` over HTTPS; a Kustomization for `./infra/platform/gitops/clusters/<env>`; then `platform-outputs.yaml` from `inventory.py` (OQ-T14-2). |
| D09 | The OIDC documents are uploaded from the control machine when they differ (C7). The etcd CronJob (T15) is applied. The nodes' kubelet-serving CSRs are approved (OQ-T14-3; FU-T14-1). |
| D10 | Tests (lean): Molecule `kubeadm` (binaries, files, `kubeadm config validate`, idempotence); kind stage `control-plane` (encryption in etcd, the audit log's contents and volume, the Pod Security default). |
