# infra · T14 · Phase 0 — Repository Understanding

## Architecture summary
- Ansible owns the hosts (L4), over SSM. Roles live in `ansible/roles/`, each with Molecule. Variables come from
  `generated/<env>/group_vars/all.yml`, rendered from config. `playbooks/bootstrap.yml` runs baseline, containerd,
  api_proxy and etcd_snapshot today.
- Three nodes, each a control-plane node (L2). kubelets and in-cluster clients reach the API through each node's
  static-pod proxy on `127.0.0.1:7443` (L11, T13).
- The cluster is its own OIDC issuer at the public S3 bucket `oidc-discovery`. CDK output `ServiceAccountIssuer`;
  `data.oidc_discovery_objects` names the two public objects.
- Flux (T17) reconciles `gitops/clusters/<env>/`. Every layer reads `platform-values` (rendered) and
  `platform-outputs`, which `tools/inventory.py` writes from the deploy.

## Handoffs to task 14, as the earlier tasks left them
- **T12:** the Kubernetes packages are blacklisted from unattended upgrades. Container log rotation is kubelet's.
- **T13:** the proxy's manifest is in kubelet's static-pod directory before `kubeadm init`.
- **T15:**
  - apply the etcd snapshot CronJob after init;
  - run etcd at `versions.etcd_image` (3.7.0-0, the image kubeadm 1.37.4 uses).
- **T17 (`gitops/README.md:41-46`):**
  - install Cilium (`versions.base_charts.cilium`) and Flux (`versions.flux`), then bootstrap from
    `clusters/<env>/`;
  - apply `platform-outputs`;
  - kubelet `--provider-id aws:///<zone>/<instance-id>`;
  - `serverTLSBootstrap`.
- **T19:** kubeadm's `podSubnet` and Cilium's IPAM use `network.pod_cidr`.
- **T23:**
  - the audit log at `/var/log/kubernetes/audit/audit.log` (Vector reads it);
  - etcd's `listen-metrics-urls` on the node address, port 2381;
  - signed kubelet serving certificates (IR03);
  - the audit volume (OQ-T23-2).

## Testing conventions
- Molecule per role (a second converge changes nothing), with checks and a break/restore verify.
- `tools/kind-base-layer.sh` for cluster behaviour in kind, run in CI.
- The lean rule applies.

## Unknowns
- **Which audit events R23's "every write" meant to include.** Lease renewals and Events are writes, several per
  second in total. I do not know their volume until it is measured.
- **How the kubelets' serving certificates are re-approved at renewal.** No approver exists in the tree.
