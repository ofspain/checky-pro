<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T68 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Consumes** | `artifacts/00-repository-understanding.md`, `spec/frontend/*` |
| **Produces** | `artifacts/01-specification-extraction.md` |

Every line number below was **re-derived by grep against the file**, not recalled. T67's Phase 1 draft had
seven wrong, and this project's standing lesson is that a recited table is wrong until measured.

---

## 1 · The requirement, verbatim

`spec/frontend/requirements.md:34-36`:

> R11. WHEN an authenticated user voluntarily enrolls in TOTP, THEN the SPA SHALL show the `otpauth://` URI
> and QR code, **require a live code to confirm, and then show the 10 recovery codes exactly once with an
> explicit acknowledgement.** The SPA SHALL NOT store them afterwards. Blocked on Q1. *(backend R22, R23)*

Clause 1 is **T66**, clause 2 is **T67**, and R11 splits its remainder across three tasks:

| Clause fragment | Task |
|---|---|
| *"show the 10 recovery codes exactly once"* | **T68 — this one** |
| *"The SPA SHALL NOT store them afterwards"* | T69 `recoveryCodesNeverPersistedClientSide` |
| *"with an explicit acknowledgement"* | T70 `recoveryCodesRequireAcknowledgement` |

**The split is the first thing to get right**, because the three overlap at the edges and each has a
scope-exclusion scan pointed at the others. The boundary this task adopts:

- **T68 owns the SHOWING.** All of the codes are rendered, from the one response, and no client action can
  produce a second showing.
- **T69 owns the STORAGE APIs** — the enumeration over `localStorage`, `sessionStorage`, IndexedDB,
  cookies, the clipboard.
- **T70 owns the GATE** — the visitor cannot continue until they acknowledge.

T68 therefore asserts *"they do not come back"* as a claim about **renders**, and leaves *"nothing wrote
them anywhere"* to T69, even though a single implementation satisfies both.

## 2 · LOCKED decisions in scope

Derived from `design.md`; the prompt header cites none inline.

| ID | Line | What it binds here |
|---|---|---|
| **L3** | `design.md:13` | *"Tokens in memory only … never written to storage, logs, or analytics."* Written for tokens; **the recovery codes are strictly more sensitive** — a token expires, a recovery code is a standing second factor until used. |
| **L6** | `:38` | generated client only — the body is read through `libs/ts/api-client`, never hand-parsed |
| **L9** | `:44` | single origin — nothing fetches a rendering of the codes from anywhere |
| **L11** | `:47` | *"WCAG AA, keyboard operation, managed focus across redirect and MFA steps"* — ten opaque strings must be announced as a list and reachable by keyboard |
| **L14** | `:53` | the route set is verbatim in §4c — **no new route**; this is the same screen, as T67 established |
| **L16** | `:58-60` | *"sessionStorage may hold, and only hold: (a) `state`, `nonce`, `code_verifier` and the post-login return target … (b) non-sensitive mid-task form input … **This list is the entire carve-out.**"* Recovery codes are in neither bucket, and (b) excludes them twice over — they are neither form input nor non-sensitive. |

### Standing rules from `agents.md`

| Line | Rule | Bearing |
|---|---|---|
| **`:58`** | *"Recovery codes are shown exactly once."* | **the task, in five words** |
| `:80-81` | *"The only sanctioned client-side storage for sensitive data is sessionStorage, and only for the PKCE and resume state listed in `design.md` L16. Nothing else is persisted client-side."* | T69's, but it bounds T68's implementation |
| **`:82`** | *"Never log or send to analytics: tokens, PINs, **recovery codes**, API keys, passwords, or PII."* | **names this task's subject explicitly** — the only `agents.md` rule that does |
| `:95-96` | keyboard-operable, managed focus, async results announced through a live region | L11's enforcement |

## 3 · What the contract promises — and the three things it does not

`contracts/api/auth.yaml:225-244` declares **one** response for the confirm operation, a `200` carrying
`RecoveryCodesResponse`, which is `required: [recoveryCodes]`, an `array` of `string`.

| The client might assume | The contract says |
|---|---|
| there are **ten** | **no `minItems`, no `maxItems`.** Only `tasks.md:134`, the schema *description* and `MfaService:38`'s `RECOVERY_CODE_COUNT = 10` say ten |
| they have a **shape** | **no `pattern`, no `format`, no `maxLength`** |
| a failure is **typed** | **no error response is declared at all** — exactly as T67 found, so `response.ok` and nothing else |

**This is the same trap T67 met and the same answer.** There, the contract bounded the TOTP code at 20
characters with no `minLength` and no `pattern`, so the field could not insist on six digits. Here, the
client **renders what it is given and asserts no count**. A UI that hardcodes ten, or lays out a
two-by-five grid, breaks silently the day the server changes `RECOVERY_CODE_COUNT` — and the contract
permits that change without a version bump.

### What a code actually looks like, measured

`MfaService:302` fills `RECOVERY_CODE_BYTES = 32` bytes from `SecureRandom` and encodes
`Base64.getUrlEncoder().withoutPadding()`. Each code is **43 characters over `[A-Za-z0-9_-]`**, mixed case,
ungrouped. Ten of them is **430 characters of opaque text**. Any layout that assumes a short, speakable,
hyphenated code is wrong on real data.

## 4 · What the server guarantees, and the one thing it cannot

From `MfaService.confirm`:

- the codes exist **only** as the return value of the unconfirmed→confirmed transition, which is an atomic
  conditional update *precisely* so two concurrent calls cannot both mint a set;
- a second confirm throws `MfaAlreadyEnrolledException` (**409**) *"before any recovery code is
  generated"*;
- only `Hashing.sha256(rawCode)` is persisted;
- `ConfirmResult.toString()` is `"ConfirmResult[REDACTED]"`.

**The server cannot un-show a code the browser rendered, and it cannot ever show one again.** So
`agents.md:58` is a client obligation **with no server backstop** — the only rule in this package of which
that is true — and that is what makes T68 a task rather than a line in T67.

**The consequence that shapes every decision below:** if this render is lost, the codes are gone. T72's
regenerate issues a *different* set and invalidates these. So *"exactly once"* has two halves pulling
against each other — **not a second time**, and **not zero times** — and a design that optimises only the
first fails the visitor.

## 5 · Acceptance criteria (draft for Phase 2)

| # | Criterion | Source |
|---|---|---|
| AC1 | On a `200`, **every code in the response** is rendered — compared against the response, never against a constant | R11, §3 |
| AC2 | The count is **not** asserted by the client: a response with 3, 10 or 17 codes renders all of them | §3 |
| AC3 | They are rendered **only** in the confirmed state — absent before the confirm call and absent on any failure | R11 |
| AC4 | **No second showing by any client action**: a remount does not restore them, and no second request fetches them | `agents.md:58` |
| AC5 | The confirm call is still sent **once** (T67's D6 guard survives the change from stream to parsed) | T67 AC7 |
| AC6 | The codes reach **no console and no analytics sink** | **`agents.md:82`** |
| AC7 | A `200` whose body carries **no codes** is not reported as a plain success — the enrollment is confirmed and the codes are unrecoverable, which the visitor must be told | §3, §4 |
| AC8 | The list is announced **as a list** and is keyboard-reachable; focus is managed into the new state | L11, `agents.md:95-96` |
| AC9 | Every word is a catalogue key; set equality holds; no literal sentence in production source | L11, house pattern |
| AC10 | The feature renders **no lowercase element** — the list is a design-system primitive | `screensRenderThroughDesignSystemPrimitivesOnly` |
| AC11 | **No new route**, no second origin, nothing fetched to display them | L14, L9 |
| AC12 | Nothing owned by **T69, T70, T71, T72** is built — cited by verification name and asserted present in `tasks.md` | scope |

## 6 · Open questions

- **OQ-T68-1 — what is a "showing"?** A controlled input re-renders the subtree on every keystroke; the
  codes would re-render with it. "Once" cannot mean one React render. The reading taken here is **one
  arrival and one reachable display**: the response is consumed once, and no client action produces the
  codes again. Phase 2 must state this, because AC4 is otherwise untestable.
- **OQ-T68-2 — where do the codes live between arrival and render?** React state is the only option L3/L16
  leave, and T69 will assert that it stayed the only one. Confirm in Phase 2 that `confirmed` carries data
  rather than being a bare flag — T67's status union has no room for a payload today.
- **OQ-T68-3 — a reload is a silent total loss, and nothing currently warns.** On reload the screen
  remounts, calls begin, and the server answers that an enrollment already exists; the visitor sees a
  *begin failure*, not their codes, which are now unrecoverable. Does T68 owe a warning ("save these now —
  they will not be shown again"), or is that T70's acknowledgement copy? **Recommendation: the warning is
  T68's** — it is part of showing them responsibly and asserts no gate — while the gate that *enforces* it
  is T70's.
- **OQ-T68-4 — one primitive or ten `Text` elements?** `app/ui` exports fifteen components and **none
  renders `<ul>`, `<ol>` or `<li>`**; `Text` is a `<p>`. Ten `<p>` elements are not a list to a screen
  reader, which would announce ten unrelated paragraphs instead of "list, 10 items". **Recommendation: a
  sixteenth primitive**, with the element choice fixed inside it per rule 2.
- **OQ-T68-5 — a copy-to-clipboard control?** The visitor's real need: 430 characters of opaque text is not
  retypable. But T67's AC8 scans these files for `navigator.clipboard`/`writeText` as a persistence API,
  and the clipboard is readable by other applications. **Recommendation: do not build it in T68.** It is
  not in the task statement, it would force T67's scan to be narrowed for a convenience rather than a
  requirement, and T70 — which owns the acknowledgement — is the task that can argue for it properly.

## 7 · Scope exclusions, cited by verification name

| Task | Verification | What stays out |
|---|---|---|
| 69 | `recoveryCodesNeverPersistedClientSide` | the storage-API enumeration |
| 70 | `recoveryCodesRequireAcknowledgement` | the gate, and any "I have saved these" control |
| 71 | `disableMfaRequiresPasswordAndCode` | disabling, and any password field |
| 72 | `regenerateRecoveryCodesShowsOnce` | `POST /accounts/me/mfa/recovery-codes` |

## 8 · The spec's stale markers, logged again and not fixed

`requirements.md:36` marks R11 *"Blocked on Q1"*; `design.md:128` lists `accounts/me/mfa/totp/confirm`
under *"Not present in `auth.yaml` (do NOT invent)"* while `design.md:30` of the same document says those
endpoints *"are now built … all in `auth.yaml`"*, and `auth.yaml:225` declares it. Four locations, one
self-contradiction, carried since T67's Phase 1. **Logged, never fixed — `spec/` is never modified.** T66
and T67 both shipped against these markers and closed PASS.

**Phase 1 complete.**
