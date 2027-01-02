# infra · T14 · Phase 5 — Implementation

Commits 3eda4d9e (part 1), 41eee126 (part 2), and the phase-7 fix.

| Decision | Built | Where |
|---|---|---|
| D01 | kubeadm, kubelet, kubectl (dl.k8s.io v1.37.4), crictl v1.37.0 and Helm v3.22.2, each by sha256 per architecture in config. kubelet's unit and kubeadm's drop-in are upstream's v0.24.1 lines. `conntrack`, `socat`, `ethtool` from apt | `roles/kubeadm/tasks/main.yml`, `templates/kubelet.service.j2`, `10-kubeadm.conf.j2`; `versions.kubernetes_binaries`, `crictl`, `helm` |
| D02 | kubeadm v1beta4: endpoint 127.0.0.1:7443, certSANs, podSubnet, no kube-proxy, no taints, provider-id, issuer and JWKS URI, L2's timings, etcd imageTag and metrics, systemd cgroups, serving-certificate bootstrap | `templates/kubeadm.yaml.j2` |
| D03 | secretbox then identity, 0600; the key from SSM, generated once, never overwritten | `templates/encryption-config.yaml.j2`; `playbooks/cluster.yml` play 1 |
| D04 | The audit policy; rotation from `kubernetes.audit_log` | `templates/audit-policy.yaml.j2` |
| D05 | PodSecurity defaults from `kubernetes.pod_security_default` | `templates/admission-config.yaml.j2` |
| D06 | Init guarded by `admin.conf`; join one at a time, guarded by `kubelet.conf`; fresh 30-minute token and certificate key; the join file removed in `always` | `cluster.yml`, `templates/cluster/join.yaml.j2` |
| D07 | `helm install` the first time only, with the values read from the `infra-cni` HelmRelease | `gitops/infrastructure/cni/cilium.yaml`; `layers.yaml` `infra-cni` |
| D08 | Flux's pinned `install.yaml` (`versions.flux_install_sha256`), the four controllers the layers use; `platform-outputs`; GitRepository and Kustomization over HTTPS | `cluster.yml` last play, `templates/cluster/flux-sync.yaml.j2` |
| D09 | The kubelet-serving CSRs of this inventory's nodes approved; T15's CronJob applied; the issuer's documents uploaded when they differ | `cluster.yml` last play |
| D10 | Molecule `kubeadm`; `tools/kind-control-plane.sh`, CI job `control-plane` | as named |

**Also changed:**
- `tools/inventory.py` now gives `kubeadm_service_account_issuer` and `oidc_discovery_bucket`. The issuer is
  refused unless it is this environment's oidc-discovery bucket by its regional name. Four refusal cases were
  added to `test_t12_inventory.py`.
- `render.py`'s ansible target gained the new keys.
- `kind-base-layer.sh` drops `infra-cni`, since kind installs its own Cilium.
- `clusters/<env>/kustomization.yaml`'s comment now points at the sync template.

**Departures from the frozen brief, recorded:**
1. **D02, etcd metrics:** `http://0.0.0.0:2381`, not the node address. ClusterConfiguration is cluster-wide, so
   one value serves every member. The node security group admits only the group (L5). A per-node address needs
   kubeadm patches; not worth it for a metrics port.
2. **D08, Flux:** `install.yaml` also carries the image-automation controllers and source-watcher, which
   nothing here uses. The apply filters them out by label (`notin` also matches objects without the label).
   The result is the same four controllers the kind runs' `flux install` gives.
3. **C5, where `infra-cni` is listed:** in `layers.yaml` with the other layers, and dropped by
   `kind-base-layer.sh`, the way `infra-storage` already is. C5 had it outside the layer list. The effect is the
   same, and the layer tests read one list.
4. **D07, Helm:** Helm joins the role, with its own pin. D07 named `helm upgrade --install`; it is `helm install`
   when the release is absent, because Flux owns the upgrades (L4).
