<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T70 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: closing R11 with a control, not a command

T70 adds the first real interaction to the recovery-code flow. The risk is that the acknowledgement becomes either cosmetic (the visitor clicks through without saving) or overbearing (a barrier that loses the codes). The gate must be deliberateness: the visitor states they have saved the codes, and only then can they continue.

## 2 · Decision-by-decision challenge

### 2.1 Checkbox or button?

**Brief's position:** Checkbox (D3).

**Challenge:** A button labelled "I have saved my recovery codes" is also a statement. The argument that a checkbox is "re-inspectable" is true but not decisive: after ticking it, the onward affordance is the re-inspectable evidence. The real distinction is that a checkbox is a **state**, while a button is an **action**. R11 asks for acknowledgement — a state the visitor enters — not a submission.

**Verdict:** Accept the brief. Checkbox is the better speech act.

### 2.2 Onward affordance to `account`?

**Brief's position:** Link to `account` (D1).

**Challenge:** `ACCOUNT_PATH` currently renders `ChangePasswordScreen`. A visitor who just set up MFA and acknowledged their recovery codes may be surprised to land on a password-change screen. Alternatives: `home`, or no destination — just a completion message.

**Verdict:** Accept `account`, but with a refinement. The label should be "Go to account" or "Continue to account settings", not "Finish" or "Done", so the destination is honest. If the account screen later gains MFA management, the link will remain correct. Home is too vague; no destination wastes the visitor's momentum. The design-system primitive `TextLink` should be used.

### 2.3 Copy-to-clipboard: now or T72?

**Brief's position:** Defer to T72 (D7), admitted as the brief's weakest decision.

**Challenge:** This is the strongest challenge. T70's gate asks the visitor to confirm they saved ten 43-character base64url strings containing confusable characters. Without copy-to-clipboard, the only honest way to save them is manual transcription, which is error-prone to the point of farce. A checkbox that says "I have saved these" when saving is practically impossible is weaker than it looks.

**Counter-challenge:** T69 just closed the clipboard as a persistence surface. Reopening it in the same task creates a boundary regression and couples two decisions.

**Resolution:** Build it now, but behind the same design discipline T69 used for every other surface:

- The copy action is a **visitor-initiated button**, not an automatic write.
- The codes remain visible after copying (D2).
- T69's AC14 is narrowed from "no production file calls a clipboard API" to "only `MfaEnrollmentScreen` calls it, inside the recovery-code acknowledgement region".
- The copy button is a design-system primitive (`ActionButton`) or uses an existing one; it does not add a new primitive unless necessary.
- Copying is optional, not required before acknowledgement.

**Verdict:** Overrule the brief. Build copy-to-clipboard now. The task that asks the visitor to acknowledge they saved the codes should provide a reasonable way to save them.

### 2.4 Shared scope table for FU-T68-2?

**Brief's position:** Yes, take the unasked-for refactoring scope (D4).

**Challenge:** T70 already adds a primitive and a control. Adding a shared table and updating three predecessor suites increases the surface area of an otherwise small task.

**Counter-challenge:** The alternative is editing three files (T66, T67, T68) to remove `/acknowledge/i` and re-pinning T68's remainder case. That is more total work and more places to rot. A single asserted table is the right engineering answer.

**Verdict:** Accept the brief. Build the shared table now.

**Design of the table:**

| Task | Forbidden | Reason |
|---|---|---|
| T66 | `disable`, `regenerate`, `acknowledge` | Only provisioning URI and QR are in scope |
| T67 | `disable`, `regenerate`, `acknowledge`, `password` | Adds confirmation; password is T71's |
| T68 | `disable`, `regenerate`, `password` | Recovery codes shown once; acknowledge is T70's |
| T69 | `acknowledge` (to be removed), `disable`, `regenerate`, `password` | Persistence-only task |
| T70 | `disable`, `regenerate`, `password` | Acknowledgement gate built; disable/regenerate/password are T71/T72's |

The table should live in a file imported by the MFA suites, and each suite asserts its own row. T70's AC13 pins the table contents.

### 2.5 Undoable acknowledgement?

**Brief's position:** Open question (§6.5).

**Challenge:** If the visitor unticks the box, does the onward affordance disappear? If not, the checkbox is cosmetic. If yes, it is a real gate.

**Verdict:** Make it undoable. The affordance appears when checked and disappears when unchecked. This respects user agency and makes the checkbox a true state machine. It also gives the suite a clear behavioural case: tick → link appears; untick → link disappears.

### 2.6 Nothing is sent and nothing is stored?

**Brief's position:** Yes (D5).

**Challenge:** Should the acknowledgement at least be sent to the server? R11 only says "acknowledgement required", not "acknowledgement recorded". The server already has the hashes; it does not need an acknowledgement flag.

**Verdict:** Accept. No network request, no state mutation beyond the screen's local checkbox state.

### 2.7 No `beforeunload`?

**Brief's position:** Yes (D6).

**Challenge:** A `beforeunload` handler is the only browser-native way to block navigation. Is the acknowledgement gate strong enough without it?

**Verdict:** Accept the brief. `beforeunload` is unreliable, unsuppressable when the browser chooses, and hostile to intentional navigation. The right deliberateness device is the checkbox + onward affordance, not a browser dialog.

## 3 · The Checkbox primitive

### 3.1 Contract

```tsx
export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
  id?: string;
  'aria-describedby'?: string;
}
```

### 3.2 Why no `className`/`style` prop

Follows the design-system rule: styling lives inside the primitive. The primitive renders a real `<input type="checkbox">` wrapped in a `<label>`, so the click target and association are correct by construction.

### 3.3 Census updates

T68 added `RecoveryCodeList` and updated the census. T70 must do the same for `Checkbox`. The census file must:

1. Import `Checkbox` from the barrel.
2. Add it to the primitive list.
3. Update counts (union becomes 14, derived set becomes 9, etc.).
4. Add a render test for the checkbox if the census requires every primitive to be exercised by a screen render.

## 4 · Screen behaviour

### 4.1 State machine

After confirm succeeds and recovery codes render:

1. The warning remains visible.
2. A checkbox appears: "I have saved my recovery codes".
3. No onward affordance is visible.
4. When checked, a `TextLink` appears: "Continue to account".
5. When unchecked, the link disappears.
6. The codes remain visible in both states.
7. Copy-to-clipboard button (if accepted) appears near the codes, not near the checkbox, and is optional.

### 4.2 Focus

When the checkbox appears, focus should move to it or to the heading. When the link appears, focus should remain where the visitor is. No focus trap.

## 5 · Files

### Create

| Path | What |
|---|---|
| `frontend/src/app/ui/Checkbox.tsx` | The 17th design-system primitive |
| `frontend/src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx` | The named suite |
| `frontend/src/features/mfa/mfaScopeTable.ts` or `.tsx` | Shared asserted scope table for FU-T68-2 |

### Modify

| Path | Change |
|---|---|
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | Add checkbox, onward affordance, optional copy button |
| `frontend/src/app/ui/index.ts` | Export `Checkbox` |
| `frontend/src/i18n/catalogue.ts` | Add `mfa.savedCheckboxLabel`, `mfa.continueToAccount`, `mfa.copyCodesAction` (if copy built) |
| `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | Add `Checkbox` to census |
| `frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` | Reference shared scope table, remove `/acknowledge/i` |
| `frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` | Reference shared scope table, remove `/acknowledge/i` |
| `frontend/src/features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx` | Remove `/acknowledge/i` from remainder pin; update AC13 gate assertion |
| `frontend/src/features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx` | Narrow AC14 clipboard snapshot |

### Do not touch

- `spec/**`
- `contracts/**`
- `RecoveryCodeList.tsx`

## 6 · Acceptance criteria shape

1. After confirmation, a checkbox labelled about saving recovery codes appears.
2. The onward affordance does not appear until the checkbox is checked.
3. The onward affordance disappears if the checkbox is unchecked.
4. The recovery codes remain visible after acknowledgement.
5. No network request is sent on acknowledge.
6. No storage API is called for acknowledgement (cites T69).
7. No `beforeunload` handler is registered.
8. `Checkbox` is exported from the barrel and counted in the census.
9. The shared scope table is asserted and referenced by T66, T67, T68.
10. Copy-to-clipboard (if built) uses the clipboard API only from `MfaEnrollmentScreen` and leaves codes visible.
11. The suite forbids hand-written DOM elements in the acknowledgement region.

## 7 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Acknowledgement is cosmetic | Undoable state machine; suite asserts affordance appears/disappears |
| Acknowledgement destroys codes | D2; AC4 asserts codes remain |
| Copy-to-clipboard violates T69 | Narrow T69's snapshot, do not delete it |
| Shared table becomes new re-pin burden | Table is asserted once, each suite references its row |
| `beforeunload` smuggled in | AC9 source-scan for `beforeunload` |
| Primitive census drift | Update all census sites as T68 did |

## 8 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| 1 | Checkbox or button? | Checkbox |
| 2 | Copy now or T72? | Now, with disciplined boundary |
| 3 | Link to `account`? | Yes, labelled honestly |
| 4 | Shared scope table? | Yes |
| 5 | Undoable? | Yes |

## 9 · Deviation from the brief

The only overrule is **copy-to-clipboard now** instead of deferring to T72. The brief itself flagged this as its weakest decision. Building it now makes the acknowledgement meaningful and aligns with the accessibility goal of `font-mono`: the codes must be saveable, not just legible.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
