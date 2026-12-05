<!-- MODEL: Claude Opus 5 — Phase 4 (Freeze Task). -->

# frontend · T71 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Task** | T71 — Disable needs password and code |
| **Verifies** | `disableMfaRequiresPasswordAndCode` |
| **Consumes** | `artifacts/03-design-challenge.md` (Kimi 2.7) |
| **Status** | **FROZEN** |

Kimi resolves all three open questions and **its central choice is adopted.** Its load-bearing premise is
**verified against the backend's own source**, and **two of its recommendations are impossible as
written** (§3).

**Docker came up for the first time in this package's history, so this phase measured the server instead
of reasoning about it.** That closed T67's carried manual check (§2.1), proved the entry in
`AUTH_FINAL_401_OPERATIONS` is necessary rather than prudent (§2.2), and **found two test fixtures
asserting a problem shape the server has never sent** (§2.3).

---

## 1 · Phase 3, verified

| claim | verdict |
|---|---|
| **Option B — read the 409 from `begin`** (§2.4) | ✅ **adopted**, and cheaper than argued — §4 |
| the 409 is side-effect-free (§2.2) | ✅ **verified in the server's source** — §4.1 |
| predecessor cases break on the 409 branch (§2.5) | ✅ **confirmed by reading them** — §6 |
| one conditionally-rendered `<Form>` (§3.1) | ✅ adopted, with the reason corrected — §5 |
| the L2 prose must be rewritten (§3.2) | ✅ adopted; wording frozen in §5.1 |
| `'pending' \| 'enroll' \| 'disable'` view, separate `disableStatus` (§5) | ✅ adopted |
| 401 is final; assert membership (§6.5) | ✅ **and now measured, not inferred** — §2.2 |
| **`maxLength={PASSWORD_MAX_LENGTH}` on `PasswordField`** (§4.1) | ❌ **impossible twice over — §3.1** |
| **the `DELETE` call as written** (§6.3) | ❌ **missing `parseAs: 'stream'` — §3.2** |
| *"400/401 shows failure"* as one outcome (§6.4) | ⚠️ **the two differ in meaning — §2.2, D7** |

## 2 · What the running stack says

Measured 2026-12-05 against `infra/local` (auth on its debug port), with a real PKCE-issued token from
`infra/local/bin/dev-account`:

| probe | status | `WWW-Authenticate` | body |
|---|---|---|---|
| malformed bearer, any body | **401** | **present** — `Bearer error="invalid_token"` | **empty** (`Content-Length: 0`) |
| valid bearer, **wrong password**, right code | **400** | **absent** | `problem+json` — `…/current-password-mismatch`, *"Current password is incorrect"* |
| valid bearer, right password, **wrong code** | **401** | **absent** | `problem+json` — `…/mfa-invalid-code`, *"TOTP code is invalid"* |
| valid bearer, `POST …/totp` on a confirmed account | **409** | absent | `problem+json` — `…/mfa-already-enrolled`, *"MFA is already enrolled"* |

### 2.1 · This closes T67's carried manual check

T67's **D1** holds that a 401 is final iff the operation is in `AUTH_FINAL_401_OPERATIONS` **and** the
response carries no `WWW-Authenticate`. Its second term rested on a measurement from 2026-10-31 that five
reviews carried as unverified because Docker was never up.

**Both shapes are now measured on T71's own path, and they are exactly as D1 describes:** the
token-rejection 401 carries the challenge and an empty body; the credential-rejection 401 carries no
challenge and a `problem+json` document. **D1 is verified, and T67's manual check is closed.** `F6` — that
`WWW-Authenticate` is not CORS-safelisted — is **untouched** by this: the header is there to be read
today, and the risk is only that a future cross-origin surface cannot read it.

### 2.2 · The `AUTH_FINAL_401_OPERATIONS` entry is necessary, not prudent

**A wrong TOTP code really answers `401`.** So without the entry, the session boundary renews, re-sends,
and reports the session over — **one mistyped digit signs the visitor out and tells them something
false.** That was inference in Phases 0–2. It is now measurement.

**And the two rejections are distinguishable by status, which Phase 3 treated as one case:** wrong
password is **400**, wrong code is **401**. Both carry a `type`. Frozen as **D7**.

### 2.3 · Two fixtures assert a problem shape the server has never sent

`voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx:153` and
`recoveryCodesRequireAcknowledgement.test.tsx:182` both send:

```
type: 'urn:themistra:mfa-already-enrolled', title: 'MFA already enrolled'
```

**The server sends `https://checky.pro/problems/mfa-already-enrolled`, titled *"MFA is already
enrolled"*.** Both the scheme and the title are wrong, and the error is localized: every other
problem-type literal in the tree uses the real `https://checky.pro/problems/…` form, and
**`api/problemDetail.ts:66-67` reads `problem.type` in production.**

**Harmless today, dangerous under Option B.** Nothing reads the type on the begin path — the screen
collapses every non-ok response into one failure. **But T71 branches on this exact response**, and if it
branched on the `type`, it would branch on a string the server never sends while every test passed
against a fixture carrying the same false value. A mutation of that string would be killed by nothing
real.

**Frozen: T71 branches on the HTTP STATUS, never on the problem type (D3), and both fixtures are
corrected to the measured shape.**

## 3 · Phase 3's two impossible recommendations

### 3.1 · `maxLength` on `PasswordField` — wrong twice

> *"Import it and pass `maxLength={PASSWORD_MAX_LENGTH}` to `PasswordField`."* (§4.1)

- **`PasswordField` has no `maxLength` prop.** Measured: zero occurrences. Its props are `label`, `value`,
  `onChange`, `aria-invalid`, `aria-describedby`.
- **`PASSWORD_MAX_LENGTH` does not exist.** `features/account/passwordLength.ts` exports
  `countCodePoints`, `ADVISORY_MINIMUM_CODE_POINTS` and `ADVISORY_MAXIMUM_CODE_POINTS`.
- And adding the prop would require editing `app/ui/**`, which **Phase 3's own §8 forbids**.

**Frozen (D8): no client-side bound.** The field is unbounded exactly as `ChangePasswordScreen`'s is
today, and the server enforces 128 — which `OQ-T55-6` already calls *"documentation, not the
enforcement"*. A `maxLength` attribute also silently truncates a paste, which for a password manager's
long passphrase is a worse failure than the server's 400.

### 3.2 · The `DELETE` call omits `parseAs: 'stream'`

`api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` classifies every call site as reader or
non-reader and requires `parseAs: 'stream'` on non-readers. A 204 has no body to read, so the call is a
non-reader. **Frozen: `parseAs: 'stream'` on the `DELETE`** — but see D7: the screen *does* read the
problem body on failure, so the classification must be confirmed against that suite's own rule rather
than assumed, and whichever way it falls is a **measured** choice in Phase 5.

## 4 · Option B is adopted, and it is not a probe

Kimi frames Option B's cost as *"a write used as a read … every arrival at `/app/account/mfa` calls begin
and gets 409."*

**That is the status quo since T66, not a cost T71 introduces.** `MfaEnrollmentScreen.tsx:154-169` calls
`POST /accounts/me/mfa/totp` in a `useEffect` on mount, and the current code never looks at the status:

```ts
const uri = response.ok ? (data?.provisioningUri ?? '') : '';
setStatus(uri === '' ? 'failure' : 'ready');
```

**So T71 adds no request.** It reads the status code of a response the screen has already been receiving
and discarding since T66. The main objection to Option B does not apply, which makes the choice clearly
right rather than least-bad.

### 4.1 · The premise, verified in the server's source

`MfaService.beginEnroll` (`services/auth/.../mfa/MfaService.java`), `@Transactional`:

- a **confirmed** enrollment → `throw new MfaAlreadyEnrolledException()` **before any write**. So the 409
  Option B reads is **genuinely side-effect-free**. ✅
- an **abandoned unconfirmed** one → *deleted and replaced* in the same transaction, which is where T70's
  note that *"a replay … has rolled"* comes from. **That branch is not the one Option B reads**, and the
  distinction is what makes the design safe. Kimi's blanket *"returns 409 without side effect"* is true
  only of the confirmed case — the case that matters here.

## 5 · One `<Form>` — and the reason is the scan's, not the render's

Phase 3 says one form suffices because *"only one of the two UIs is visible at a time."* **The credential
budget is a SOURCE scan** (`CREDENTIAL_SOURCE_PATTERNS`, `/<\s*form\b/gi`, case-insensitive so `<Form>`
counts), so what it counts is `<Form>` **spellings in the file**, not what renders. Two conditionally
rendered forms would still read as two.

**Frozen (D5): exactly one `<Form>` spelling in `MfaEnrollmentScreen.tsx`, with conditional children**, so
the permitted count stays `1`. The suite pins the count, so a second form fails loudly.

### 5.1 · The L2 sentence, frozen

The table's header says *"the SPA collects a password exactly once, to create an account, and never to
authenticate one."* **T71 makes it false.** Frozen replacement, in three clauses:

1. the SPA **never** collects a password for **interactive login** — L2, SAS-hosted, and the DOM scan
   proves the sign-in surfaces clean independently of this table;
2. it collects one to **create** an account (R1, T43);
3. it collects one to **re-authenticate the holder of an authenticated session** before a destructive
   account-management action the spec requires it for — **R12 here**, in R12's own words.

**The distinction that survives is login versus management, not once versus more than once.**

## 6 · The predecessor cases break, and narrowing is frozen

`voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx:384-399` — *"shows nothing on a remount,
because a confirmed enrollment cannot be begun again"* — answers begin with `ALREADY_ENROLLED` and then
**waits on `en.mfa.beginFailureMessage`**. Under D1 that message no longer appears, so the case would hang
rather than fail cleanly.

**Frozen: narrowed, not deleted** — it keeps every claim that is still its own (no list, no warning, no
code survives the remount) and stops waiting on a message that is now T71's management UI. Its comment
explains *why* it remounts; that reasoning is still correct and stays. The same treatment for T70's
no-codes case where it relies on the 409 rendering a failure.

## 7 · Frozen decisions

| # | |
|---|---|
| **D1** | the screen reads `begin`'s status: **201 → enroll, 409 → disable**, anything else → the existing begin failure. **No new request** |
| **D2** | the disable surface lives on `/app/account/mfa`; **no new route** (L14) |
| **D3** | branch on the **HTTP status**, never on the problem `type`; and **both lying fixtures are corrected** (§2.3) |
| **D4** | `view: 'pending' \| 'enroll' \| 'disable'`, and a **separate** `disableStatus` — the flows stay orthogonal |
| **D5** | **exactly one `<Form>` spelling** in the file, conditional children (§5) |
| **D6** | **no request while either field is empty or whitespace-only** — R12's *"before calling"*, and the task's central claim |
| **D7** | **400 and 401 are different failures** and the screen may say so: wrong password vs wrong code, both on one's own authenticated account, so L4's enumeration-safety does not apply. The copy is the screen's choice; **conflating them is not frozen as required** |
| **D8** | **no client-side `maxLength`** (§3.1) |
| **D9** | `'DELETE /accounts/me/mfa/totp'` joins `AUTH_FINAL_401_OPERATIONS`; the suite asserts **membership**, not merely the behaviour |
| **D10** | neither value is persisted, URL-borne, or left in the DOM after success (L3, L16) |
| **D11** | focus to the heading when the view switches and on success; **on failure focus the field**, as T67 settled for its own retry |
| **D12** | the L2 sentence is rewritten per §5.1 |
| **D13** | predecessors are **narrowed, not deleted** (§6) |

## 8 · Frozen acceptance criteria

Phase 2's twelve, amended by Phase 3 and this phase:

| AC | |
|---|---|
| **AC1** | **409 → the disable form** with a password field and a code field; **201 → enrollment**, unchanged |
| **AC2** | **no request while either value is empty or whitespace-only** (D6) |
| **AC3** | exactly one `DELETE /accounts/me/mfa/totp`, body exactly `{ currentPassword, code }` |
| **AC4** | 204 reports success **in the live region** and the form stops being offered |
| **AC5** | **400 and 401 both keep the form usable** and neither claims the session ended (D7) |
| **AC6** | neither value persisted, in a URL, or in the DOM after success |
| **AC7** | **membership** in `AUTH_FINAL_401_OPERATIONS` is asserted, and the 401 neither renews nor signs out — **with and without** a `www-authenticate` header, the two halves of `isFinal401` |
| **AC8** | keyboard-operable; focus per D11 |
| **AC9** | catalogue-only copy; no primitive carries copy |
| **AC10** | no new route |
| **AC11** | T70's union re-stated, in both directions |
| **AC12** | the limits written down: what the client cannot know about enrollment, and that the 409 is the only signal |
| **AC13** | **the corrected fixtures are pinned** to the measured problem shape, so a future fixture cannot drift back (§2.3) |
| **AC14** | **one `<Form>` spelling** and the credential budget's count (§5) |

## 9 · Not this task's

T72's regenerate (R13) · `FU-T43-2` · `FU-T70-1` · `FU-T69-1` · the five stale `spec/` markers ·
`recoveryCodes` having no `minItems` · `app/ui/**` · `contracts/**` · **`F6`**, which this phase leaves
exactly as it found it.

**Phase 4 complete — FROZEN.**
