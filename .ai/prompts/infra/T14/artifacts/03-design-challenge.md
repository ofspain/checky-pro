# infra · T14 · Phase 3 — Design Challenge

Self-produced (owner, 2026-12-30).

| # | Challenge | Verdict |
|---|---|---|
| C1 | **Full init/join in Molecule containers** would be the real test, but three kubeadm nodes in Docker need kind's node tweaks and more memory than this Mac has | **Accept the split.** Molecule proves the role's files and the rendered config (`kubeadm config validate`). kind proves the same API server files behave. The three-node init and join are [L] on rehearsal, as tasks.md marks task 14 |
| C2 | **The encryption key must be identical on all three nodes** and survive a rebuild | **Accept.** Generated once into SSM `<path>kubernetes/secrets-encryption-key` (the `platform-passwords.py` pattern: never overwritten), then read by the playbook with `no_log` and written 0600 on each node |
| C3 | **`secretbox` vs `aescbc`.** Kubernetes' docs rate aescbc weaker (padding-oracle risk) and recommend secretbox or KMS among local providers | **Accept:** `secretbox` first, with `identity` last so a key change can be rolled |
| C4 | **kubeadm cannot pin etcd by digest** (imageTag only) | **Accept, recorded.** `etcd.local.imageTag` = the config's tag (3.7.0-0). The digest stays in config for T15's job |
| C5 | **Cilium handover to Flux:** a HelmRelease in the base layer would change CI's kind runs, which install Cilium with kind's values | **Accept:** the HelmRelease lives in its own layer, `infra-cni`, listed only in `clusters/<env>/`, not in the kind tree's layer list. Its values come from config, the same file the playbook's `helm install` uses |
| C6 | **Kubelet serving CSRs** (OQ-T14-3) | Frozen (a) |
| C7 | **The OIDC documents:** the API server serves them (`/.well-known/openid-configuration`, `/openid/v1/jwks`). They are fetched with `kubectl get --raw` and uploaded by the operator's AWS credentials from the control machine, not by a node (the node role has no write on that bucket, L8) | **Accept** |
| C8 | **Idempotence of init and join:** `kubeadm init` is not idempotent | **Accept:** guarded by `/etc/kubernetes/admin.conf` (init) and `/etc/kubernetes/kubelet.conf` (join). Config drift after init is task 16's upgrade path, not a re-init |
| C9 | **Flux bootstrap** (OQ-T14-2) | Frozen (a). The repository and branch come from `github.repository` and `github.branch` |
| C10 | **crictl and conntrack:** kubeadm's preflight requires crictl, and with kube-proxy replaced, conntrack's need is to be measured | **Measure** in Molecule: `kubeadm init phase preflight` is not runnable in a container, so the role installs crictl (checksummed) and `conntrack` (apt) as kubeadm's install page lists |
