<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T129 · Phase 7 — Self Review

## 1 · Results

| Check | Result |
|---|---|
| Harness, whole suite per row (`07-mutation-harness.txt`) | **28/28 regular rows killed**, all own; canary killed; no survivors, broken rows or disagreements |
| Per-case (`07-named-suite-audit.txt`) | **33/33** named cases fail under some regular row or the record edit |
| Whole suite, `tsc`, `oxlint` | 3949/3949, 0, 0 |

- **Rows 26-29 were added after the first audit**: the 401 case, some bad dates, both-wrong focus and the busy state were
  failing only under broad rows, or only at a REACHED line.
- **Row 26 was rewritten.** Its first form broke the client and killed 20-odd cases while measuring nothing about the 401.
- **Row 25** fails its case because the create button is missing, not through its `aria-busy` check. That check has not been
  made to fail.
- **Run** in two git worktrees with capped workers; the main checkout never held a harness mutant.

## 2 · For the reviewer

- **D4 deviation:** the 401 branch was removed (06 §1).
- **D6 has a known cost:** an export whose own 401 is renewed would be refused. Renewal always rejects today (FU-T129-1).
- **The file is trusted as sent.** Its rows carry no merchant id, so the scope rests on the server and the bearer.
- **CSV injection is not handled:** a field starting with `=` would be run by a spreadsheet. The server writes the file, and
  every column is a UUID, a chain, a hash, an address, a number, a date or a server URI; no merchant text is in it.
- **Not checked:** the live endpoint, and Safari and Firefox saving after an immediate revoke.
