# infra · T14 · Phase 12 — Specification verification

CI run 29 (53306615109, commit 41eee126): all 13 jobs green, `control-plane` included. Its notice, with a 300 s
idle window, matches the laptop:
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
```
Run 28 (part 1) failed only at config's "rendered files match the config": the two literal files were left out of
3eda4d9e (S9). They went in with 41eee126.

| AC | Requirement | Evidence | Verdict |
|---|---|---|---|
| AC1 | init, join two control-plane nodes, untainted | `cluster.yml` plays 3-4; `taints: []` in both configs; Molecule checks the rendered InitConfiguration | **Built; [L]** |
| AC2 | the OIDC issuer; the documents published | the issuer and JWKS URI from the inventory, which refuses any other bucket (4 cases); upload when different | **Built; [L]** (STS accepting a token) |
| AC3 | Secret encryption (L13) | kind: sealed by secretbox in etcd, value absent, reads back | **PASS** |
| AC4 | the audit policy (R23) | kind: Secret create and get and a write at Metadata, no body; leases and Events out. Volume measured idle | **PASS**; three-node volume [L] |
| AC5 | Pod Security defaults | kind: an unlabelled namespace refuses a privileged pod under baseline | **PASS** |
| AC6 | Cilium per L10, handed to Flux | values in one place (`cni/cilium.yaml`), read by the playbook; `infra-cni` owns it after | **Built; [L]** (WireGuard, adoption) |
| AC7 | Flux from `clusters/<env>/`; platform-outputs | pinned `install.yaml` by sha256, four controllers; sync objects; outputs applied | **Built; [L]** |
| AC8 | the handoffs | T15 CronJob applied and etcd's image tag from its config; T17's provider-id and serving certificates; T19's pod CIDR; T23's etcd metrics on :2381 and the audit log path | **Built; [L]** |
| AC9 | a second run changes nothing | Molecule idempotence for the role; the playbook's guards (D06, S4) | **Role PASS; playbook [L]** |

**LOCKED decisions:**
- L2 (no taints, the two timings): kept.
- L4 (Ansible installs only the CNI and Flux): kept.
- L8 (the issuer): kept.
- L10 (Cilium with kube-proxy replacement and WireGuard): kept.
- L11 (127.0.0.1:7443): kept.
- L13 (the key in SSM, SecureString under the platform key): kept.

Four departures are recorded in phase 5; none touches a LOCKED decision.

**Verdict: PASS.** What runs without AWS is built and tested. The live items are [L], as tasks.md marks task 14
("live, rehearsal"), and wait for T11.
