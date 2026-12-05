<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T68 · Phase 2 — Task Implementation Brief

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Consumes** | `artifacts/00-repository-understanding.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/02-task-implementation-brief.md` |

---

## 1 · The shape of the task in one paragraph

The confirm call already happens and already succeeds. Its `200` already carries the codes. **T68 changes
four lines of request handling, adds one design-system primitive, adds four catalogue keys, and then spends
most of its effort on instruments** — unpicking T67's deliberate restraint and satisfying a tree-wide
census that currently asserts, correctly, that this screen reads nothing.

## 2 · Resolved open questions

### OQ-T68-1 — what counts as a "showing" · **RESOLVED**

**One arrival and one reachable display.** Not one React render: the screen re-renders on every keystroke
in the code field, and the codes would re-render with it. The testable form of `agents.md:58` is:

1. the response is consumed exactly once (T67's D6 in-flight guard already gives this), and
2. **no client action produces the codes a second time** — a remount does not restore them, and nothing
   issues a second request for them.

AC4 is written against (2), because (1) is already T67's and a case asserting it here would be measuring
the predecessor.

### OQ-T68-2 — where the codes live · **RESOLVED**

**A separate `useState<readonly string[]>([])`, exactly as `provisioningUri` is a separate state beside the
status.** T67's union is a flat status with payloads held alongside it, and its header gives the reason:
two unions *"would have made every render branch ask two questions and would have left the illegal
combinations expressible."* Adding a payload to one arm of that union would reintroduce the thing it was
flattened to avoid. React state is also the **only** option L3 and L16 leave open, and T69 exists to assert
that it stayed the only one.

### OQ-T68-3 — the silent total loss on reload · **RESOLVED: the warning is T68's**

Today, a reload of the confirmed screen remounts, calls begin, gets an already-enrolled answer, and shows
a **begin failure**. The codes are gone, unrecoverable, and nothing warned the visitor that the render they
were looking at was the only one they would get.

T68 adds the **warning**; T70 adds the **gate** that enforces it. The warning asserts no behaviour and
blocks nothing, so it does not annex T70, and showing a one-time secret without saying it is one-time is
not "showing it responsibly" under any reading of R11.

### OQ-T68-4 — a sixteenth primitive · **RESOLVED**

`app/ui` exports fifteen components and **none renders `<ul>`, `<ol>` or `<li>`**; `Text` is a `<p>`. Ten
`<p>` elements are **not a list** to a screen reader — it announces ten unrelated paragraphs rather than
"list, 10 items", and a visitor who cannot see the screen has no way to know how many codes there are or
when the set ends. That is an L11 failure, not a style preference.

So: **`app/ui/RecoveryCodeList.tsx`**, modelled on `QrSymbol`'s prop shape (`{ codes, label }`, `label` a
`string` used as the accessible name, matching `QrSymbol`'s `label: string` at `:43`), rendering
`<ul aria-label={label}>` with one `<li>` per code. Rule 2: the element choice lives inside the primitive.
Rule 3: the screen supplies the label from the catalogue.

### OQ-T68-5 — no copy-to-clipboard · **RESOLVED: not in T68**

The need is real — 430 characters of opaque base64url is not retypable — but it is **not in the task
statement**, the clipboard is readable by other applications on the device, and building it would force
T67's AC8 persistence scan (which names `navigator.clipboard` and `writeText`) to be narrowed for a
convenience rather than a requirement. **T70 owns the acknowledgement and is the task that can argue for it
properly.** Logged as **FU-T68-1**.

## 3 · Design decisions

| # | Decision |
|---|---|
| **D1** | The confirm call **parses its body**: `parseAs: 'stream'` is removed and the handler destructures `{ response, data }`. This is the direct reversal of T67's D11 and must be argued in both files. |
| **D2** | `setRecoveryCodes(data?.recoveryCodes ?? [])` — optional-chained, because `data` is `undefined` on a non-`2xx` and the client never assumes a body it did not get. |
| **D3** | **The client asserts no count.** No `.slice()`, no `length === 10` check, no grid sized for ten. The contract declares no `minItems`/`maxItems`, so ten is the server's current constant and not a promise. |
| **D4** | A `200` with **no codes** is not a plain success. The enrollment *is* confirmed — the server said so — so reporting a failure would be false and would invite a retry that answers 409. It renders the success line **plus** a distinct line saying the codes could not be shown. The copy names no remedy, because the client has none to offer and `regenerate` is T72's word. |
| **D5** | The codes render **only** in the `confirmed` branch, which T67 already made exclusive: that branch unmounts the QR, the URI and the field (T67's D4). The codes replace a secret with no remaining use — a pleasing symmetry, and it means nothing has to be added to the `ready`/`confirming`/failed branch. |
| **D6** | **Focus is unchanged** — the heading, as T67's D7 set it for the confirmed state. The success line is in a live region and the heading precedes the warning and the list in reading order, so a screen reader reaches all three. Moving focus onto the list would skip the warning, which is the one thing the visitor must not miss. |
| **D7** | The warning is **copy, not a gate**: a `Text` the visitor can read and ignore. T70 makes it binding. |
| **D8** | **No new route** (L14), no second origin (L9), no second request. The codes come from the response already in hand. |

## 4 · Catalogue keys

Four, all in the `mfa.` group:

| Key | Why it exists |
|---|---|
| `recoveryCodesHeading` | names what the list is |
| `recoveryCodesWarning` | **the one-time nature, said plainly** — OQ-T68-3 |
| `recoveryCodesAccessibleName` | the `<ul>`'s accessible name, as `qrAccessibleName` is the symbol's |
| `recoveryCodesMissingMessage` | D4's distinct line |

The `mfa.` prefix matters beyond tidiness: `loginChallengeRunsInsideSasFlowAndResumesAtCallback` and
`sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy` both scope their "no MFA copy on a sign-in
surface" claims by that prefix, so a key outside the group would widen a claim this task has no business
touching.

## 5 · Files

### Production (4)

| File | Change |
|---|---|
| `features/mfa/MfaEnrollmentScreen.tsx` | D1, D2, the new state, the confirmed branch's three new elements, D4's branch |
| `app/ui/RecoveryCodeList.tsx` | **new** — `<ul aria-label>` + `<li>` per code |
| `app/ui/index.ts` | exports it |
| `i18n/catalogue.ts` | four keys |

### Instruments — the predicted collisions

T67 predicted twelve sites in one suite and found ten more in seven others. The list below is therefore a
floor, and Phase 5 derives the real one by grep rather than by recall.

| Suite | Why |
|---|---|
| `features/mfa/enrollmentConfirmRequiresLiveCode` | **T67's, and the most delicate edit in the task.** Its AC12 asserts the codes are *not* rendered and the body is *not* read; its AC16 lists task 68 in `EXCLUDED` and forbids `/recovery/i` in the screen; its `parseAs` assertions invert |
| `api/generatedClientCallsDoNotParseBodiesTheyNeverRead` | the census row at `:263` flips from `{ kind: 'non-reader', streams: true }` to `{ kind: 'reader', streams: false }`, and the comment block above it (`:257-262`) explains the old state in T68's name |
| `app/screensRenderThroughDesignSystemPrimitivesOnly` | a sixteenth primitive: the `PRIMITIVES` list and its length, element-count exceptions, required utilities, focusability, the ref map, several counts, and the hardcoded catalogue key-set pin |
| `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback` | `recovery` **and** `backup[-_ ]?code` are both in its MFA-identifier needle set; four new keys and a new file all register |
| `auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy` | a permitted-copy row per key, plus an enrollment-shaped-path row for the new primitive |
| three suites mirroring the catalogue union pin | every catalogue addition |

**T67's AC12 is the sharpest edit.** It currently reads, in the file's own words, *"the ten recovery codes
it would carry are T68's to show, once"* — a statement whose subject is T68's arrival. The narrowing keeps
every claim that is still true (the codes are not **stored**, the screen does not **acknowledge** or
**regenerate**) and drops only the two that this task is defined as reversing. This is the **third
consecutive** MFA task to edit its predecessor's scope-exclusion scan over the file they share, and Phase 3
should ask whether that pattern is a defect in how those scans are written rather than an accident.

## 6 · What this task must not do

| Not built | Owner |
|---|---|
| any storage-API enumeration for the codes | T69 |
| any acknowledgement control, checkbox or gate | T70 |
| any password field or disable path | T71 |
| any call to `POST /accounts/me/mfa/recovery-codes` | T72 |
| copy-to-clipboard | **FU-T68-1**, recommended for T70 |

## 7 · Risks

1. **The census inversion is a two-sided edit.** `generatedClientCallsDoNotParseBodiesTheyNeverRead` found
   T67's one real defect. Flipping its row for this file is correct — but the comment above it argues the
   old value at length and in T68's name, so a mechanical flip would leave a block of prose asserting the
   opposite of the row beneath it.
2. **Reading a body this screen previously streamed re-opens the failure mode T67 closed.** A `200` whose
   body is not valid JSON now lands in the parse path. `openapi-fetch` surfaces that as `data === undefined`
   with `response.ok === true`, which is exactly D4's branch — so D4 is not only for an empty array, and
   Phase 4 should say so.
3. **"Exactly once" is easy to assert vacuously.** A case that renders the screen and finds no codes passes
   just as well when nothing rendered at all. Every negative in AC4 must be paired with a positive in the
   same render, which is the lesson T67's AC12 recorded and which this task inherits in reverse.

**Phase 2 complete. Phase 3 is Kimi 2.7's design challenge.**
