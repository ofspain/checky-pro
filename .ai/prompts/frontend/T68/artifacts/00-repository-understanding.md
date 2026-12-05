<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T68 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Statement** (`spec/frontend/tasks.md:134`) | *"**Recovery codes shown once.** The 10 recovery codes appear exactly once. Verifies `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce`. Cites R11."* |
| **Produces** | `artifacts/00-repository-understanding.md` |

---

## 1 · Architecture, as it bears on this task

The frontend is a single React 19 SPA served under `/app`, talking to one origin (L9) through generated
clients only (L6). There is no persistence layer here and no events: what this service "stores" is React
state and, under one narrow carve-out (L16), `sessionStorage`. That carve-out is the single most important
architectural fact for T68, because **recovery codes are the kind of thing a careless implementation would
put there.**

| Concern | Where it lives |
|---|---|
| backend calls | `api/client.ts` factories → `libs/ts/api-client`, generated in CI from `contracts/api/*.yaml` |
| 401 semantics | `api/sessionBoundary.ts` — single-flight renewal (R21, L18), and since T67 the two-term final-401 rule |
| tokens | `auth/accessToken.ts`, memory only (L3) |
| routes | `app/routes.tsx`, verbatim from `design.md` §4c (L14) |
| every element on screen | `app/ui/*` primitives; a feature renders no lowercase element |
| every word on screen | `i18n/catalogue.ts` |

## 2 · What already exists that this task touches

### 2.1 The screen is built, and T67 left the codes deliberately untouched

`features/mfa/MfaEnrollmentScreen.tsx` already does both earlier clauses of R11. Its confirm call
(`:142-153`) is the thing T68 inherits:

```ts
.POST('/accounts/me/mfa/totp/confirm', { body: { code: trimmed }, parseAs: 'stream' })
.then(({ response }) => { … })
```

**`parseAs: 'stream'` and the absence of `data` are not an oversight — they are T67's assertions**, argued
in that file's header and pinned by `enrollmentConfirmRequiresLiveCode`'s AC12: *"the ten recovery codes it
would carry are T68's to show, once."* So T68's first act is to **undo a deliberate restraint**, which
makes T67's suite the thing that must be edited first and most carefully.

T67 arrived at `parseAs: 'stream'` because a house scan (`generatedClientCallsDoNotParseBodiesTheyNeverRead`,
T175's invariant) required it of a call that reads nothing. **Once T68 reads the body, that scan requires
the opposite**, and its census row for this file must flip from `non-reader/streams` to a reader. That is a
tree-wide instrument, not T68's own.

### 2.2 What T67 forbids that T68 must unpick

| Pin | Where | What T68 must do |
|---|---|---|
| `/recovery/i`, `/recoveryCodes/`, `/acknowledge/i` forbidden in the screen | `enrollmentConfirmRequiresLiveCode.test.tsx:873` (AC12) | narrow — T69/T70 still own persistence and acknowledgement |
| `[68, 'voluntaryEnrollmentShowsRecoveryCodesExactlyOnce']` in `EXCLUDED` | `:989` (AC16) | **remove the row for 68**, exactly as T67 removed its own from T66's list |
| `/recovery/i` and `/acknowledge/i` in AC16's forbidden needles | `:1007` | narrow to T69-T72 |
| `parseAs: 'stream'` asserted present; exactly one `{ response, data }` in the file | `:861`, `:866` | both invert |
| AC12's "renders none of them, stores none of them" | `:795-849` | **this is the case T68 reverses**, and it is the sharpest edit in the task |

**This is the same shape T67 hit with T66 and it is now a pattern worth naming**: each MFA task pins a
scope exclusion over `MfaEnrollmentScreen.tsx`, a file every later MFA task must edit. A closed task's
suite is not immutable when its subject is what a shared file does not yet do.

### 2.3 The design-system layer has no list primitive

`app/ui` exports fifteen components. **None of them renders a `<ul>`, `<ol>` or `<li>`**, and `Text` is a
`<p>`. Ten codes are a list by any honest reading, and `screensRenderThroughDesignSystemPrimitivesOnly`
forbids the feature from spelling an element itself — so T68 either adds a **sixteenth primitive** or
renders ten `<Text>` elements and calls a list something it is not. That is Phase 2/3's decision, not
Phase 0's, but the constraint is fixed here: **the feature layer cannot render `<ul>`/`<li>` directly.**

`Surface` is not it — one consumer, the shell, and its header says so.

### 2.4 Tree-wide instruments this task will trip

Derived from T67's experience, where ten collisions appeared in eight files and none was predicted:

| Suite | Why T68 reaches it |
|---|---|
| `app/screensRenderThroughDesignSystemPrimitivesOnly` | a new primitive = the `PRIMITIVES` list, element-count exceptions, required utilities, focusability, the ref map, three or four counts, and the hardcoded catalogue key-set pin |
| `api/generatedClientCallsDoNotParseBodiesTheyNeverRead` | the census row flips from non-reader to reader |
| `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback` | `recovery` and `backup[-_ ]?code` are **both** in its MFA-identifier needle set; new catalogue copy and a new file will all register |
| `auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy` | every new `mfa.*` key needs a permitted-copy row |
| `features/mfa/enrollmentConfirmRequiresLiveCode` | §2.2 |
| the union/key-set pins mirrored in three other files | every catalogue addition |

## 3 · What the contract actually promises, and what it does not

`contracts/api/auth.yaml` — `POST /accounts/me/mfa/totp/confirm`, `:225-244`:

- exactly **one declared response**, a `200`, carrying `RecoveryCodesResponse`;
- `RecoveryCodesResponse` is `required: [recoveryCodes]`, `array` of `string`;
- **no `minItems`, no `maxItems`, no `pattern`, no `format`.**

**So the contract never says there are ten.** The task statement says ten, the schema *description* says
*"Returned exactly once. Never retrievable again after this response."*, and `MfaService:38` sets
`RECOVERY_CODE_COUNT = 10`. This is precisely the shape T67 met with the TOTP code — *the contract bounds
`code` at 20 characters with no `minLength` and no `pattern`, so the client may not insist on six digits* —
and the same conclusion follows: **the client renders what it is given and asserts no count.** A UI that
hardcodes ten breaks silently the day the server changes it, and the contract permits that change.

### What a recovery code looks like, measured not assumed

`MfaService:302` → `generateRawRecoveryCode()` fills `RECOVERY_CODE_BYTES = 32` bytes from `SecureRandom`
and encodes with `Base64.getUrlEncoder().withoutPadding()`. So each code is a **43-character base64url
string** over `[A-Za-z0-9_-]` — mixed case, no grouping, no hyphenated quartets.

That matters for the UI more than it looks: these are **not** the familiar `ABCD-EFGH` codes a visitor can
read aloud or retype from memory. Ten of them, 43 characters each, is 430 characters of opaque text that
must stay legible, selectable and wrappable on a phone. A layout assuming short codes, a fixed-width
column, or a tabular grid will break on real data.

## 4 · What the backend guarantees, which bounds what the UI must promise

`MfaService.confirm` (`:112-144`), read in full:

- the codes are generated **only** on the transition from unconfirmed to confirmed, which is an **atomic
  conditional update** (`confirmIfUnconfirmed`) explicitly so that *"two concurrent calls … would otherwise
  both pass verification and both generate/persist a full set of recovery codes"*;
- a `0`-row result throws `MfaAlreadyEnrolledException` (**409**) *"before any recovery code is
  generated"*;
- only the **SHA-256 hash** of each code is persisted (`RecoveryCode.create(accountId, Hashing.sha256(rawCode), now)`);
- `ConfirmResult.toString()` is overridden to `"ConfirmResult[REDACTED]"` so the raw codes cannot leak
  through a log line.

**The server has already done everything it can.** It cannot un-show a code the browser displayed, and it
cannot show one twice. `agents.md:58` — *"Recovery codes are shown exactly once."* — is therefore **a
client-side obligation with no server backstop**, which is unusual in this package and is the reason T68
exists as its own task rather than a line in T67.

The corollary that shapes the whole task: **if the visitor loses this render, the codes are gone.** Not
recoverable, not re-requestable — T72's regenerate endpoint issues a *new* set and invalidates these. So
"shown exactly once" has two halves that pull against each other, and Phase 1 must separate them: the codes
must not be shown a **second** time, and they must not be lost before the visitor has had the **first**.

## 5 · Established patterns this task follows

| Pattern | Precedent |
|---|---|
| success read from `response.ok`, never a status or a typed `error` | T59, T66, T67 — the contract declares one response |
| a body is parsed **only** when the contract declares one and the caller reads it | T66 parses `provisioningUri`; T67 streams. T68 parses |
| copy comes from `i18n/catalogue.ts`, asserted by key-set equality | every screen |
| a new element shape becomes an `app/ui` primitive, with its nature fixed inside it (rule 2) | `TotpCodeField` (T67), `QrSymbol` (T66) |
| nothing sensitive reaches `localStorage`, `sessionStorage`, IndexedDB, cookies or the clipboard | L3, L16, and T67's AC8 with a spy control |
| managed focus across MFA steps | L11, and T67's D7 asymmetry |
| scope exclusions cited by **verification name** and asserted present in `tasks.md` | T66's AC11, T67's AC16 |

## 6 · New vs existing, as a list

**New:** a way to render a list of codes (a primitive, almost certainly); catalogue keys for the codes'
heading, warning and labelling; a `confirmed` state that carries data rather than being a bare flag.

**Existing and only extended:** `MfaEnrollmentScreen.tsx`, `app/ui/index.ts`, `i18n/catalogue.ts`, the
confirm call's options, and seven or more tree-wide instruments.

**Untouched, and expected to stay so:** `routes.tsx` (L14 — this is the same screen, as T67 established),
`api/client.ts`, `api/sessionBoundary.ts`, `accessToken.ts`, `contracts/`, and `spec/`.

## 7 · Open questions for Phase 1

- **OQ-T68-1** — "exactly once" against a **re-render**: the screen re-renders on every keystroke and on
  every state change. Does "once" mean one *showing*, one *fetch*, or one *mount*? T69 and T70 constrain
  the answer and must not be pre-empted.
- **OQ-T68-2** — the codes arrive in a `200` whose only other consumer is the success message. Where do
  they live between arrival and render, given that L3/L16 forbid every durable option and T69 will assert
  it?
- **OQ-T68-3** — what happens on a **reload** of the confirmed screen? The codes are gone from the server
  by then. Is that T68's to handle, or T70's (acknowledgement) — and does the SPA owe the visitor a warning
  *before* they can lose them?
- **OQ-T68-4** — does the list need a new primitive, or does the layer's rule permit ten `Text` elements?
  §2.3 states the constraint; the choice is a design decision with a real accessibility consequence.

**Phase 0 complete.**
