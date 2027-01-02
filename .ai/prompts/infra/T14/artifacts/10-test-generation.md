# infra · T14 · Phase 10 — Test generation

| Test | File | Result |
|---|---|---|
| Molecule `kubeadm` | `ansible/roles/kubeadm/molecule/default/{converge,verify}.yml` | converge, idempotence, verify: all Successful (laptop, 4th run, with Helm) |
| kind `control-plane` | `tools/kind-control-plane.sh`; CI job `control-plane` | laptop PASS (below) |
| Inventory issuer | `tools/tests/test_t12_inventory.py` (expected dict + 4 refusal cases) | tools suite 203 passed, 9 skipped |

**The laptop kind run** (`kind2.log`), one node, `kindest/node:v1.37.0`:
```
ok: stored as k8s:enc:secretbox:v1:key1, its value not in etcd's bytes
ok: it reads back through the API
ok: create secrets/t14-sealed logged at Metadata, with no body
ok: get secrets/t14-sealed logged at Metadata, with no body
ok: create configmaps/t14-write logged at Metadata, with no body
ok: no leases logged
ok: no events logged
ok: refused by PodSecurity baseline, the cluster default
measure: audit log 0 bytes/s idle, 0.0 MiB/day (one node, kind)
measure: lease writes left out: 1.20/s, 103680 a day
PASS
```

**The probe:** with the Secrets rule removed from `audit-policy.yaml.j2`, the stage exits 1:
`missing or not at Metadata: get secrets/t14-sealed`, then `FAIL: the audit log does not say what R23 needs`.
The template was restored from a copy (`git diff` empty).

**Inputs read from the role, not retyped:** the three templates, rendered with the rehearsal group_vars; the
API server's four path arguments, parsed from `kubeadm.yaml.j2`; the rotation values, read from group_vars.
