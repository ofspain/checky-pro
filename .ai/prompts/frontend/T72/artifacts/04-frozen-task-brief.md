<!-- MODEL: Claude Opus 5 — Phase 4 (Freeze). FROZEN. -->

# frontend · T72 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Task** | T72 — Regenerate shows once (R13) |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/03-design-challenge.md` |
| **Produces** | `artifacts/04-frozen-task-brief.md` |
| **Status** | **FROZEN** — this is the only specification Phases 5–13 use |

## 0 · This phase measured, it did not infer

The `infra/local` stack was up, so every undocumented shape on this path was measured against the running
server with a freshly enrolled account. **Five of the six measurements confirmed the design; one changed
it.**

| Request | Measured response |
|---|---|
| correct password + live code | **200**, `keys=['recoveryCodes']`, **10 codes, each 43 characters** |
| the same again | **200**, 10 codes, **0 of 10 overlapping the first set** |
| wrong password | **400** `…/problems/current-password-mismatch` · "Current password is incorrect" |
| wrong code | **401** `…/problems/mfa-invalid-code` · "TOTP code is invalid" |
| **code field missing, or whitespace-only** | **400 `…/problems/validation-error`** · "Validation failed" |
| no confirmed enrollment, **right** password | **404** `…/problems/mfa-not-enrolled` · "MFA is not enrolled" |
| no confirmed enrollment, **wrong** password | **400** `current-password-mismatch` — the password check really is first |
| every failure above | `application/problem+json`, and **no `www-authenticate` header on any of them** |

Two consequences carried into the decisions below: **a 400 on this path is ambiguous** (D2), and the
server's own replacement is total (D7), which is what makes disjoint test fixtures a measurement rather
than a convention.

## 1 · Decisions — FROZEN

### D1 · A distinct `'regenerated'` status. **Not** a reuse of `'confirmed'` — Phase 3 §3.3 is overruled

Phase 3 proposed `setStatus('confirmed')` on regenerate success, to reuse the codes display. The display
should indeed be reused. The **state** must not be, because `'confirmed'` carries two sentences that are
false after a regeneration:

- `StatusRegion` renders `mfa.confirmSuccessMessage` — **"Your authenticator app is set up."** Nothing was
  just set up; the app has been set up for some time and the visitor replaced their codes.
- `<Heading>` renders `mfa.heading` — **"Set up an authenticator app"**, to a visitor who already has one.

**And 12 existing assertions across the MFA suites reference `confirmSuccessMessage`**, so reusing
`'confirmed'` would make a dozen enrollment claims pass for a regeneration path.

**Frozen shape:**

```ts
status: … | 'regenerating' | 'regenerated'
const showingCodes = status === 'confirmed' || status === 'regenerated';
```

The codes block, the warning, `RecoveryCodeList`, the copy control and the acknowledgement gate key off
`showingCodes`. `codesMissing` widens with it. `mfa.confirmSuccessMessage` stays keyed to `'confirmed'`
alone; `'regenerated'` announces its own key. The heading condition gains `'regenerating'`/`'regenerated'`.

**Every condition stays outside `t()`** — a key reached through `t(cond ? 'a' : 'b')` is invisible to the
catalogue scans, measured in T71.

### D2 · The 400 is mapped by problem `type`, not by status — **the measurement forced this**

A 400 on this path is **either** `current-password-mismatch` **or** `validation-error` (a missing or
whitespace-only `code`). Mapping 400 → "that is not your current password" by status alone would, in the
second case, tell the visitor their password was wrong when the server never looked at it.

The client's own completeness guard (AC2) makes `validation-error` unreachable from this screen — which is
exactly what R13's "before" buys — so this is **defence against the guard regressing**, and it is cheap:
the success path already clones and parses, so the failure path does the same.

```
400 + type current-password-mismatch → 'password'
400 + any other type                 → 'unknown'
401                                  → 'code'
404                                  → 'not-enrolled'
anything else / transport            → 'unknown'
```

**This is the first failure-path problem-`type` read in this tree**, and the reason is recorded against
`confirmFailureMessage`'s opposite choice: that line uses one message for four failures *because* no
declared `type` tells them apart. Here one does, and it was measured.

### D3 · `parseAs: 'stream'` **plus** `response.clone().json()`, census row `reader` / `streams: true`

**This corrects my own Phase 1 §4 and Phase 2 claim** that "this call reads a body, so unlike T71's DELETE
it is not a `parseAs: 'stream'` call". Read from source: T68's confirm call is
`.POST(…, { body, parseAs: 'stream' })` and then reads `await response.clone().json().catch(() => undefined)`.
Its own comment states the convention — *"The census row for this call is `reader` / `streams: true` … the
invariant that census enforces is about NON-readers that fail to stream, so this shape satisfies it rather
than evading it."* T72 follows that exact shape. Phase 3 §4.4 reached the right call with muddled
reasoning; this is the reasoning.

### D4 · The affordance is an `ActionButton` on the `'offering'` view, and the primitive sets its own type

Phase 3 §2.1–2.3 accepted: the affordance belongs on the enrolled-management view, below the disable form;
not on the post-enrollment `'confirmed'` view, and not after a successful disable (there is nothing left to
regenerate).

**Correction to Phase 3 §4.1:** the implementer does not set `type="button"`. `ActionButton` sets it
*inside itself* and it is deliberately not a prop — its header says so, citing the same rule-2 reason
`SubmitButton` sets `type="submit"` internally. The affordance is safe inside the form because of the
primitive, not because of the screen.

### D5 · The gate re-arms by explicit reset

Phase 3 §3.3's mechanism, kept. On a 200: replace `recoveryCodes`, `setAcknowledged(false)`,
`setCopyOutcome('untried')`, clear both credentials, `setStatus('regenerated')`. **This resolves
`OQ-T72-2`:** both reset, and by explicit assignment rather than by remount.

### D6 · One request per action, guarded by a **ref**

T71 measured that two clicks dispatched before React commits the first `setStatus` both pass a `status`
guard. The cost here exceeds a duplicate: a second POST **replaces the set the visitor is reading**, so the
codes on screen silently stop working. The ref is raised **after** the completeness check — T71's second
bug was latching it before, which wedged the form after one local refusal.

### D7 · Disjoint fixtures, and the measurement that makes it one

Two successive regenerations shared **0 of 10** codes. So AC5's disjoint fixtures mirror the server rather
than merely easing a test: a shared fixture would collapse "the new set is shown" and "the old set is gone"
into one assertion.

### D8 · Credentials: code trimmed, password not

T71's asymmetry, unchanged and now independently justified on this path: the measured 400
`validation-error` for a whitespace-only code is precisely what the client's trim-and-refuse avoids, while
a password may legitimately contain spaces and only the server may judge it.

### D9 · `'POST /accounts/me/mfa/recovery-codes'` joins `AUTH_FINAL_401_OPERATIONS`

Measured: the 401 carries **no `www-authenticate`**, so `isFinal401`'s membership-and-no-challenge rule
applies. Without the entry a mistyped digit renews, re-sends, takes the second 401 as final and ends the
tab's session. **Both halves must be tested** — a 401 *with* a challenge must still renew, or an expired
token on this path would read as a wrong code forever.

### D10 · No client bound on `currentPassword`

As frozen for T71, for the same two reasons: `PasswordField` has no `maxLength` prop, and adding one would
edit `app/ui/**`, which this task's file list forbids.

## 2 · Out of scope — FROZEN

`FU-T71-1` (T71's 404 → "try again"; found in this task's Phase 0, recorded, **not fixed here**) ·
`confirm`'s render-value guard (T67's) · `FU-T43-2` · `FU-T70-1` · `R26` · T70's AC12 parse gap · every
`spec/**` edit including the stale "Blocked on Q1" markers and `design.md:127-129` · `contracts/**` ·
`libs/ts/api-client/src/generated/**` · `app/ui/**` · `api/sessionBoundary.ts` · `app/routes.tsx`.

## 3 · Acceptance criteria — FROZEN

| # | Criterion |
|---|---|
| **AC1** | The regenerate affordance appears on the enrolled (`'offering'`) view and nowhere else — not on `'ready'`, not on `'confirmed'`, not on `'disabled'`. |
| **AC2** | **No request leaves without both credentials.** Whitespace-only code → local refusal; whitespace-only password → sent. |
| **AC3** | Exactly one `POST /accounts/me/mfa/recovery-codes` per action, body exactly `{currentPassword, code}`; a double submit sends one. |
| **AC4** | The 200's codes are **all** rendered, exactly once, never re-fetched; the client assumes no count. |
| **AC5** | **The new set replaces the old**: every second-set code renders, **no first-set code renders**, fixtures disjoint. |
| **AC6** | **The gate re-arms and the copy outcome resets** on success; a gate passed for the first set does not carry over. |
| **AC7** | No storage write, nothing in the URL, nothing left in the DOM; both credentials cleared on success. |
| **AC8** | 400 `current-password-mismatch` → password; **400 any other type → unknown**; 401 → code; **404 → "MFA is not enrolled", stated as that and never as "try again"**; transport → unknown. **Every failure leaves the existing codes display untouched**, because the server mutated nothing. |
| **AC9** | The operation is declared final-401 and **both halves** of `isFinal401` hold. |
| **AC10** | The new set is **announced in the live region**; focus moves to the heading on view change and to the refused field on rejection. |
| **AC11** | All copy from the catalogue, every condition outside `t()`; no new route. |
| **AC12** | The six predecessor scans no longer forbid what R13 requires; T70's union is re-stated; the screen reaches **no further** MFA endpoint. |
| **AC13** | The header records the limits: what the client cannot know, why "exactly once" is a claim about this client, and the measured 400 ambiguity. |
| **AC14** | One `<Form>` spelling; the budget still permits one; its reason names R11 clause 2, R12 **and R13**. |
| **AC15** | `'regenerated'` does **not** announce `mfa.confirmSuccessMessage` and does **not** render `mfa.heading` — D1's whole point, and the thing a reuse of `'confirmed'` would have got wrong silently. |

## 4 · Measurement artefacts

`measure72.py` and `measure72b.py` in the session scratchpad; the dev account is local-only and its
credentials are not reproduced here or in any committed file.

**FROZEN. Ready for Phase 5.**
