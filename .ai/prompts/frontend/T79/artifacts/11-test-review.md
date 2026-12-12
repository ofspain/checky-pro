<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T79 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T79 — Revoke needs confirmation (R26) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyRevokeRequiresConfirmation.test.tsx` | **13 / 13 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2772 / 2772 passed**, 63 files |
| `python3 -I .ai/prompts/frontend/T79/artifacts/07-mutation-harness.py` | **19 / 19 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It re-ran the harness, hunted for vacuity, and recorded four observations.

### 2.1 Items recorded

| Item | Verdict |
|---|---|
| Focus claims rely on `focus()` before `click()` | Covered — TR-T79-10 and -11 kill AC2's focus case |
| "Sends no request" over an empty record | Covered — the case first asserts the mount load was recorded |
| Revoke pressed again while its own step is open | Safe — `confirming` does not change, so focus stays on Revoke and the step stays open; Enter twice cannot revoke |
| Two confirmations sharing the fixed id | Impossible — one confirmation at a time; AC5 asserts exactly one id |
| Prefix uniqueness is contract-implied, not measured | Recorded as a limit |

### 2.2 Why no suite change was needed

None of the observations expose a falsifiable gap. The existing cases already prevent the only dangerous behaviours (a request on Revoke, focus on Confirm, focus dropped to body).

## 3 · The test manifest

The named suite contains **13 vitest tests** across **7 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | Revoke on active keys only; same-named keys have distinct button texts |
| AC2 | 3 | Revoke sends no request; confirmation inside the right `<li>` naming name and prefix; focus on Cancel described by message |
| AC3 | 1 | Cancel sends nothing, closes step, returns focus to that key's Revoke |
| AC4 | 3 | Confirm sends exactly one DELETE with bearer; no DELETE from mount/Revoke/Cancel; in-flight guard blocks second Confirm and clears on settle |
| AC5 | 1 | Confirmation moves to another key; focus on new Cancel; only one id on screen |
| AC6 | 1 | Confirm closes step and returns focus to Revoke; focus never on `<body>` |
| AC7 | 2 | Catalogue keys rendered through `t()`; T80 citation in `tasks.md` |

## 4 · Harness review

### 4.1 19 of 19 regressions killed

Phase 10's run is clean. Row families:

- **Gate (TR-T79-2 to -5):** Revoke revokes immediately, Revoke sends a request, Confirm triggers on open, message missing from the step.
- **Scope and placement (TR-T79-6 to -9):** confirmation opens outside the entry, in every entry, wrong key named, no focus move.
- **Focus and description (TR-T79-10 to -12):** focus on Confirm, no focus move, Cancel not described by message.
- **Cancel (TR-T79-13, -14):** Cancel does not close, Cancel drops focus.
- **Confirm/focus (TR-T79-15):** Confirm drops focus.
- **In-flight guard (TR-T79-16 to -18):** global guard blocking every key, no guard, guard never cleared.
- **Confirm closes step (TR-T79-19):** step left open after Confirm.
- **Catalogue (TR-T79-20):** word chosen by a non-literal key, invisible to catalogue scans.

### 4.2 Every case is hit

All 13 cases are hit by at least one non-canary row except the `tasks.md` citation, which is a record case over spec text. The narrowest targets are noted in the Phase 7 per-case audit and remain valid.

### 4.3 The canary is live

TR-T79-1 makes the key view never render. The AC6 "closes the step" case fails, proving the instrument is not inert.

### 4.4 No survivors and no broken rows

The harness reports 0 survivors and 0 broken. All disagreements are none.

## 5 · Notable test-design strengths

### 5.1 "Sends no request" is anchored

AC2's "Revoke sends nothing" case first asserts the mount load was recorded, so an empty `sent` array would not pass vacuously.

### 5.2 Focus assertions are concrete

AC2 asserts `document.activeElement` is the Cancel button and that it is not the Confirm button. AC3 and AC6 assert focus returns to the specific Revoke button, not just "not body".

### 5.3 The in-flight guard is tested in both directions

AC4 has one test that proves a second Confirm on the same key is ignored while in flight, and that another key can still be revoked. The harness rows split this into three separate failure modes.

### 5.4 The source scan enforces a single DELETE call site

AC4's static case asserts exactly one `.DELETE(` in the screen, inside `confirmRevoke`, and exactly two `confirmRevoke(` calls (definition + Confirm button). This complements the behavioural tests.

## 6 · Limitations honestly recorded

- **Prefix uniqueness is contract-implied.** The test relies on the server not issuing duplicate prefixes; it does not measure that.
- **Keyboard operation uses click, not key events.** The buttons are native and focusable; the activation path is the same.
- **Revoke pressed again while its own step is open is a UX nit, not an R26 defect.** Focus stays on Revoke and the step stays open; Enter twice still cannot revoke.

## 7 · Conclusion

T79's suite is rigorous and fully audited. Every regression is killed, the canary is live, and the suite honestly records its non-falsifiable boundaries. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 13 / 13 |
| **Whole suite** | 2772 / 2772 |
| **Harness (independent run)** | 19 / 19 killed (all own), canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
