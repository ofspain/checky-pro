# infra · T15 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

Built per the owner's direction of 2026-12-30: the deliverable plus real behavioural tests, with no further breaches,
corruption stand-ins or mutation rows by default.

| Gap | Verdict | Reason / change |
|---|---|---|
| TR01 the deadlines are typed | **Accepted** | Compared with `data_etcd_snapshots_starting_deadline_s` and `active_deadline_s`. render passes them through unchanged (not derived), so no render test is needed |
| TR02, TR03, TR09 more breaches (deadlines, placement, pod security, the `/tmp` volume) | **Rejected** | The positive checks assert each of these values exactly. A breach only proves an exact-equality check can fail. Owner's direction |
| TR04 no empty-bucket or missing-key test | **Missing key accepted; empty bucket not built** | The rehearsal asks `fetch.yml` for a key that is not there and requires its own "not in the bucket" check to refuse. The empty-bucket assert (IR04) is a one-line length check; testing it needs a second bucket |
| TR05 resumability | **Rejected** | The restore is one-shot by design (IR03). Its refusal of leftovers is on the README's [L] list with the rest of the node steps |
| TR06, TR07 corrupt copies and objects | **Rejected** | The node copy is a sha256 equality, and `etcdutl snapshot restore` checks the snapshot's own hash (IR10). Simulating corruption is scaffolding |
| TR08 the remaining mutation rows | **Rejected** | Stopped by the owner, 2026-12-30. 11 of 12 had run; R5's survivor is now covered (IR02) |
| TR10 the two bucket checks differ | **No change; ownership recorded** | `inventory.py` owns the exact name (this environment's, with a 12-digit account). The role's guard only stops a malformed value reaching the manifest |
| TR11 the API server's restart is not rehearsed | **Already [L]** | README |
| TR12 S3 metadata checksum | **Rejected** (IR10) | |

**Checks after the fixes:** Molecule from scratch, lint clean.
- 15 breaches, each caught by its named check;
- 5 buckets refused;
- the member guard refused a wrong address;
- `fetch.yml` refused a missing key;
- the restore rehearsal passed.

## Traceability

| Requirement | Implemented | Evidence | Tests |
|---|---|---|---|
| R10: a snapshot at least hourly (AC1) | Yes | `roles/etcd_snapshot`, the CronJob; render's schedule | the checks and breaches; `test_t15_render.py`; the rehearsal's two runs. **[L]:** the first hourly object |
| R10: kept 7 days (AC2) | Yes | the data stack's `expire` rule | `test_t15_etcd_snapshots.py`. **[L]:** the expiry acts |
| The restore playbook (AC3) | Yes | `restore-etcd.yml` and `restore-etcd/*` | the rehearsal: fetch, members, guard (accept and refuse), missing key, restore, swap, health |
| Rehearsed (AC4) | Offline, yes; live is [L] | `verify.yml` | task 26 (R45) |
| Idempotent, Molecule, lint (AC5) | Yes, for the role; the restore is one-shot by design | the scenario | the idempotence step |
| R35: values from config or outputs (AC6) | Yes | `versions.*`, `data.etcd_snapshots.*`, `EtcdSnapshotsBucketName` | `check_literals`, render `--check`, the inventory tests |

## Principal-engineer answers

1. **Complete?** Yes, for everything that can be shown offline.
2. **Every acceptance criterion?** AC1–AC6, with the [L] items in `ansible/README.md`.
3. **LOCKED decisions?** None violated (L1, L4, L6, L8).
4. **Remaining risks:**
   - the `ctr`, `crictl` and `kubectl` steps on real nodes;
   - kubeadm's etcd image must be pinned to `versions.etcd_image` (task 14);
   - the first CI run of the rehearsal.
