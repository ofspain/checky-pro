<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T129 · Phase 9 — Review Resolution

Kimi's Phase 8 review (c2c09c7a) recommends accepting.

## 1 · Kimi's statements, checked

| Kimi says | Checked | Verdict |
|---|---|---|
| 33/33; 3949/3949 over 111 files; `tsc` 0; `oxlint` 0; harness 28/28 and the canary | matches 07 | **right** |
| `spec/frontend/tasks.md` "records T129 as completed" (section 2) | T129 did not touch `spec/**` | **wrong** |
| It consumes `06-deviation.md` | the file is `06-implementation-notes.md` | **wrong name** |
| "No existing invoice suites were changed" | true, but seven other suites' inventories were (06 §2) | **right, incomplete** |
| 6.1: the 401 falls to the generic handler and the boundary takes the screen | the boundary leaves first; the form then does nothing (06 §1) | **right in effect** |
| 6.3: row 25's `aria-busy` check is "covered" because the suite asserts it | an assertion never seen to fail is not evidence. Measured below | **wrong reason** |
| Accept | — | **agreed** |

## 2 · 07's open item, closed

07 said the "create form free" case had never failed at its `aria-busy` check. **Measured now**, by hand on the named suite and
restored: with the create button always busy, that case alone fails, at line 423. Its `disabled` check has still not been
made to fail.

No production or test change.
