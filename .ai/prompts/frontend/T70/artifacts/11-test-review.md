<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T70 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx` | **38 / 38 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2546 / 2546 passed**, 55 files |
| `python3 -I .ai/prompts/frontend/T70/artifacts/07-mutation-harness.py` | **42 / 42 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite and harness results match the Phase 10 claim exactly.

---

## 1 · What Phase 10 changed

Phase 10 did **not add tests**; it made **two existing tests able to fail**:

| Case | Original flaw | Fix |
|---|---|---|
| AC2 "withholds the affordance by not rendering it, not by disabling it" | `querySelectorAll('a[aria-disabled], a[disabled]')` matched an empty set before the tick regardless of implementation | Asserts zero anchors before tick, exactly one after, and that one not inert; also guards `onward()` text lookup by anchor count |
| AC9 "registers no unload handler of any kind" | Filter over `addEventListener.mock.calls` could be empty if spy was installed late or restored by a sibling | Asserts `events.length > 0` before filtering, with a comment explaining the guard |

These fixes embody the central lesson of the task: a kill count cannot see an assertion over an empty set, because a mutant often dies on a different assertion in the same case and the row is still scored killed.

## 2 · The test manifest

The named suite contains **38 vitest tests** across **17 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| Fixture guard | 1 | 43-char base64url codes with confusables |
| AC1 | 5 | Codes/warning/box render together; accessible name and `aria-describedby`; label says "saved" not "understand"; link says "account" not "finish"; no gate when codes missing |
| AC2/AC3 | 4 | No onward before tick; tick reveals, untick withdraws; anchor count guards text lookup; no inert anchors |
| AC4 | 2 | Codes remain after tick and after copy |
| AC6/AC7 | 3 | Exactly two requests; no storage writes; no acknowledgement across remount |
| AC9 | 2 | No `beforeunload`/router blocker; unmount does not record acknowledgement |
| AC11 | 3 | Focus stays on heading/visitor choice; document order codes → copy → box; keyboard operable |
| AC14 | 7 | One writeText call; every code once; newline-separated; state not DOM; absent/rejecting API; no optimistic report; success case; live region placement |
| AC12 | 3 | Union applied to screen; predecessors pinned both directions; rows cite verification names |
| AC13 | 2 | T68 narrowed, not deleted; no submit control after confirmation |
| AC15/AC16 | 3 | Limits in header; R11 clause quoted; vacuity guard pinned |
| AC17 | 2 | Checkbox primitive obeys layer; counted in census |

## 3 · Harness review

### 3.1 All 42 regressions killed

The harness is clean. Key row families:

- **Gate behaviour (1–4):** box not pre-ticked, onward withheld until tick, untick withdraws, primitive hands back boolean.
- **Codes preservation (5–7):** acknowledging and copying do not clear the list; no gate when codes missing.
- **Clipboard correctness (9–18):** one call, every code once, newline-separated, from state, absent/rejecting API handled, no optimistic success, copy does not tick box, box does not require copy.
- **No persistence/network (19–20, 37):** no POST for acknowledgement, no storage writes, unmount does not record.
- **Labels (21–23):** acknowledgement says "saved", link says "account".
- **Focus and order (24–25):** no autofocus, checkbox after codes.
- **Primitive and census (28–30):** no `className`, counted in census.
- **Predecessor scope (31, 34–35):** union pinned, T68 narrowed, later-task words blocked.
- **Vacuity and limits (32, 36, 40–42):** driver guard, no `beforeunload`, limits in header, verification-name citations.
- **Live region (43):** copy outcome announced, not just rendered.

### 3.2 `TR-T70-29` remains inherited

The 24px target-size row is killed by the design-system suite's per-primitive utility table. T70's AC17 cites that row by name rather than duplicating it. This is the right resolution.

### 3.3 The canary is live

`TR-T70-32` removes the driver's rendered assertions; it is killed by AC16's source pin. A surviving canary would mean every negative claim in the file is free.

## 4 · Notable test-design strengths

### 4.1 Negative assertions are backed by positive guards

The Phase 10 fixes are the headline example. AC2 now proves the anchor set is empty before the tick and non-empty after, rather than asserting an empty subset of an empty set. AC9 now proves the spy recorded react-router's `pagehide` before filtering for `beforeunload`.

### 4.2 Clipboard is observed, not just scanned

jsdom has no `navigator.clipboard`, so T69 could only source-scan for it. T70 installs a stub and behaviourally tests one call, newline separation, state source, rejection, absence, and timing. This turns a text claim into an observable one.

### 4.3 The gate is tested as a state machine

Tick reveals, untick withdraws. The test does not merely check the initial state and the final state; it checks the transition in both directions.

### 4.4 Predecessor narrowing is pinned, not assumed

AC12 states the union of forbidden needles, applies it to the screen, and asserts each predecessor's scan equals the union while no longer containing `/acknowledge/i`. This closes the gap that allowed `TR-T68-27` to survive by deleting one needle from one list.

### 4.5 The vacuity guard is source-pinned

AC16 asserts the driver still verifies every code rendered, the gate rendered, and the confirm field rendered. Because the suite's claims are largely negative, this guard is load-bearing.

## 5 · Minor observations

### 5.1 The transport helper is the eleventh copy

`FU-T43-2` remains open. T70 did not introduce this debt and correctly leaves it.

### 5.2 The scope table lives in the suite

As noted in Phase 8, this deviation from a shared module is justified by the costs of the alternative homes. The table is asserted once and pins predecessors, so the engineering goal is met.

### 5.3 T67's `F6` remains unexamined

The `WWW-Authenticate` CORS issue is carried across reviews. It is outside T70's scope.

## 6 · Conclusion

T70's suite is thorough, honest, and now audited to the point where every case can fail for the reason it states. The gate is tested as a reversible deliberateness device, the clipboard is tested as an optional but real aid to saving, and the predecessor scope scans are consolidated into a pinned union. Phase 10's fixes are small in line count but large in credibility: a test that cannot fail is decoration, and two of those were removed.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 38 / 38 |
| **Whole suite** | 2546 / 2546 |
| **Harness** | 42 / 42 killed, 1 canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
