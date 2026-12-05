<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T70 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T70 — Acknowledgement required |
| **Verifies** | `recoveryCodesRequireAcknowledgement` |
| **Cites** | R11 (`tasks.md:136`); `package.md:195` → **R11** |

---

## 1 · T70 closes R11, and it is the last clause

| R11 clause | task | state |
|---|---|---|
| show the `otpauth://` URI and QR | T66 | done |
| require a live code to confirm | T67 | done |
| show the 10 recovery codes exactly once | T68 | done |
| SHALL NOT store them afterwards | T69 | done |
| **…with an explicit acknowledgement** | **T70** | **this task** |

`tasks.md:136`: *"**Acknowledgement required.** The user must acknowledge the recovery codes before
continuing."*

## 2 · T68 built the absence on purpose and named this task as its owner

This is unusually clean provenance. `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx:845-853`:

```ts
it('gates completion on nothing, which is T70\'s to add and not T68\'s', async () => {
  const { container } = await enrol(codesReply(CODES));
  // No checkbox, no "I have saved these" control, no second submit. The warning informs; it does not
  // block. T70 is the task that makes the visitor act on it.
  expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  expect(submitControl(container), 'a control is still awaiting the visitor after confirmation').toBeNull();
  expect(list(container), 'nothing rendered, so these absences mean nothing').not.toBeNull();
});
```

**T70 must narrow this case, and it is a behavioural one rather than a needle list** — richer than the
shared-scan narrowing `FU-T68-2` anticipated. Three of its four assertions invert when T70 lands.

## 3 · `FU-T68-2` finally applies, and T70 is the fourth narrower

Measured: **three suites forbid `/acknowledge/i`**, each a predecessor leaving the word to this task.

| | |
|---|---|
| `enrollmentBeginShowsProvisioningUriAndQr.test.tsx:1260` | T66 |
| `enrollmentConfirmRequiresLiveCode.test.tsx:1052` | T67 |
| `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx:808, :835` | T68 |

`FU-T68-2` was registered saying the fix is **one shared asserted table**, not a per-task re-pin, and that it
belongs to whoever next narrows the scan. **That is T70.** Phase 0 of T69 established the follow-up did
*not* apply to T22 (whose deferral was prose); here it applies exactly as written.

Note the shape of the debt: T68's own predecessor-remainder pin (`:835`) asserts T66 and T67 *still* forbid
what T68 did not take. When T70 removes `/acknowledge/i` from three lists, that pin must move too — so the
cost of not fixing this is now four files per narrowing.

## 4 · There is no "continuing" to gate, which is the task's central problem

`tasks.md:136` says *"before continuing"*. Measured, **there is nowhere to continue to and no control to
continue with**:

- The confirmed branch (`MfaEnrollmentScreen.tsx:267-290`) renders heading → warning → list and **stops**.
  No button, no link, no next step.
- **One MFA route only**: `MFA_PATH = 'account/mfa'` (`routes.tsx:119`).
- `ACCOUNT_PATH = 'account'` exists but renders **`ChangePasswordScreen`** (`routes.tsx:210`) — a real
  destination, but "change your password" is an odd place to land after enrolling in MFA.
- **T68's AC13 forbids adding a route** *"for something that is part of the enrollment screen"*.

So T70 must decide what the acknowledgement gates **before** deciding how it looks, and the options are not
equivalent:

| | |
|---|---|
| gate an onward **affordance** on the same screen | no new route, keeps T68's AC13 intact |
| gate a **navigation** to `account` or `home` | needs a destination argument; `account` is change-password |
| gate **nothing**, and acknowledge for the record | satisfies the word and none of the purpose |

## 5 · The harm model, and the honest limit nobody can engineer around

The acknowledgement exists because the codes are shown **exactly once** and the server keeps only
`Hashing.sha256(rawCode)`. A visitor who leaves without saving them has lost their recovery path.

**A SPA cannot prevent that.** Browser back, closing the tab, typing a URL, and the `beforeunload` dialog
(which browsers increasingly suppress and which cannot be relied on) all bypass any in-page gate. **The
acknowledgement is a deliberateness device, not a barrier** — and the suite must say so, because claiming
otherwise is the false-protection class this pipeline keeps finding. T69's §4 limits section is the model.

## 6 · The question that decides the design

**Does acknowledging remove the codes from the screen?**

- **If it does**, a visitor who acknowledges prematurely has destroyed the only copy — the exact harm the
  warning is about, now triggered by the control meant to prevent it.
- **If it does not**, the acknowledgement is a gesture with no consequence, and "gates completion" means
  only that a button appeared.

Neither is obviously right. This is the strongest question for Phase 3 and must not be settled by default.

## 7 · No primitive exists for it

Sixteen primitives in `app/ui/`: `ActionButton`, `Banner`, `EmailField`, `FocusHolder`, `Form`, `Heading`,
`PasswordField`, `QrSymbol`, `RecoveryCodeList`, `Screen`, `StatusRegion`, `SubmitButton`, `Surface`,
`Text`, `TextLink`, `TotpCodeField`.

**There is no checkbox.** So T70 either builds the seventeenth primitive or expresses the acknowledgement
with controls that exist — and T68 asserted the *absence of both* a checkbox and a submit control, so
whichever it picks inverts a different assertion.

## 8 · "Acknowledgement" is already an overloaded word here

`design.md:54` lists *"registration, **its acknowledgement**, verify-from-link, resend verification,
password-reset request and **its acknowledgement**"* — and `REGISTER_SENT_PATH = 'register/sent'` is one of
them. In this spec an "acknowledgement" has so far meant **a screen confirming to the visitor that the
system did something** (system → user).

**T70's is the opposite direction** (user → system). Same word, inverted meaning, and a reader coming from
`design.md:54` will expect a `.../sent`-shaped screen. Phase 1 should say which sense R11 uses.

## 9 · Inherited obligations

| | |
|---|---|
| **`FU-T68-1`** | copy-to-clipboard was deferred to T70 as the owner of the gate |
| **T69's AC14** | a deliberately fragile **snapshot** asserting no production file calls a clipboard API today. Its failure message instructs T70 to *narrow it to that file and assert the gate — do not delete it* |
| **`FU-T69-1`** | the cross-tab channel payload; not T70's unless it posts something |
| **`FU-T43-2`** | the transport helper is at **ten** copies |

## 10 · Open at the end of Phase 0

1. Does acknowledging remove the codes? (§6)
2. What does the gate gate — an affordance, a navigation, or nothing? (§4)
3. Checkbox primitive, or existing controls? (§7)
4. Does T70 pay off `FU-T68-2` with the shared table, or re-pin a fourth time? (§3)
5. Does T70 build copy-to-clipboard, and if so does the gate require acknowledgement *after* copying? (§9)

**Phase 0 complete.**
