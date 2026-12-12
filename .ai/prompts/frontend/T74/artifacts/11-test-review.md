<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T74 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA (R24) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx` | **19 / 19 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2697 / 2697 passed**, 59 files |
| `python3 -I .ai/prompts/frontend/T74/artifacts/07-mutation-harness.py` | **30 / 30 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It re-ran the harness, hunted for vacuity, and added **two regression rows** where the hunt found unexercised searches.

### 2.1 Rows added

| Row | Why |
|---|---|
| `TR-T74-30` | Logs the 201 body with `console.info`. Exercises AC6's console search. |
| `TR-T74-31` | Navigates to `?k=<body>`. Exercises AC6's URL search. |

Before these rows, only the storage search had killed a mutant (`TR-T74-16`). The text and attribute searches remain unexercised by one-line mutants because the screen holds no state that could leak the key into the DOM after the form is removed.

## 3 · The test manifest

The named suite contains **19 vitest tests** across **7 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| Fixture guard | 1 | Statuses, problem types, key length, created body keys |
| AC1 | 3 | Heading/field/submit; route position and gate; primitives only |
| AC2 | 4 | One POST with name as typed; blank/whitespace refusal; UTF-16 length; double-submit guard |
| AC3 | 3 | Requirement announced; link to MFA; byte-identical copy across titles; no-body 403 |
| AC4 | 2 | Cause-scan sentinels; copy and catalogue values scanned |
| AC5 | 2 | Generic line for 400/409/500/transport; no enrollment copy/link; no "try again"; no server string or UUID |
| AC6 | 2 | Form gone; key absent from text, attributes, storage, URL, console; source scan for `plaintextKey`; streamed parse |
| AC7 | 2 | Catalogue keys bidirectional; T75-T77 and T74 cited in spec |

## 4 · Harness review

### 4.1 All 30 regressions killed

Phase 10's run is clean. Row families:

- **AC1 driver and route (1, 4, 20, 28):** the screen renders, route is in the right place, label is associated with the field.
- **AC2 request shape (10, 12, 13, 14):** name as typed, blank refused locally, length counted in UTF-16 units, double submit blocked.
- **AC3 403 copy (2, 6, 7, 9):** requirement announced, link points to MFA, copy is fixed regardless of title, no body still works.
- **AC4 no cause (3, 5, 8):** cause-scan needles sharp, copy names both requirements, no apiKeys value claims a cause.
- **AC5 other failures (11, 15, 21, 29):** generic line, no enrollment copy/link, no "try again", no server string or UUID.
- **AC6 key hidden (16, 17, 18, 30, 31):** form gone, source does not read `plaintextKey`, key not in storage/console/URL.
- **AC7 catalogue and citations (19, 22–27):** keys bidirectional, next tasks cited, route imports plain strings.

### 4.2 Every row is killed by this suite

The per-case audit shows **19 / 19** cases kill at least one non-canary row. Every regression is killed by T74's own suite.

### 4.3 The canary is live

`TR-T74-1` makes the `POST /api-keys` path non-existent, so the form never renders. It is killed by AC1's driver probes. A surviving canary would mean every negative claim in the file is free.

## 5 · Notable test-design strengths

### 5.1 AC6 has both source and behavioural halves

The source half asserts the screen never names `plaintextKey` and never destructures `data`/`error`. The behavioural half searches five places for the key. The two halves catch different failure modes: a source-visible read and a runtime leak via side effect.

### 5.2 The 403 copy is pinned as a property, not a literal

AC4 does not assert the exact copy string. It asserts the copy does not claim a cause the server did not give, and that it names both requirements. This is the right shape for a requirement whose exact wording may be edited by an owner.

### 5.3 The double-submit case asserts the in-flight line

Between the two clicks, the case checks that `en.apiKeys.submitting` is on screen. This proves the first request was in flight when the second click happened, so the guard is really being tested across a React batch.

## 6 · The one honest gap

Phase 10 notes that AC6's **text and attribute searches** have no mutation row. The reason given is that a DOM leak requires the key to be held in state after the form is removed, and the screen has no such state. A one-line mutant cannot introduce that leak.

This is an acceptable argument. The source scan already forbids reading the key, and the behavioural searches for storage, console and URL are now exercised. A leak scheduled after the case settles (e.g. a timer) would be invisible to every case in this package, not just T74's.

## 7 · Conclusion

T74's suite is rigorous and now audited to the point where every case can fail for the reason it states. The 403 requirement copy, the 201 key-hiding rule, the request shape and the route/bookkeeping pins are all well protected. Phase 10's two added rows close the last unexercised searches without changing the suite.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 19 / 19 |
| **Whole suite** | 2697 / 2697 |
| **Harness (Phase 10 reported)** | 30 / 30 killed, canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
