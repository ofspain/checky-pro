<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T79 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-12).

| | |
|---|---|
| **Task** | T79 — Revoke needs confirmation (R26) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 1 · Phase 3 (Kimi), item by item

| # | Kimi | Decision | Reason |
|---|---|---|---|
| 1 | `confirming: string \| null`; inline, no modal, no trap | ACCEPTED | — |
| 2 | Revoke only on active keys; text `Revoke "{{name}}" ({{prefix}})` via `prefixForDisplay` | **ACCEPTED** | Resolves OQ-T79-4: the prefix is the key's lookup handle, so it distinguishes same-named keys. Going through `prefixForDisplay` keeps T78's guard on every prefix render |
| 3 | **The confirmation text inside a new `StatusRegion` in the `<li>`** | **REJECTED** | A live region **inserted together with its content** is not reliably announced: assistive technology announces *changes* to a region it already tracks. It would also put a second `role="status"` on the screen beside the existing one. **Instead:** the message is a `Text` with an id, and the focused Cancel button carries `aria-describedby` to it, so moving focus to Cancel reads "Cancel, Integrations using … will stop working". The pattern T75 used for the key warning |
| 4 | Focus to Cancel on open (effect); back to that key's Revoke on Cancel (ref map) | ACCEPTED | — |
| 5 | **`revoking` ref set once and never reset** | **REJECTED, a defect** | As written, after the first Confirm **no other key could ever be revoked** in that visit. **Instead:** a per-key in-flight `Set<string>` ref: Confirm on a key already in flight does nothing; the entry is removed when its request settles |
| 6 | `DELETE` with `parseAs: 'stream'`; census `non-reader` / `streams: true` | ACCEPTED | The vocabulary already has eight such rows. T80 reads the **status**, not the body |
| 7 | **Focus after Confirm: unspecified** | **ADDED** | Confirm unmounts the confirmation, which would drop focus to `<body>` (L11). **Confirm closes it and returns focus to that key's Revoke**, as Cancel does. T80, which adds the refresh that removes that button, owns where focus goes then |
| 8 | Catalogue words | **ACCEPTED, one reworded** | `revokeConfirmMessage`: 'Integrations using "{{name}}" ({{prefix}}) will stop working at once. This cannot be undone.' |

## 2 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `confirming: string \| null` (one at a time); `revokeButtons: Map<keyUuid, HTMLButtonElement>` ref; `inFlight: Set<keyUuid>` ref |
| **D2** | Revoke, only when `revokedAt` is null; text `revokeAction` with name and guarded prefix |
| **D3** | The confirmation, in the key's entry after its fields: `Text id="api-keys-revoke-message"`, then **Cancel first, Confirm second**, Cancel with `aria-describedby` → the message. Focus to Cancel on open |
| **D4** | Cancel: close, send nothing, focus that key's Revoke |
| **D5** | Confirm: if the key is in flight, nothing; else mark it, close, focus its Revoke, send `DELETE /api-keys/{keyUuid}` (`parseAs: 'stream'`), unmark on settle. **No outcome handling, no refresh: T80** |
| **D6** | Nothing on the screen sends a `DELETE` except D5 |

## 3 · Frozen acceptance criteria

| AC | Criterion |
|---|---|
| **AC1** | Two active keys and one revoked: exactly two Revoke buttons, each text naming its key's name and prefix; same-named keys still have distinct texts |
| **AC2** | Revoke sends **no request of any kind**; the confirmation appears **inside that key's `<li>`**, its message naming name and prefix; focus is on **Cancel**; Cancel's description is the message |
| **AC3** | Cancel: nothing sent, the confirmation gone, focus on that key's Revoke |
| **AC4** | Confirm: exactly one `DELETE /api-keys/{that keyUuid}` with the bearer; mount, Revoke and Cancel send none; a second Confirm on the same key while the first is in flight sends none; after it settles, another key can be revoked |
| **AC5** | Revoke on a second key moves the single confirmation there, and focus to its Cancel |
| **AC6** | Confirm returns focus to that key's Revoke; no step leaves focus on `<body>` |
| **AC7** | Catalogue both ways; census `DELETE` / `non-reader` / `streams: true` |

## 4 · Files

**Create:** `apiKeyRevokeRequiresConfirmation.test.tsx`. **Modify:** `ApiKeysScreen.tsx`, `catalogue.ts`, the client
census, witnesses and transports that fail on the new behaviour. **Not:** `spec/**`, `contracts/**`, `services/**`.

## 5 · Carried

OQ-T79-2 (undocumented 404) and OQ-T79-3 (500 on malformed UUID) → T80.
