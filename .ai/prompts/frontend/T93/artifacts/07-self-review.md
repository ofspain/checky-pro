<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T93 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py` is the fifty-seventh copy of the machinery, byte-identical from `as_tuple` to its final
return (asserted against T92's). Every anchor was asserted to match exactly once.

**One generation defect was caught before any run.** Row 28's replacement was written with ONE backslash where the
source has two. In the regex, that would have dropped `\` AND `%` from the unsendable set, so the row would have
measured two changes under one label. It was found by printing both strings byte for byte, and it was fixed in the
file. The file now compiles with `SyntaxWarning` as an error.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 31: canary (1), 29 killable (2-30), 1 predicted equivalent (31) | baseline 0 / 3120; canary **killed**; **29 / 29 killed own**; 31 **survived as predicted**; 0 broken; 0 disagreements |
| 2 (`…-row32/33/34.txt`) | 32, 33, 34 | **all killed own**, each by exactly the cases it targets |

The equivalent survivor is **31**: Cancel uses Assign role's key, and both keys carry the word "Cancel".

## 2 · Per-case audit (canary excluded)

After pass 2, **30 / 31** cases are killed by a non-canary row. The exception is `still records T93 in tasks.md`, a
static record.

Pass 2 exists because of this audit:

| Case(s) | Before | Row added |
|---|---|---|
| ADMIN's arrival (section, fields, button, nothing sent) | killed by the **canary only** | 32 (no intro line) |
| Enter in the name field / description field | killed only by row 3 (no step at all) | 33 (`onSubmit` does nothing) |
| 400 / 500 / transport | nothing aimed at the failed line itself | 34 (the failed line is the created line) |

### Two cases no mutant can target

These are recorded, not papered over:
- "a lookup action in flight does not block it"
- "its own request in flight does not block a lookup action"

Both are killed by rows 3, 14, 23 and 30 for other reasons. What makes them true is the ABSENCE of a shared guard
between two components. A mutant would have to ADD one, as module-scope state, and T41's sign-out scan already fails
any unexcused module-scope mutable. Both cases are kept as the behavioural statement of D1.

### "No key leaks"

This case is killed only by row 3. It is a catch-all over rendered copy, as in T89-T92.

## 3 · Review of the code

- **No module-scope table.** `outcomeKey()` is a function because the sign-out scan flagged the first draft's
  `OUTCOME_KEY` object (05).
- **One `<Form>` holds both fields.** Enter in either field opens the step, and Create role sits outside the form, as
  the lookup's action buttons do.
- **`roleName.ts` is a leaf module.** It imports nothing, so moving the name check out of `AccountLookup` adds no cycle.
- **The 401 renders nothing** (the session boundary's), as T83 decided. No test covers it, which is still owner item
  OQ-T85-4.

## 4 · Gates

Named **31 / 31**; whole **3120 / 3120**, 77 files; `tsc` 0; `oxlint` 0.
