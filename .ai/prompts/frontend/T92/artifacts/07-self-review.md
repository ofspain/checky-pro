<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T92 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the fifty-sixth copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T91's). Every anchor was asserted to match exactly once; two first drafts did not, and were widened
before any run (rows 18-19: the `KEYS` entry's closing lines; row 27: the generation check occurs three times, so the
anchor includes `finish`'s preceding line).

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 25: canary (1), 21 killable (2-22), 3 predicted equivalents (23-25) | baseline 0 / 3089; canary **killed**; **21 / 21 killed own**; 23-25 **survived as predicted**; 0 broken; 0 disagreements |
| 2 (`…-row26.txt`, `…-row27.txt`) | 26, 27 | **both killed own**, each by exactly the cases it targets |

Equivalents:
- **23**: the field gated on Assign template alone.
- **24**: Remove template riding on Assign template's gate. Both gates are `!== 'DELETED'` today, so neither change is
  observable. They are kept so a future divergence is recorded, not missed (Kimi 2.5; T90's lesson).
- **25**: Cancel uses Assign template's key, which carries the same word.

## 2 · Per-case audit (canary excluded)

**27 / 28** cases are killed by a non-canary row. The exception is `still records T92 in tasks.md`, a static record.

Pass 2 exists because of this audit. Two groups were killed **only** by rows that break Remove template outright
(4 not offered, 6 wrong step, 8-10 wrong field/method/path):
- **The five AC5 refusals**: now each killed by row 26 (the sendable check skipped for this action).
- **Supersession**: now killed by row 27 (the generation check skipped for this action). Nothing else kills it.

Read for passing-for-the-wrong-reason:

| Case | Why it measures its claim |
|---|---|
| AC2 "the field as it is now" | an Assign template step for OLDNAME is opened and cancelled first; the Remove step must name AUDITORS and nothing OLDNAME (Kimi 2.8) |
| AC2 Enter | the Assign template message must be present; row 7 is its only killer |
| AC3 "a role also held directly survives" | asserts the SECOND read happened (2 reads) and the row shows its answer |
| AC4 409 | one read: a 409 is `conflict`, which does not re-read (05's correction to the freeze) |
| "no key leaks" | killed only by the outright-break rows; a catch-all over rendered copy, as in T89-T91, and not separately targeted |

## 3 · Review of the code

- The template field's gate is now `assignRoleTemplate || removeRoleTemplate`, and each button asks its own (D2).
- `forTemplate` names both template actions; a third template action would have to be added there too. Not lifted into
  a helper: two names, one site.
- No module-scope mutable state (FU-T39-1); no token claim (R20).

## 4 · Gates

Named **28 / 28**; whole **3089 / 3089**, 76 files; `tsc` 0; `oxlint` 0.
