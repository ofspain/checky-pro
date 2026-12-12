<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T75 · Phase 2 — Task Implementation Brief

## Task

**T75 — Plaintext shown once.** *"The `ck_live_` key is shown exactly once with an acknowledgement. Verifies
`apiKeyIsShownExactlyOnceWithAcknowledgement`. Cites R24."* (`tasks.md:144`)

## Purpose

T74 creates a key and shows nothing: the server has minted a live credential that nobody can see
(`OQ-T74-2`). T75 shows it, once, with what R24 asks for alongside it: a copy action and an acknowledgement.
The server never returns `plaintextKey` again (`auth.yaml:375-376`), so this view is the visitor's only
chance to take it.

## Scope

**In:** read the 201; render the key once, after a one-time warning; a copy action with an announced
outcome; an acknowledgement that gates a dismiss; what a 201 without a usable key says.
**Out:** proving the key cannot be re-displayed after dismiss (T76); the key list (T77); revocation
(T78-T79); the 403 and failure arms (T74, unchanged).

## Business Rules

- **R24**: on success, show the `ck_live_` key exactly once with a copy action and an acknowledgement.
- **R29**: no API key in any storage.
- **agents.md:82**: no API key in logs or analytics.
- **R30**: no outcome described that the SPA cannot vouch for.

## Locked Decisions

L3 (credentials in memory only), L6 (generated client), L11 (live region for the copy outcome, keyboard,
catalogue-only strings, managed focus), L16 (no carve-out for keys).

## Dependencies

`POST /api-keys` 201 `ApiKeyCreateResult` (`auth.yaml:811-825`); `createAuthApi`; `navigator.clipboard`
(may be absent: measured absent in jsdom, T70); primitives `ActionButton`, `Checkbox`, `Text`,
`StatusRegion`.

## Inputs

The 201 body, read as `response.clone().json().catch(() => undefined)` behind `parseAs: 'stream'`. This is the
T68 shape (`generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts:279-292`), because `openapi-fetch`'s own parse
throws on an unparseable body and would turn a created key into the failure line.

## Outputs

The key on screen once; one `writeText(key)` per copy action; nothing persisted.

## State Changes

Screen-local only. `'created'` gains a key (`string | undefined`), a copy outcome and an acknowledgement.
Dismiss clears the key and returns the screen to an empty form (`OQ-T75-1` proposal). Nothing persisted.

## Files to Create

- `frontend/src/features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx`
- Possibly `frontend/src/app/ui/<KeyText>.tsx`: one monospace, `break-all` token. `Text` is proportional, and
  `RecoveryCodeList` is a `<ul>` of many. If Phase 3 finds a reason against a new primitive, use `Text` with no
  override (the layer forbids `className` on screens).

## Files to Modify

- `features/api-keys/ApiKeysScreen.tsx`: the `'created'` view.
- `i18n/catalogue.ts` `apiKeys`: warning, the key's accessible name, copy action, copied, copy failed,
  acknowledgement label, dismiss, unreadable-201 message.
- `apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx`: lift exactly the pins T74 wrote for T75's absence
  (AC6's *"never names plaintextKey"* and the key-absent-from-text half). Its storage, URL, console and
  attribute halves **stay**.
- `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts:264`: `reader` / `streams: true`.
- Cross-cutting censuses (primitives, catalogue, T28 / L2 vocabulary tables): from their own failures.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`, `features/mfa/**`, the 403 and failure arms of the screen.

## Acceptance Criteria

| AC | Criterion |
|---|---|
| **AC1** | A 201 shows `plaintextKey` byte-for-byte, **in exactly one element and exactly once in the screen's text**, after a warning that it will not be shown again; the key is `aria-describedby` the warning. A re-render does not duplicate it. Focus rests on the heading |
| **AC2** | The copy action calls `writeText` **once with exactly the key**, read from state. Resolve → *copied*; reject or absent clipboard → *not copied*; both announced in the live region; neither moves focus nor touches the acknowledgement |
| **AC3** | The acknowledgement starts unticked; the dismiss is **rendered only while it is ticked** (never disabled); unticking removes it; copying is not required |
| **AC4** | Dismiss removes the key from the screen and returns to an empty form; the next create starts from no key, no outcome and no acknowledgement |
| **AC5** | While shown, the key is in **no storage, console, URL or attribute**. A driver probe asserts it **is** on screen first |
| **AC6** | A 201 with an unparseable body, or with no string `plaintextKey`, renders no key element, no copy, no acknowledgement, and says the key was created but cannot be shown. It never shows T74's failure line |
| **AC7** | Every string is from `en.apiKeys`; T74's 403 and failure arms and its suite still pass with only the AC6 lift; T76 is cited by verification name |

## Required Tests

`apiKeyIsShownExactlyOnceWithAcknowledgement` (AC1-AC7). T74's suite amended, not weakened. Mutation harness
(39th copy) with a driver canary and a per-case audit.

## Constraints

- **Security:** the key lives in one `useState`, set from the 201 and cleared on dismiss; it never reaches
  storage, the URL, the console, a `data-` or `aria-` attribute, or a module variable.
- **Truthfulness:** *"copied"* must not claim where the key went (T70's catalogue rule, `catalogue.ts:341-346`).
  The unreadable-201 copy must not promise a remedy, because revocation is not built.
- **Fixtures:** the 201 shape is the measured one (T74 §0: 65 characters, `ck_live_` + prefix + `.` +
  secret). Phase 4 measures the **secret's character set** live, which decides whether `font-mono` is a
  correctness requirement (as it is for base64url recovery codes) or a preference.
- **Vacuity:** "exactly once" is a **count** over the screen's text, never a presence check.

## Open Questions

No blockers. `OQ-T75-1` (what dismiss leads to: proposal, the empty form), `OQ-T75-2` (the unreadable-201
copy), `OQ-T75-3` (spec defect: `package.md` Q12(c) says the problem type does not exist; it does).
