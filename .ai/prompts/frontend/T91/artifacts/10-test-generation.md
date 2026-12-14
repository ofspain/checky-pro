<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T91 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "From the TEMPLATE field" passes because only one field held text | the role field is filled with a different name first; row 6 is killed by it |
| "Only the template field marked" passes because neither field is ever marked | the case asserts `aria-invalid` **true** on the template field before `false` on the role field; row 10 |
| "Role refusal leaves the template field" passes because no refusal happened | it is the role refusal that row 8 redirects; killed |
| "Clears its own refusal" second clause unmeasured | **found in Phase 7**; row 30 now kills it |
| "Supersession clears both fields" over fields that were empty | the role and template fields are both filled before the second lookup; row 17 |
| AC4 409 re-read count | asserts 1 read, after a lookup that read once: a re-read on conflict would make 2 |
| "No key leaks" with nothing rendered | asserted after the refusal, after the step, and after the 409 line; each step is reached (other cases assert the same states render) |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 30: 1 canary, 27 killable, 2 equivalent (28, 29) |
| Result | **27 / 27 killed own**; canary live; 0 broken |
| Per-case | **27 / 28** (the `tasks.md` record) |
| Named / whole | **28 / 28**; **3061 / 3061** |
