# infra · T14 · Phase 6 — Test plan (lean, owner 2026-12-30)

| AC | Test | Kind |
|---|---|---|
| AC3 | kind `control-plane`: a new Secret in etcd begins `k8s:enc:secretbox:v1:key1` and its value is absent from etcd's bytes; it reads back through the API | behavioural |
| AC4 | kind `control-plane`: a Secret create and get and a ConfigMap create are each logged at Metadata with no body; no lease, no Event, no RequestReceived; the Secret's value is not in the log. The idle growth and the lease writes left out are measured | behavioural, measure |
| AC5 | kind `control-plane`: a privileged pod in a namespace with no labels is refused by PodSecurity baseline | behavioural |
| AC1, AC2 (config) | Molecule `kubeadm`: the pinned versions; kubelet enabled with its drop-in; the key and kubeadm's config 0600; kubeadm's config matches config (endpoint, pod CIDR, SANs, issuer, encryption and audit paths, no taint, no kube-proxy, provider-id); `kubeadm config validate` | file |
| AC9 (role) | Molecule: a second converge changes nothing | idempotence |
| AC2 (inventory) | `test_t12_inventory`: the issuer refused if missing, prod's, another region's, or another bucket's | unit |
| AC1, AC2, AC6-AC8, AC9 (playbook) | **[L]** on rehearsal (C1): init and join, Cilium's adoption, Flux's sync, STS against the documents, a rerun's recap | live |

**The kind stage reads its inputs from the role:**
- the three files are the role's templates, rendered from the rehearsal group_vars;
- the API server's argument values and mount paths are parsed from `kubeadm.yaml.j2` and the role's vars.

The expected values (`k8s:enc:secretbox:v1:key1`, Metadata, `violates PodSecurity "baseline`) are typed in the
script.

**Probe (one):** remove the Secrets rule from the audit policy; the stage must fail on the Secret get.
