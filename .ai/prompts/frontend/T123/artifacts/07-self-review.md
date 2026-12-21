<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T123 · Phase 7 — Self-review and mutation

## 1 · Runs

The harness is `07-mutation-harness.py`, the 85th copy of the machinery (byte-identical to T122's). It mutates:
- the screen;
- the stream reader;
- `api/client.ts` (row 28);
- `.oxlintrc.json` (row 24). For that row, `REVERT_PATHS` adds the file.

The baseline is 3839/3839.

**Before any run:** the parser's `:`-comment branch was an equivalent mutant (a `:` line is field `''` and falls out
as unknown), so it was **removed from production** (4f73ff18), as in T114.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 1-24 | **23/23 killed, but every kill scored "inherited"**: the harness's suite path still read `features/invoices/`, a copy slip from T122. The per-case audit also found **16 of 35 cases reached by no row** |
| 2 (`07-harness-run-pass2.txt`) | 1-37 | the path fixed, 13 rows added, and the 401/503 cases strengthened (below). **36/36 killed**: 35 own, and row 24 inherited as declared. No disagreements |
| 3 (`07-mutation-harness-pass3-only.py`, `07-harness-run-pass3.txt`) | 28, replaced | **killed, 1 case**: the bearer case alone |
| by hand | the `tasks.md` record | **killed**, restored with `git checkout` |

## 2 · What the audit caught

- **A weak case.** The 401 and 503 responses had **empty bodies**, so "delivers nothing" could not tell "never read" from
  "read and found nothing". Each body now holds a valid event. Row 37 (a non-200 body read) kills both.
- **A broad row.** Pass 2's row 28 used a fake boundary that threw, killing 20 cases. It reached the bearer case only
  through its REACHED line. The replacement drops just the boundary middleware from `createNotificationsApi`: the list
  still renders, and only the bearer assertion fails (pass 3).

## 3 · Per-case audit (canary excluded)

**34/35 from the harness, each on its own assertion, and 35/35 with the record.**

| Group | Rows |
|---|---|
| AC1 | 6-8, 20-22, 25-28 |
| AC2 | 2-5, 8 |
| AC3 parser | 13-17, 29-33 |
| AC3 through the screen | 18, 19, 31, 34, 35 |
| AC4 | 10-12, 36, 37 |
| AC5 | 9 |
| AC6 | 23, and 24 inherited through T57's lint pin |

## 4 · Self-review

- Only this one file reads with `fetch`, and the lint config pins exactly that (D3).
- The token goes in the header, never the URL (rows 10, 11), and is read per open (row 36).
- The parser follows the spec on every line-end form, including a CRLF split across pieces (rows 15, 16), and on the
  optional space (rows 13, 14).
- A stream that ends or errors is left closed (D4). What follows is T124's.
