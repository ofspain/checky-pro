<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T68 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: spending T67's deliberate restraint

T67 went to considerable lengths to ensure the confirm call's `200` body was **never parsed, never destructured, never rendered**. T68's entire purpose is to reverse that one decision: the same screen must now read `data.recoveryCodes` and display it. The challenge is to spend that reversal responsibly — showing the codes exactly once, nowhere else, and without annexing T69/T70/T72's concerns.

## 2 · Challenging the confirmed-state payload

### 2.1 Current design: separate `recoveryCodes` state

The brief proposes adding `[recoveryCodes, setRecoveryCodes] = useState<readonly string[]>([])` alongside `provisioningUri` and `code`.

**Pros:**
- Keeps the flat `status` union free of payloads, preserving T67's flattening rationale.
- Simple and local.

**Cons / questions:**
- A second source of truth for "what the confirm step produced". The canonical state is the server response; React state is a cache.
- A remount loses the codes (correct for "exactly once") but also loses any indication that the visitor already saw them.

**Verdict:** Accept, with the caveat that the state must be initialised from the confirm response only, never from props or storage.

### 2.2 Alternative considered and rejected: payload inside the status union

```ts
type Status = 
  | { kind: 'submitting' | 'ready' | 'confirming' | 'failure'; context: 'begin' | 'confirm' }
  | { kind: 'confirmed'; recoveryCodes: readonly string[] };
```

**Why rejected:** It makes illegal states unrepresentable (a confirmed state always has codes), but it reintroduces the two-question branching T67 flattened to avoid. The separate state is the lesser change.

## 3 · Challenging `parseAs: 'stream'` removal

### 3.1 The risk

T67 added `parseAs: 'stream'` because `generatedClientCallsDoNotParseBodiesTheyNeverRead` caught a real bug: a `200` whose body is not valid JSON reaches the failure arm and tells the visitor their enrollment failed when it succeeded. Removing `parseAs: 'stream'` to read `data.recoveryCodes` re-opens that path.

### 3.2 Why it is acceptable here

The contract declares `RecoveryCodesResponse` as the only `200` body, and the screen now **needs** that body. A parse failure on a success response is therefore a server-side violation of the contract, not a client-side ambiguity. The screen's obligation is to handle the response the contract promises.

### 3.3 What must remain guarded

- On **non-2xx**, `data` is `undefined` and must not be read.
- The handler must use optional chaining: `data?.recoveryCodes ?? []`.
- The tree-wide scan `generatedClientCallsDoNotParseBodiesTheyNeverRead` must be updated to reflect that this call is now a **reader**, not a non-reader.

**Recommendation:** Remove `parseAs: 'stream'`, destructure `{ response, data }`, and update the census. This is the brief's D1 and it is correct.

## 4 · Challenging D4: a `200` with no codes

### 4.1 Current design

`setRecoveryCodes(data?.recoveryCodes ?? [])` collapses "missing field" and "empty array" into the same value. The brief then says a `200` with no codes is "not a plain success" and should show the success line plus a distinct "codes could not be shown" line.

### 4.2 The ambiguity

If `recoveryCodes` is missing (`undefined`), the screen cannot tell whether the server sent an empty array or no field at all. Both are contractually odd: the contract declares `RecoveryCodesResponse` with `recoveryCodes` as the payload.

### 4.3 Recommended refinement

Distinguish the two cases in code even if copy is similar:

```ts
const codes = response.ok ? data?.recoveryCodes : undefined;
setRecoveryCodes(codes ?? []);
setRecoveryCodesMissing(response.ok && codes === undefined);
```

This lets the screen render:
- codes present → success line + warning + list
- codes absent/empty → success line + missing-message line (no list)

**Why this matters for tests:** AC4 needs a positive assertion that the list rendered *with* codes and a negative assertion that it did not render *without* them. If the missing branch is not modelled, a bug that always sets `[]` would pass the negative case and fail the positive one.

**Verdict:** Accept D4, but model "missing" as a separate boolean derived from `data?.recoveryCodes === undefined`, not from `recoveryCodes.length === 0`.

## 5 · Challenging the `RecoveryCodeList` primitive

### 5.1 Element choice: `<ul>` vs `<ol>`

The brief chooses `<ul>`. Recovery codes are returned as an array, but the order is not meaningful to the user — each code is independent. An unordered list is therefore semantically correct.

**Counter-argument:** Because codes are often presented with numbers ("1. ABCD-..."), a visitor might expect an ordered list. However, the codes themselves are random and not ranked.

**Verdict:** Keep `<ul>`. If the design later adds visible indices, that is a presentation detail the primitive can absorb; the semantics do not change.

### 5.2 Prop shape

The brief proposes `{ codes, label }` with `label: string`, matching `QrSymbol`.

**Challenge:** Should `label` be `ReactNode` like `TotpCodeField`'s `label`? `aria-label` must be a string, but the prop could accept `ReactNode` and be stringified. However, that would invite passing JSX with formatting, which `aria-label` cannot use.

**Verdict:** Keep `label: string`. The primitive's accessible name is its contract; the screen passes the catalogue string directly.

### 5.3 Should the primitive render a heading?

The brief proposes four catalogue keys, one of which is `recoveryCodesHeading` — presumably rendered by the screen as a `<Text>` before the list.

**Challenge:** Could the primitive own the heading? No, because rule 3 forbids primitives from carrying copy. The screen must render the heading via `Text`.

**Verdict:** Heading stays in the screen; list primitive owns only the `<ul>`/`<li>` structure and its accessible name.

### 5.4 Design-system census impact

`screensRenderThroughDesignSystemPrimitivesOnly` currently allows exactly five primitives to render two elements. `RecoveryCodeList` will render `<ul>` plus one `<li>` per code — a variable number. This breaks the existing "element count" table, which expects a fixed count per primitive.

**Recommended approach:** Add `RecoveryCodeList` to `PRIMITIVES`, and treat its element count as a special case: it renders one `<ul>` and `codes.length` `<li>` elements. The test should assert that the screen itself renders no lowercase tags and that the primitive's only lowercase tags are `ul` and `li`.

## 6 · Challenging focus management

### 6.1 Current design: focus stays on the heading

The brief argues the heading precedes the warning and the list in reading order, so a screen reader reaches all three without focus movement.

**Challenge:** The warning is the most critical new information on the screen — "these codes will not be shown again". A screen reader user who tabs to the heading and then reads forward will hear it, but a user who jumps straight to the list (e.g., via rotor or landmark) might miss it.

**Counter-argument:** Moving focus to the warning would skip the success line and the heading. The warning is static text, not an interactive control, and focus on non-interactive text can be disorienting.

**Verdict:** Keep focus on the heading. Ensure the warning is in the reading order immediately after the success line and before the list. Consider `aria-describedby` on the list pointing at the warning, but that may over-announce. Keep it simple: heading → success text → warning text → list.

## 7 · Challenging "exactly once"

### 7.1 Testable form

The brief resolves OQ-T68-1 as:
1. The response is consumed exactly once (T67's D6).
2. No client action produces the codes a second time.

### 7.2 What counts as a second showing

- A remount → begin returns 409/already-confirmed → no codes. This is the natural guard.
- A state reset → codes gone. Should not happen programmatically.
- A browser back/forward → this is a remount in React Router terms; codes gone.
- A second confirm call → prevented by T67's in-flight guard and the server's 409.

### 7.3 How to test

AC4 should:
- Confirm, assert codes shown.
- Unmount the screen.
- Remount at `account/mfa`.
- Assert begin returns 409 (or the screen shows a begin-failure), and no recovery codes are rendered.

This is stronger than asserting no second request, because it measures the visitor-visible behaviour.

## 8 · Challenging T67 AC12 inversion

### 8.1 The pattern

T67's AC12 asserts the codes are not rendered and the body is not read. T68 must edit that to assert the codes ARE rendered and the body IS read. This is the third consecutive MFA task editing its predecessor's scope-exclusion scan.

### 8.2 Is this a defect?

**Argument for defect:** A scope-exclusion test written as "task X does not do Y" is brittle when task X+1's purpose is to do Y. The test becomes a historical document that must be rewritten.

**Argument against:** The test correctly captured T67's contract at the time. T68's edit is a deliberate, reviewable change. The alternative — writing T67's test as "task 68 will later own this" — would have been premature.

**Verdict:** The pattern is acceptable but should be noted. Phase 4 should require the T67 edit to be minimal: keep all true claims (no storage, no acknowledgement, no regeneration) and invert only the two that T68 reverses.

## 9 · Challenging the warning

### 9.1 Current design: plain `Text`

The brief makes the warning copy, not a gate.

**Challenge:** Should the warning be visually prominent? Phase 2 says "plain", but a one-time secret deserves emphasis. However, styling is out of scope for Phase 3; the primitive layer owns styling.

**Challenge:** Should the warning be in the status region? The status region already holds the success line. Adding the warning there keeps it announced. But the list should not be in the status region — it is content, not status.

**Verdict:** Warning goes in the status region alongside the success line; list goes below as content. This matches the reading order and ARIA semantics.

## 10 · Files and changes

### Create

| Path | What |
|---|---|
| `frontend/src/app/ui/RecoveryCodeList.tsx` | `<ul aria-label={label}>` with `<li>` per code. `label: string`, `codes: readonly string[]`. No `className`/`style`. |
| `frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` | Replaces T67's named suite; T68's verification is `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce` per `tasks.md`. |

### Modify

| Path | Change |
|---|---|
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | Remove `parseAs: 'stream'` from confirm call; read `data?.recoveryCodes`; add `recoveryCodes` and `recoveryCodesMissing` states; render heading/warning/list in confirmed branch. |
| `frontend/src/app/ui/index.ts` | Export `RecoveryCodeList`. Update the header's "list of seven" note to acknowledge the new list primitive. |
| `frontend/src/i18n/catalogue.ts` | Add four `mfa.*` keys. |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Flip the MfaEnrollmentScreen confirm row from `kind: 'non-reader', streams: true` to `kind: 'reader', streams: false`. Update the comment block. |
| `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | Add `RecoveryCodeList` to `PRIMITIVES`; update counts and element-census exceptions. |
| `frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` (T67) | Narrow AC12: keep "codes not stored/acknowledged/regenerated", drop "codes not rendered/body not read". |
| `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | Update MFA-identifier needle set if it flags `recovery` or `backup[-_ ]?code`. |
| `frontend/src/auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy.test.tsx` | Update permitted-copy rows for new keys. |

## 11 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Removing `parseAs: 'stream'` re-opens parse-failure bug | The contract now requires the body; a parse failure is a server bug. Keep optional chaining. |
| Recovery codes shown on remount after reload | Natural guard: begin returns 409, no codes. Test it. |
| Codes leak to sign-in surfaces | `loginChallenge...` needle set watches `mfa.` prefix and recovery/backup terms. |
| T67 test edit accidentally widens scope | Phase 4 freeze requires minimal inversion. |
| `RecoveryCodeList` breaks element-count census | Add variable-count exception; assert only `ul`/`li` tags in primitive. |
| Copy-to-clipboard deferred but needed | Logged as FU-T68-1 for T70. |

## 12 · Open questions for Phase 4

1. **Should `recoveryCodesMissing` be a separate state or derived from `recoveryCodes.length === 0`?** Recommended: separate boolean derived from `data?.recoveryCodes === undefined`.
2. **Should the warning be bold/styled by the primitive?** No — styling lives in `Text`/primitive layer, but emphasis is a presentational question for the freeze.
3. **Should `RecoveryCodeList` accept an empty array and render nothing, or should the screen guard it?** The screen should guard: no codes → no list, render missing message.
4. **How does T70's acknowledgement gate interact with T68's warning?** T70 adds a control the visitor must use; T68's warning is passive. No conflict.

## 13 · Recommended acceptance criteria shape

1. Confirm with valid code + 10 codes → codes rendered as a list, warning shown, success line shown.
2. Confirm with 200 but `recoveryCodes` missing → success line + missing message, no list.
3. Confirm with 200 but empty `recoveryCodes` → success line + missing message (or empty list?), no codes.
4. Remount after success → begin returns 409/already-confirmed, no codes shown.
5. No second confirm request for codes.
6. Codes stored nowhere (T69's domain, but T68 can assert non-storage).
7. No acknowledgement control (T70's domain).
8. No password field / disable / regenerate call (T71/T72's domain).
9. List primitive exported from `app/ui`; screen renders no bare element.
10. Catalogue key-set equality.
11. Off-origin scan clean.
12. Focus on heading after success; warning precedes list in reading order.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
