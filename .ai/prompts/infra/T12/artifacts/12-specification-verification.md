# infra · T12 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

Commit 26a90904.

| Gap | Verdict | Reason / change |
|---|---|---|
| T01 the missing-directory test is absent | **Rejected: false** | Read before 1d2b1572. `inventory.py:89` calls `os.makedirs`, and `CliTest.test_it_writes_into_a_directory_that_does_not_exist_yet` exists; row I9 killed it |
| T02 7 methods, not 8 | **Rejected: false** | 4 + 1 + 3 = 8 methods on HEAD. The manifest now says "test methods" |
| T03 no mutation harness | **Rejected as stated** | The rows are manual fault injection in fresh copies of `HEAD`, with controls. Each row's mutation and killing case is in `06-implementation-notes.md`. Nothing claims CI runs them |
| T04 no short-account-id case | **Accepted** | A subtest. Row I10 (removing `{12}`) is killed by it |
| T05 sed-reversal restores | **Accepted** | Both unattended-upgrades breaches copy the file first and restore the copy. The baseline scenario was rerun: 8/8 actions, all 11 breaches caught by their named checks. Lint is clean |

## Traceability

| Requirement | Implemented | Evidence | Tests |
|---|---|---|---|
| Task 12: unattended security updates without automatic reboot (AC1) | Yes | `baseline/tasks/updates.yml` | the updates check, 3 breaches, rows B2/B3/B9 |
| R34: chrony against the Amazon Time Sync Service (AC2) | Yes. **The alert is task 23's**; its input is written here | `time.yml`, `chrony.conf.j2`, metrics timer | 2 checks, 4 breaches, rows B1/B6/B11. **[L]:** synchronised, offset under 100 ms, B8's field |
| Kernel modules and sysctls (AC3) | Yes (`ip_forward` and `overlay`, measured) | `kernel.yml` | 2 checks, 3 breaches, rows B4b/B10. **[L]:** modprobe |
| Swap off (AC4) | Yes | `swap.yml` | check, breach, row B5. **[L]:** real swapoff |
| containerd with the systemd cgroup driver (AC5) | Yes | `containerd` role | 5 checks, 6 breaches, rows C1–C6 |
| Log rotation (AC6, amended to journald) | Yes; container logs are kubelet's (task 14) | `journald.yml` | check, breach, row B7 |
| Molecule, idempotent, lint (AC7) | Yes | both scenarios; lint 0 | idempotence step; row B10 |
| The inventory from stack outputs (AC8) | Yes | `tools/inventory.py`, `SsmTransferBucketName` | 8 methods, rows I1–I10 |
| R35: values from config | Yes | `versions.*`, `hosts.*` | render `--check`; check_literals, widened |

## Principal-engineer answers

1. **Complete?** Yes, for everything that can be shown offline.
2. **Every acceptance criterion?** AC1–AC8, with the [L] items in `ansible/README.md`.
3. **LOCKED decisions?** None violated (L1, L2, L4, L10).
4. **Remaining risks:**
   - Nothing has run on a real node yet (task 11/14).
   - The first amd64 CI run of both scenarios.
   - Whether a pod sandbox needs the CNI `loopback` plugin beside Cilium's.
