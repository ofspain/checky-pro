<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T79 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T79 — Revoke needs confirmation (R26) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyRevokeRequiresConfirmation.test.tsx` | **13 / 13 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2772 / 2772 passed**, 63 files |
| `python3 -I .ai/prompts/frontend/T79/artifacts/07-mutation-harness.py` | **19 / 19 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite count matches the Phase 7 self-review exactly.

## 2 · What was reviewed

- `frontend/src/features/api-keys/ApiKeysScreen.tsx` (production screen)
- `frontend/src/features/api-keys/apiKeyRevokeRequiresConfirmation.test.tsx` (named suite)
- `frontend/src/i18n/catalogue.ts` (new catalogue keys)
- `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` (client census)
- `spec/frontend/tasks.md` (T79/T80 citation)

No production or test code was changed during this review.

## 3 · Mutation harness result

The independent harness run reproduced the Phase 7 result exactly:

| | |
|---|---|
| Regressions | **19 / 19 killed** |
| Canary | TR-T79-1 killed — instrument is live |
| Survivors | none |
| Broken | none |
| Disagreements | none |

Every regression was killed by this task's own suite. Notable rows:

- TR-T79-16 kills the original Phase 3 single-global-guard defect.
- TR-T79-17 and TR-T79-18 together cover both failure modes of the per-key guard.
- TR-T79-19 closes the step after Confirm.
- TR-T79-20 catches a non-literal catalogue key.

The expectation-vs-outcome table is fully aligned.

## 4 · Source review

### 4.1 State is minimal and correct

`ApiKeysScreen.tsx` adds exactly the frozen state:

- `confirming: string | null` — the keyUuid whose confirmation is open.
- `revokeButtons: Map<string, HTMLButtonElement>` — so Cancel and Confirm can return focus to the right Revoke button.
- `cancelRef` — the Cancel button to focus when a confirmation opens.
- `inFlight: Set<string>` — per-key in-flight guard, reset when the request settles.

No state is persisted.

### 4.2 The confirmation is inline and safe

- Rendered inside the key's own `<li>`, after its fields.
- The message is a `Text` element with `id="api-keys-revoke-message"`.
- The Cancel button has `aria-describedby` pointing to the message, so focusing Cancel reads the message.
- Confirm is rendered after Cancel, so it never receives initial focus.

This follows the freeze's rejection of a new `StatusRegion`: an inserted live region is not reliably announced, and a second `role="status"` would duplicate the existing one.

### 4.3 Focus behaviour

- `useEffect` focuses `cancelRef.current` whenever `confirming` becomes non-null.
- `cancelRevoke` clears `confirming` and focuses the Revoke button for that key.
- `confirmRevoke` clears `confirming`, focuses the Revoke button, and then sends the `DELETE`.

No confirmation leaves focus on `<body>`.

### 4.4 Only active keys offer Revoke

The Revoke button is rendered only when `!key.revokedAt`. Revoked keys have no button.

### 4.5 The guard distinguishes same-named keys

`revokeAction` is `Revoke "{{name}}" ({{prefix}})`. Because prefixes are unique, two keys with the same name still have distinct accessible names. The confirmation message also names both name and prefix.

### 4.6 Exactly one DELETE, in exactly one place

`confirmRevoke` is the only function that calls `.DELETE('/api-keys/{keyUuid}', ...)`. The per-key `inFlight` set prevents a second Confirm on the same key while the first is in flight, and the set is cleared when the request settles so other keys can still be revoked. The AC4 source-scan case asserts exactly one `.DELETE(` call site and exactly two `confirmRevoke(` calls (definition and the Confirm button).

### 4.7 Census row updated

`generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` records `DELETE /api-keys/{keyUuid}` as `non-reader` / `streams: true`, matching the other empty-body DELETE in the application.

## 5 · Per-case audit

| AC | Coverage |
|---|---|
| AC1 | Two active keys have Revoke buttons; revoked key has none; same-named keys have distinct texts |
| AC2 | Revoke sends no request; confirmation inside the right `<li>`; message names name and prefix; focus on Cancel; Cancel described by message |
| AC3 | Cancel sends nothing; confirmation closes; focus returns to that key's Revoke |
| AC4 | Confirm sends exactly one DELETE with bearer; mount/Revoke/Cancel send none; second Confirm while in flight is ignored; other keys can still be revoked after settle |
| AC5 | Revoke on another key moves the single confirmation; focus on new Cancel |
| AC6 | Confirm closes step and returns focus to that key's Revoke; focus never drops to `<body>` |
| AC7 | Every new catalogue key rendered through `t()`; census row present; T80 cited in `tasks.md` |

## 6 · Notable strengths

1. **Per-key in-flight set.** The freeze corrected the Phase 3 proposal of a single never-reset ref. The implemented `Set<string>` blocks only the key already in flight and clears on settle.
2. **Focus is never dropped.** Both Cancel and Confirm return focus to the Revoke button that opened the confirmation, avoiding the `<body>` fallback that screen-reader users hit when a focused element unmounts.
3. **The source scan enforces a single call site.** AC4 asserts there is exactly one `.DELETE(` in the screen and that it lives inside `confirmRevoke`.
4. **Same-named keys are distinguishable.** Including the prefix in the Revoke button text resolves a real server-allowed case without a new primitive.

## 7 · Limits and concerns

### 7.1 Keyboard operation is not tested with key events

The tests use `focus()` + `click()` on native buttons. This is documented as a limit: the buttons are native and focusable, so the keyboard path is the same activation path. A dedicated key-event test would be low additional value.

### 7.2 In-flight state has no visible busy indicator

Confirm on a key already in flight does nothing visible. That is correct for T79; T80 owns the in-flight and outcome UI.

### 7.3 No other concerns

No broken rows, no tsc errors, no lint errors, and no deviation from the frozen brief.

## 8 · Conclusion

T79's implementation matches the frozen brief. The confirmation gate is lightweight, keyboard-safe, and correctly prevents accidental or duplicate revokes. The suite covers every acceptance criterion with focused behavioural tests. No production or test code changes are required.

**Recommended verdict: accept T79 as implemented.**

---

| | |
|---|---|
| **Named suite** | 13 / 13 |
| **Whole suite** | 2772 / 2772 |
| **Harness (independent run)** | 19 / 19 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
