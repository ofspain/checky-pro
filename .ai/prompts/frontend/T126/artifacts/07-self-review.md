<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T126 · Phase 7 — Self-review and mutation

## 1 · Runs

`07-mutation-harness.py` is the 88th copy of the machinery, byte-identical to T125's from `def as_tuple` on. It mutates
the screen and the stream reader (row 13). The baseline is 3892/3892.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 1-11 | **8/10 killed.** Row 6 survived because it is **equivalent**. Row 11 scored **exit 1, 0 failed**: vitest reported the unhandled rejection, but no case failed |
| 2 (`07-mutation-harness-pass2-only.py`) | 11 | **killed** once its case listened for unhandled rejections (probed by hand first) |
| 3 (`07-mutation-harness-pass3-only.py`) | 7 (re-run), 12, 13 | **3/3 killed**. Row 12 showed that the 1 s case **could not fail** |
| 4 (`07-mutation-harness-pass4-only.py`) | 14 | **killed** once the 1 s case backs off first |
| by hand | the `tasks.md` record | **killed**, restored with `git checkout` |

## 2 · What the audit caught

- **An equivalent line, removed from production (row 6).** Clearing `afterRenewal` in `onOpen` changed nothing. A
  stream that opened can end only `dropped` or `aborted`, never `unauthorized`, and a drop's backoff clears the flag.
  **This removes frozen D2**, recorded here and in the code comment.
- **An unmeasured swallow (row 11).** Without `() => undefined`, the rejected renewal is unhandled. Vitest exits 1, but
  the harness counts failed cases. The AC3 case now listens on `process` for `unhandledRejection` and asserts none.
- **A case that could not fail (rows 12, 14).** "A later drop starts at 1 s" had nothing advancing the schedule before
  the renewal, so neither row could move it. It now backs off twice first; row 14 (a good reopen does not reset)
  kills it.
- **Two cases reached only by REACHED:** the URL case (now rows 12 and 13) and the renew-again case (row 7, re-run now
  that `onOpen` no longer masks it).

## 3 · Per-case audit (canary excluded)

**9/10 from the harness, each on its own assertion, and 10/10 with the record.** All 13 non-equivalent regular rows are
killed.

## 4 · Self-review

- **Renewal goes through the tab's boundary:** one per tab, shared with list 401s (row 2).
- **The seam is untouched.** Production still always rejects, and the rejection is handled (row 11).
- **No tight loop:** at most one renewal per backoff step (rows 5, 7).
- **The token is never in a URL**, on any open, including after a renewal (row 13).
- **A 401 is a drop for T125's catch-up (row 9)**, and "Reconnecting…" shows while renewing (row 10).
