# infra · T15 · Phase 9 — Review Resolution

Each finding was checked against the source. Fixes: commit 9ae9705e. Molecule passes from scratch: 15 breaches caught,
5 buckets refused, the member guard refused a wrong address, and the rehearsal passes.

| ID | Sev | Decision | Reason / change |
|---|---|---|---|
| IR01 | High (Kimi); in fact a test-maintenance issue | **Accept** | The check compares with render's `data_etcd_snapshots_schedule`. render's derivation has its own typed tests (`tools/tests/test_t15_render.py`), so the expectation still does not come from the role. The every-minute breach still fails it |
| IR02 | Medium | **Accept** (closes SR1 and row R5) | The rehearsal runs the playbook's `guard.yml` with one wrong node address, and requires the guard to be the task that fails |
| IR03 | Medium | **Accept, as one-shot** | The playbook's header and the README call it one-shot. Before touching anything it refuses if `/var/lib/etcd-restore/data` or `manifests-stopped/` exists, and names them. The README says how to put a node right by hand. Making each move resumable was not done: a restore is a supervised one-off, and a half-applied automatic resume is the riskier failure |
| IR04 | Medium | **Accept** | `fetch.yml` asserts at least one `etcd-snapshot-*.db` key before choosing, with "no etcd snapshots in s3://<bucket>" |
| IR05 | Low | **Reject** | A snapshot is tens of MB, not GB; the nodes have no S3 client, and fetching through `ctr` adds a second path. Recorded in the README |
| IR06 | Low | **Accept, as a note** | Added to the README's [L] list: kubelet enforces `sizeLimit`, the rehearsal does not |
| IR07 | Low | **No change** | Already recorded (SR8): kubeadm's client key is root's 0600 |
| IR08 | Low | **Reject** | `drills/` holds *recorded live results* (agents.md). They are written when task 26 runs them; an empty file now would claim nothing. The [L] list is in the README, as for T12 and T13 |
| IR09 | Low | **Reject** | Tens of MB of etcd data against the nodes' root volumes; recorded |
| IR10 | Low | **Reject** | `etcdutl snapshot restore` checks the snapshot's own integrity hash unless given `--skip-hash-check` (its help, 3.7.0), end to end from `snapshot save` |
