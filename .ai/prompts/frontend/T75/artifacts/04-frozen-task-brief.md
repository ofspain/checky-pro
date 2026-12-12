<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T75 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-12). Downstream phases may not renegotiate it.

| | |
|---|---|
| **Task** | T75 — Plaintext shown once (R24) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Measured live (2026-12-12, local stack, fresh MERCHANT with two-factor, 20 creates)

| Fact | Value |
|---|---|
| Key length | **65** every time |
| Shape | `ck_live_` + **24** characters (the prefix totals **32**) + `.` + **32**-character secret |
| Secret alphabet | **`0-9A-Za-z`** (base62). **`l I 1 0 O` all occur**, and there is no `-`, `_` or space |
| 201 headers | `application/json`, `Cache-Control: no-cache, no-store, max-age=0, must-revalidate` |
| `GET /api-keys` | 8 fields; `prefix` is the key's whole text before the `.`; no value contains a secret (T77's, recorded only) |

So **`font-mono` is a correctness requirement**: in a proportional face, `l`/`I`/`1` and `0`/`O` cannot be told
apart, and a key transcribed wrongly fails with no way to get it again. **`break-all` is also required**:
65 characters with no break opportunity overflow a phone viewport.

## 1 · Phase 3 (Kimi), item by item

| # | Kimi | Decision | Reason |
|---|---|---|---|
| 1 | Three state values: key, copy outcome, acknowledgement | **ACCEPTED** | Matches T70's `:163`; the acknowledgement is orthogonal to status |
| 2 | Read the 201 with the T68 shape | **ACCEPTED, narrowed** | Kimi parses on `response.ok`. **Only a 201 is parsed** (T74's D5 branches on status), and the key must be `typeof === 'string'` and non-empty. `?? ''` would render a number or an object |
| 3 | New `KeyText` primitive | **ACCEPTED** | §0 measured why: `font-mono` and `break-all` are the token's contract, and screens may not pass `className` |
| 4 | **`KeyText` is `role="img"` with an `aria-label`** | **REJECTED** | `role="img"` makes the children presentational, and the `aria-label` **replaces** them: a screen-reader visitor hears "API key" and **can never read the key**. That is the only chance they get (L11, WCAG 1.1.1 / 4.1.2). It is also the opposite of T68's rule that a transcribed secret is the whole point. The key renders as plain text, `aria-describedby` the warning, with no role and no label |
| 5 | Created view: warning, key, copy, checkbox, dismiss only when ticked | **ACCEPTED** | T70's order, `MfaEnrollmentScreen.tsx:763-806` |
| 6 | **Unreadable 201: a message, and nothing else** | **REJECTED in part** | The form is hidden on `'created'`, so with no dismiss the visitor is **stranded** on a dead view until they navigate away. The message gets an **ungated** dismiss (there is nothing to acknowledge) |
| 7 | Copy action from state; absent clipboard means failed | **ACCEPTED, plus one guard Kimi missed** | **A late `writeText` resolution must not report on a different key.** Copy, dismiss and create again: the first promise resolves and says *"copied"* under the **new** key, which was never copied. A generation ref, bumped on every create and dismiss, discards stale outcomes |
| 8 | "Exactly once" as `split(key).length === 2` | **ACCEPTED** | It counts occurrences; a presence check would pass a duplicate |
| 9 | Kimi's file list | **ACCEPTED, corrected** | T28 and L2 vocabulary tables update **only if** a new string trips them (measured in Phase 6, not predicted) |
| 10 | Unreadable copy *"The API key was created, but it cannot be shown."* | **ACCEPTED, reworded** | `'… but it could not be shown.'` reports what happened to this screen, not a permanent property of the key |

## 2 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `app/ui/KeyText.tsx`: `forwardRef<HTMLParagraphElement, { children: string; 'aria-describedby'?: string }>`, rendering a `<p>` with `font-mono break-all`. **No role, no `aria-label`** (§1 #4). The 19th primitive |
| **D2** | The 201, and only the 201, is parsed: `response.clone().json().catch(() => undefined)` behind `parseAs: 'stream'`. The key is used only if it is a **non-empty string**. **No prefix check**: the contract declares no pattern, and the server is the authority on its own key |
| **D3** | `createdKey: string` (`''` = none), `copyOutcome: 'untried' \| 'copied' \| 'failed'`, `acknowledged: boolean`. All three are reset on **create** and on **dismiss** |
| **D4** | The copy reads `createdKey` from **state**, never the DOM. An absent clipboard and a rejected write share the `'failed'` outcome. Nothing awaits it, and it does not touch the acknowledgement. A **generation ref** discards outcomes from an earlier key (§1 #7) |
| **D5** | Order: warning `Text` (`id="api-keys-key-warning"`), then `KeyText` describing it, copy `ActionButton`, `Checkbox` describing the warning, then the dismiss `ActionButton`, **rendered only while acknowledged, never disabled** |
| **D6** | Dismiss clears the key, the name, the outcome and the acknowledgement, and returns to `'idle'`. The existing effect focuses the heading |
| **D7** | Unreadable 201: `apiKeys.keyUnreadableMessage` plus an **ungated** dismiss. No key element, no copy, no checkbox, and **never** `failureMessage` |
| **D8** | The copy outcome renders in `StatusRegion`, only on the created view |
| **D9** | The words follow T70's rules: a verb and its object; past tense with no destination; no blame and no retry. Keys: `keyWarning`, `copyAction`, `copiedMessage`, `copyFailedMessage`, `acknowledgeLabel`, `dismissAction`, `keyUnreadableMessage` |
| **D10** | **T74's suite is lifted, not weakened.** The `plaintextKey` source pin goes, and so does the key-absent-from-**text** search. The storage, URL, console and **attribute** searches stay, and so do the stream-shape and no-`data`-destructure pins (still true under D2) |

## 3 · Frozen acceptance criteria

| AC | Criterion |
|---|---|
| **AC1** | A 201 shows `plaintextKey` byte-for-byte, in one `KeyText`, **exactly once in the screen's text** (counted). It comes after the warning in document order and is `aria-describedby` it, with **no `role` and no `aria-label`**. A re-render does not duplicate it. Focus is on the heading |
| **AC2** | Copy calls `writeText` **once, with exactly the key**. Resolve gives *copied*; reject or no clipboard gives *not copied*. Both are announced **inside** the live region. Neither moves focus or changes the acknowledgement. **A stale resolution after dismiss and re-create reports nothing** |
| **AC3** | The checkbox starts unticked. The dismiss exists only while it is ticked, and unticking removes it. Copying is not required |
| **AC4** | Dismiss: the key is gone from the DOM, and the form is back, empty. A second create shows the **second** key, with no outcome and no acknowledgement carried over |
| **AC5** | While the key is shown (driver probe first), it is in **no storage, console, URL or attribute** |
| **AC6** | A 201 that is unparseable, or that lacks a non-empty string `plaintextKey`, shows the unreadable message and an ungated dismiss: **no key element, no copy, no checkbox, no `failureMessage`** |
| **AC7** | The words come from `en.apiKeys`. T74's suite passes with only the D10 lift. T76 (`apiKeyNotRedisplayedAfterDismiss`) is cited and present in `tasks.md` |

## 4 · Files

**Create:** `app/ui/KeyText.tsx`; `features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx`.
**Modify:** `ApiKeysScreen.tsx`, `app/ui/index.ts`, `catalogue.ts`, T74's suite (D10), the client census row (`reader` /
`streams: true`), and the primitives census. Any other suite only from its own failure.
**Not:** `spec/**`, `contracts/**`, `services/**`, `features/mfa/**`, and T74's 403 and failure arms.

## 5 · Open questions

| # | Status |
|---|---|
| OQ-T75-1 | **Resolved**: D6, the empty form |
| OQ-T75-2 | **Resolved**: D7 |
| OQ-T75-3 | **Deferred, owner**: `package.md` Q12(c) says the problem type does not exist, but it does |
| `OQ-T74-4`, `OQ-T74-5` | Carried, owner |
