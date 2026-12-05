<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T68 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx` | **48 / 48 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2480 / 2480 passed**, 53 files |
| `python3 -I .ai/prompts/frontend/T68/artifacts/07-mutation-harness.py` | **31 / 31 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **1 disagreement (stronger than claimed)** |

The whole-suite and harness results match the Phase 10 claim exactly.

---

## 1 · What Phase 10 added

Phase 10 added **one logical case** to AC6 and fixed the attribution of `TR-T68-7`:

| Case | Row | Why it was needed |
|---|---|---|
| *resets the codes on every settled confirm, not only when the reply carried some* | `TR-T68-7` | Phase 8 had credited a source pin that did not exist. The row's only killer was hit-count accounting in an unrelated suite. |

The rest of the suite is unchanged from Phase 7. The important work in Phase 10 was the audit, which had already happened inside Phase 7 for T68.

## 2 · The test manifest

The named suite contains **38 logical cases**, expanding to **48 vitest tests**:

| AC | Cases | Coverage quality |
|---|---|---|
| AC1 | 2 | All codes rendered against response, warning and heading shown |
| AC2 | 2 | 1/10/17 codes rendered, no count asserted in source |
| AC3 | 2 | No codes before submit, no missing line before confirmation |
| AC4 | 3 | Remount shows no codes, one begin call on remount, seeded storage not read |
| AC5 | 1 | One confirm + one begin, request body correct |
| AC6 | 4 | Empty/missing/invalid JSON 200 as success-with-nothing-to-show, no-remedy warning, missing line absent when codes present, derivation pin, reset pin |
| AC7 | 2 | Console spies with control, no logging/analytics calls in source |
| AC8 | 2 | Storage spies with control, no persistence API names in source |
| AC9 | 3 | Real `<ul>` list, describedby points at warning, monospace + break-all |
| AC10 | 3 | Focus on heading, warning before list in DOM, form/QR/URI unmounted |
| AC11 | 3 | Key-set equality both directions, no literal sentences in either file, no codes in catalogue |
| AC12 | 4 | Primitive exported, only `ul`/`li`, no `className`/`style`, keyed by code |
| AC13 | 2 | No new route, no off-origin calls/URLs |
| AC14 | 4 | Spec citations, scope scan, no password/acknowledge/disable/regenerate, no checkbox/submit after confirmation, predecessor-remainder pin |

## 3 · Harness review

### 3.1 All 31 regressions killed

The harness is clean. Key rows:

- `TR-T68-4` — parse fix reverted: killed by AC6's non-JSON 200 case.
- `TR-T68-5` — empty codes reported as failure: killed by AC6's three no-codes cases.
- `TR-T68-9` — codes written to storage: killed by AC8's spies and source scan.
- `TR-T68-10` — codes logged: killed by AC7's spies and source scan.
- `TR-T68-23` — warning promises a remedy: killed by AC6's no-remedy case.
- `TR-T68-27` — predecessor scan narrowed: killed by AC14's remainder case.
- `TR-T68-30` — code put in catalogue: killed by AC11's catalogue scan.
- `TR-T68-32` — codes posted off-origin: killed by AC13's off-origin scan.

### 3.2 TR-T68-7 is now properly pinned

Phase 7 recorded `TR-T68-7` as killed by inherited suites only. Phase 10 added a source pin case that asserts the reset is an unconditional statement, not a guarded assignment. The harness now reports `KILLED/own`. This is the right fix: a source pin is the only honest instrument when the behaviour is unreachable due to D7 unmounting the form on success.

### 3.3 TR-T68-6 remains source-pinned

The `codesMissing` derivation includes a `status === 'confirmed'` term that is structurally redundant because `codesMissing` is only read inside the confirmed branch. It cannot be killed behaviourally, so it is pinned by source. The case explains this limitation honestly.

### 3.4 TR-T68-26 disagreement is stronger than claimed

The harness expected `TR-T68-26` to be killed only by inherited suites, but T68's own suite also catches it. This is a good disagreement: the suite is more capable than the harness table predicted.

## 4 · Notable test-design strengths

### 4.1 The warning is tested as a claim about words

AC6's no-remedy case forbids nine phrasings and requires `only time` or `once`. This is the only thing that can catch a catalogue mutation that moves both sides of render assertions together.

### 4.2 The "exactly once" test measures visitor experience

AC4's remount case is the right shape. It confirms the codes appear, unmounts, remounts with an already-enrolled begin response, and asserts they are gone. Request counting alone would not catch a screen that kept codes in module state.

### 4.3 Fixtures are load-bearing

The top-level fixture guard asserts that each code is 43 characters, base64url, contains confusable characters, and is unique. Several cases depend on these properties.

### 4.4 Source pins are honest about unmeasurable claims

Both `TR-T68-6` and `TR-T68-7` are protected by source pins because behavioural cases cannot reach them while D7 holds. The suite explains why, rather than pretending a behavioural case covers them.

### 4.5 Predecessor-remainder pin prevents scan erosion

AC14's last case asserts that T66 and T67 still forbid what T68 did not take, and no longer forbid what T68 did take. This is a coupling, but it closes a real gap: three consecutive tasks had narrowed the same scan one needle at a time.

## 5 · Minor observations

### 5.1 The suite is long but well-structured

At ~830 lines, the test file is substantial. Each `describe` maps to an AC, helper functions are well-commented, and the comments record process lessons (e.g., the misdiagnosed timing regression, the fixture rationale).

### 5.2 AC6 has six cases for one acceptance criterion

AC6 is the densest criterion because it holds the parse fix, the empty-codes branch, the warning content, and two source pins. This is justified: the recovery codes are the feature's subject matter, and mishandling them has severe consequences.

### 5.3 The one exemption is argued

AC14's spec-citation case has no row because mutating it would require editing `spec/`, which is forbidden. The case is still valuable: it caught three verification names that were written from memory incorrectly.

## 6 · Conclusion

T68's test suite is thorough and honest. It recognises that the task's risk is not "the codes don't render" but "the codes render in a way that lets a visitor lose their account", and it designs instruments for that risk: the one-time warning content, the remount guard, the storage/console scans, and the base64url/monospace correctness claims.

Phase 10 fixed the one real gap from Phase 8's review: `TR-T68-7` now has a proper source pin. The harness is clean, the suite is green, and the one disagreement is in the favourable direction.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 48 / 48 |
| **Whole suite** | 2480 / 2480 |
| **Harness** | 31 / 31 killed, 1 canary killed, 0 survivors, 0 broken, 1 disagreement (stronger) |
| **Production code changed by this review** | None |
