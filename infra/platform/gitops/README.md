# GitOps (Flux)

Everything inside the cluster after bootstrap (spec/infra L4, L14). `clusters/<env>/` is each environment's Flux
entry (T17). `infrastructure/` holds the platform layers: Cilium, EBS CSI, cert-manager, ESO, pod identity, the
gateway, cloudflared, CNPG, Strimzi and observability (T17–T23). `apps/` holds the services and the two static
sites (T22). Values come from the generated `platform-values` ConfigMap through `postBuild.substituteFrom`.
Versions are never typed here (`tools/check_literals.py`).

## The base layer (T17)

`infrastructure/layers/layers.yaml` holds one Flux `Kustomization` per layer (L14):

| Layer | Contents | Depends on |
|---|---|---|
| `infra-base` | cert-manager, metrics-server, the namespaces | — |
| `infra-identity` | the pod-identity webhook | base |
| `infra-secrets` | External Secrets Operator | identity |
| `infra-secret-store` | the SSM `ClusterSecretStore` | secrets |
| `infra-storage` | the EBS CSI driver and the `gp3` StorageClass | base |

**Where the values come from:**
- `platform-values`: render.py, from config.
- `platform-outputs`: `tools/inventory.py`, from the deploy outputs (the platform key's ARN and the account). It is
  not committed, and task 14 applies it.

**Every namespace created here** is Pod Security `restricted` and default-denies ingress and egress. The operators'
namespaces allow exactly their own connections, as Cilium policies.

**`kube-system` and `flux-system` are not default-denied here** (Kimi T17-IR01). Their components (CoreDNS, Cilium,
the EBS node plugin, metrics-server, Flux's controllers) are installed by task 14 and this layer. Denying them needs
per-component allows that task 14 owns, and a wrong one stops the cluster. Flux's install brings its own
policies. **Open for the owner:** whether R18's "every namespace" includes these two.

**R17:** a cluster-wide Cilium policy (`base/imds-deny.yaml`) denies every pod egress to 169.254.169.254.

**The EBS CSI controller runs on the host network, by design** (L8; Kimi T17-IR03 asked):
- the node role holds the EBS actions, and IMDSv2 at hop limit 1 answers only the host network;
- the price is that the controller shares the node's network namespace and is outside Cilium's pod policies;
- its two copies must sit on different nodes (required anti-affinity), or their ports clash.

**Task 14 must:**
- install Cilium (`versions.base_charts.cilium`) and Flux (`versions.flux`), then bootstrap from
  `clusters/<env>/`;
- apply `platform-outputs`;
- set each kubelet's `--provider-id` to `aws:///<zone>/<instance-id>` (the EBS node plugin reads it);
- set `serverTLSBootstrap` (metrics-server verifies the kubelets' certificates).

**Tested:** `tools/kind-base-layer.sh` (CI job `base-layer`) reconciles every layer but storage in kind with
Cilium, then checks four things:
- Pod Security refuses a privileged pod;
- the default deny refuses a connection, and a policy then allows it;
- the webhook injects a pod's role, token and region;
- ESO's controller has its role.

**[L], on the rehearsal environment:**
- EBS volumes, encrypted with the platform key and retained;
- the EBS controller's use of IMDS;
- ESO reading SSM with real STS credentials;
- metrics-server against signed kubelet certificates;
- the operators' allows under real traffic.
