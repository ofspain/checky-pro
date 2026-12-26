# infra · S02 · Phase 9 — Review Resolution

Kimi's 15 findings (08-independent-review.md), each checked against the source. All changes are in
`infra/platform/spikes/s2-data/`; they are measured in run 8 (phase 10).

| ID | Verdict | Resolution |
|---|---|---|
| R01 leader lookup unguarded | **Accepted** | retried 5×; a PASS/FAIL check that the leader is known; the victim is named from it (no default); after the kill, a check that leadership moved off it |
| R02 producer not on the victim | **Accepted, other fix** | `spike.loss` now has **one** partition (RF 3, min ISR 2), so every send goes to the leader that is killed; producer leader errors are counted as proof |
| R03 AC1 degraded write | **Accepted** | split: "no cancelled sync wait" and "row id −1 present" |
| R04 empty `max()` | **Accepted** | guarded with a clear message |
| R05 `acks=all` not checked | **Accepted; evidence was stale** | the code sets `acks=all` explicitly (frozen brief §2; phase 0 predates that reading). Now asserted from payment's own config dump: run 7 logged `acks = -1` |
| R06 consume-side ACLs | **Accepted** | payment refused reading `auth.*`, auth refused reading `payments.*`, payment allowed `chain.tx.seen` as its group |
| R07 tags not digests | **Accepted** | LocalStack, Flyway and the Kafka image pinned by digest in `versions.env` (from run 7's `pins.txt` and the local repo digest) |
| R08 default 3600m | **Accepted** | default 6500m; the comment says to stop the local stack |
| R09 truncated cache | **Accepted** | download to `.part`, then rename |
| R10 dead patch file | **Accepted** | deleted (it was a stub I created and never used) |
| R11 stale images | **Accepted** | images tagged `asbuilt-<sha>` / `fix-<sha>` |
| R12 verify-full | **Accepted, measured instead of decided** | payment's `DB_URL` now uses `sslmode=verify-full&sslrootcert=/pg-ca/ca.crt` with CNPG's CA mounted (the setting stays an env var; only the certificate is a file). Checks: psql verify-full succeeds with that CA and is refused with the system store |
| R13 client pod probe | **Rejected** | the pod mounts the three credential Secrets and cannot start without them; the properties files are rewritten before every use (`KCP`), so "Ready but unusable" has no window that matters |
| R14 plaintext refused | **Accepted** | TCP check: 9092 closed, 9093 open. (Not a PLAINTEXT producer to 9093: as AC6a showed, that client can OOM-kill its pod) |
| R15 shrink ignored | **Accepted** | asserted: `instances 1`, no `synchronous` |
