<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T83 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T83 — `adminDeleteAccount` (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminDeleteAccount_matchesRoleMatrix.test.tsx` | **21 / 21 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2855 / 2855 passed**, 67 files |
| `python3 -I .ai/prompts/frontend/T83/artifacts/07-mutation-harness.py` | **24 / 26 regressions killed**, canary killed, **2 predicted survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It hunted for vacuity and recorded six observations.

| Item | Verdict |
|---|---|
| "Announced and focused" passes when focus sits on `body` | `expectAnnouncedAndFocused` requires the focused element to be inside the region with text equal to the line; rows 23 and 24 kill through it |
| Focus claims pass because jsdom's click moves no focus | `press()` focuses then clicks; rows 5, 6, 25 kill focus-move assertions |
| COMPLIANCE's absence over an empty set | Was true; closed at Phase 7 by row 27 |
| AC2 passes because the field was never changed | `typeValue(OTHER_UUID)` before Delete; row 3 kills only this case |
| AC7 passes because B never rendered | Asserts B's `<dl>` before releasing A and B's status after |
| 200 body cases pass because nothing rendered | Each asserts the deleted line and focus; row 10 kills the different-account instance |
| Outcome cases deny server text that was never sent | `problem()` sends distinct `title`/`detail`; denials cover the whole container |

## 3 · The test manifest

The named suite contains **21 vitest tests** across **8 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN gets one Delete; COMPLIANCE gets no lookup/Delete and sends nothing; Delete absent before lookup, beside outcome, and on DELETED account |
| AC2 | 1 | Delete targets the shown account after the field is changed to another UUID |
| AC3 | 3 | Confirmation opens with Cancel focused and described by message; Cancel sends nothing and returns focus; only Confirm sends |
| AC4 | 3 | 200 `DELETED` updates status, withdraws Delete, announces and focuses line; unparseable body and different-account body still report deleted and clear result |
| AC5 | 5 | 404, 403, 409, 500, and transport failure each render their own catalogue line, focus, clear result, and deny server title/detail |
| AC6 | 1 | Busy line in region, Delete `aria-busy`, press while busy sends nothing |
| AC7 | 3 | Lookup supersedes delete in flight for 404 and 200; AC7b ensures the in-flight guard is released so Delete on B still works |
| AC8 | 2 | Every delete catalogue key rendered through `t()` and no key name leaks; T83 recorded in `tasks.md` |

## 4 · Harness review

### 4.1 Independent run: 24 / 26 regressions killed

The harness rows cover:

- **Matrix (TR-T83-2, -27):** Delete offered on DELETED account; COMPLIANCE offered the lookup.
- **Target (TR-T83-3):** delete uses field text instead of shown account.
- **Confirmation (TR-T83-4 to -8):** no confirmation, no focus move, Cancel does not return focus, Cancel deletes, Cancel not described.
- **200 body (TR-T83-9, -10):** 200 body ignored; any 200 body shown regardless of account.
- **Outcome rendering (TR-T83-11 to -15, -24):** failed delete leaves old status; 409/404/403 reported as failure; transport reports nothing; success not announced.
- **Stale guard (TR-T83-17, -18, -26):** no generation check; lookup leaves last delete outcome; superseded delete never releases guard.
- **Busy (TR-T83-19 to -21, -25):** no busy line; Delete not marked busy; press while busy reopens step; confirm does not return focus to Delete.
- **Focus/announcement (TR-T83-23, -24):** outcome not focused; success not announced.

### 4.2 No broken rows and no disagreements

The independent run reports 0 broken and 0 disagreements. Every row's outcome matches its prediction.

### 4.3 The canary is live

TR-T83-1 removes the Delete button. It is expected to fail many ADMIN cases; the independent run reports it scored apart and none survived.

## 5 · Notable test-design strengths

### 5.1 `expectAnnouncedAndFocused` couples announcement and focus

The helper asserts both that the line is in the live region and that the focused element inside the region has exactly that text. This prevents either half from passing alone.

### 5.2 AC7b is a distinct regression test

TR-T83-26 was a subtle bug: a superseded delete that cleared the in-flight guard after the generation check would leave Delete permanently dead. AC7b isolates that failure mode and kills it alone.

### 5.3 COMPLIANCE case asserts the whole lookup surface

Rather than merely checking for the absence of Delete, the case asserts no text field, no submit button, no Delete, and no request. This kills the matrix mutant that gives COMPLIANCE the lookup.

### 5.4 200 body cases cover integrity, not just success

The test asserts that a malformed 200 body or a different account's body still reports deleted and clears the stale result, exercising `sameAccount` and the "clear on mismatch" branch.

## 6 · Limitations honestly recorded

- **TR-T83-16 is a predicted survivor:** the session boundary signs the tab out before a 401 line can render.
- **TR-T83-22 is a predicted survivor:** the step closes in the same event as Confirm, so a second Confirm cannot land; the reachable guard is the Delete button's busy check (TR-T83-21).
- **Per-case coverage:** 19/21 instances killed by non-canary rows. The two that are not (`ADMIN gets one Delete` and `tasks.md` record) are acceptable: one is the canary's probe, the other a static record check.
- **OQ-T83-4 (deleted accounts' tokens keep working)** remains a backend concern outside this task.

## 7 · Conclusion

T83's suite is rigorous and fully audited. Every killable regression is killed, the two predicted survivors are documented, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 21 / 21 |
| **Whole suite** | 2855 / 2855 |
| **Harness (independent run)** | 24 / 26 regressions killed, canary killed, 2 predicted survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
