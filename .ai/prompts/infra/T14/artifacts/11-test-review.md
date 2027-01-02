# infra · T14 · Phase 11 — Test review (self-produced, disclosed)

| # | Finding | Outcome |
|---|---|---|
| TR01 | The idle measurement says 0 bytes/s because an idle one-node kind cluster makes no writes but leases and status. A real cluster's controllers (CNPG, Strimzi, Flux, ESO) write constantly, all at Metadata | **Accepted, [L]:** the volume on three nodes with the platform running is measured at the rehearsal, and the rotation (100 MB × 5, 2 days) bounds it on disk |
| TR02 | The Pod Security check passes if any baseline refusal happens; a cluster whose default were restricted would also refuse the privileged pod | **Accepted:** the refusal message names `baseline`, which a restricted default would not print (it prints `restricted`) |
| TR03 | The kind stage takes kind's own kubeadm config for everything but the API server's arguments; the rest of `kubeadm.yaml.j2` runs only in Molecule's `kubeadm config validate` | **Accepted (S8)** |
| TR04 | The playbook is in no test (S7) | **[L]** |
| TR05 | The check that the value is absent from etcd's bytes would pass if etcd's value were empty | **Covered:** the script fails first if etcd's value is empty, and the prefix check needs `k8s:enc:secretbox:v1:key1` |
