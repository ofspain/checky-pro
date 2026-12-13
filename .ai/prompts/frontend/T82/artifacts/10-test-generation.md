<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T82 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| COMPLIANCE's "no input, no button" asserts absence over an empty set | Its probe is the ADMIN case through the same helpers. Row 2 kills the COMPLIANCE case |
| Invalid entries pass because the line merely exists elsewhere on the screen | `admin.enterAccountId` is used only by the status region (catalogue `:518`; the field label is `admin.accountUuidLabel`). Row 3 kills all five |
| The version and variant cases pass for a different reason (length, say) | Hand mutants loosening each group fail exactly that case (09 §1) |
| Outcome cases only deny the server's title/detail | Each also asserts its own line. Rows 6, 7, 8, 21 each kill one, and by the right case |
| `fields()` returns an empty map when there is no `<dl>` | The labels-in-order assertion fails on an empty map first. Rows 18–20 are killed through it |
| "Clears the previous result" passes before the first result rendered | It asserts the first status word before the second submit |
| Busy words asserted only on the button | **Was true**; closed at Phase 9 (TR-T82-23) |
| The 401 case | Equivalent by construction: sign-out unmounts the screen first (04 §5). No row can separate it |

**No suite change beyond Phase 9's.**

## 2 · Totals

| | |
|---|---|
| Rows | 23: 1 canary, 21 regressions, row 12 equivalent |
| Result | **21 / 21 killed**, canary live, 0 broken |
| Per-case | **14 / 18** `it` cases by a non-canary row. The rest: ADMIN sees lookup (canary), the 401 case, `tasks.md`, the catalogue case (row 17 only) |
| Named / whole | **32 / 32**; **2834 / 2834** |
| `tsc` / `oxlint` | 0 / 0 |

## 3 · Carried

D6 (stale between navigations); OQ-T82-1 (email shown, owner), OQ-T82-2 (404 undocumented), OQ-T82-3 (malformed UUID → 500 server-side).
