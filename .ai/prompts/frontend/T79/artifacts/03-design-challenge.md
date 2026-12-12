<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T79 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T79 — Revoke needs confirmation (R26) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: prevent one stray click from breaking integrations

Revoking an API key is immediate and irreversible. R26 requires confirmation. The challenge is to keep the confirmation inline, lightweight, and keyboard-safe without adding a dialog library or a focus trap.

## 2 · State model

One new screen-local state value, nothing persisted:

```ts
const [confirming, setConfirming] = useState<string | null>(null);
```

- `confirming` is the `keyUuid` of the key currently being revoked.
- Clicking **Revoke** sets it.
- Clicking **Cancel** clears it.
- Clicking **Confirm** triggers the `DELETE`; T80 owns what happens next.

A `Map<string, HTMLButtonElement>` ref holds the Revoke buttons so Cancel can return focus to the right one.

## 3 · The confirmation UI

### 3.1 Inline, not modal

- No overlay, no focus trap, no `inert` background (OQ-T79-1 resolved: inline).
- The confirmation lives inside the same `<li>` as the key's fields, right after them.
- It is announced through `StatusRegion` (polite live region), and focus moves to the **Cancel** button — never to Confirm.

### 3.2 Content

```tsx
<StatusRegion>
  <Text>
    {t('apiKeys.revokeConfirmMessage', {
      name: key.name,
      prefix: prefixForDisplay(key.prefix),
    })}
  </Text>
</StatusRegion>
<ActionButton onClick={() => confirmRevoke(key.keyUuid)}>
  {t('apiKeys.revokeConfirmAction')}
</ActionButton>
<ActionButton
  ref={cancelButtonRef}
  onClick={() => cancelRevoke(key.keyUuid)}
>
  {t('apiKeys.revokeCancelAction')}
</ActionButton>
```

### 3.3 Focus behaviour

- When `confirming` becomes a `keyUuid`, a `useEffect` focuses `cancelButtonRef.current`.
- When Cancel is clicked, after clearing `confirming`, focus returns to `revokeButtonRefs.current.get(keyUuid)`.
- Confirm never receives initial focus, so pressing `Enter` twice cannot revoke by accident.

## 4 · The Revoke control

### 4.1 Per active key only

```tsx
{!key.revokedAt ? (
  <ActionButton
    ref={(el) => { if (el) revokeButtonRefs.current.set(key.keyUuid, el); }}
    onClick={() => setConfirming(key.keyUuid)}
  >
    {t('apiKeys.revokeAction', { name: key.name, prefix: prefixForDisplay(key.prefix) })}
  </ActionButton>
) : null}
```

Revoked keys render no Revoke button.

### 4.2 Naming resolves OQ-T79-4

The button text includes both the key name and its prefix:

```ts
revokeAction: 'Revoke "{{name}}" ({{prefix}})',
```

Because prefixes are unique, two keys with the same name still have unique accessible names. The confirmation message also names both name and prefix.

### 4.3 No new primitive

`ActionButton` already accepts children and a ref. Visible text with interpolation is enough; no `aria-label` prop or new component is needed.

## 5 · The DELETE call

```ts
const revoking = useRef(false);

function confirmRevoke(keyUuid: string): void {
  if (revoking.current) return;
  revoking.current = true;
  void createAuthApi(tabSessionBoundary(navigate))
    .DELETE('/api-keys/{keyUuid}', {
      params: { path: { keyUuid } },
      parseAs: 'stream',
    });
}
```

- `parseAs: 'stream'` because the response body is empty; the screen reads only status (T80).
- The ref guarantees exactly one `DELETE` per Confirm click.
- The census row is `DELETE` / `non-reader` / `streams: true`.

## 6 · Acceptance criteria design

### AC1 — one Revoke per active key, none for revoked keys, unique names

- Render two active keys and one revoked key.
- Assert exactly two Revoke buttons.
- Assert the revoked key has none.
- Assert each button's accessible text contains both the key's name and prefix.

### AC2 — Revoke opens a confirmation, sends no request, names the key, focus on Cancel

- Click Revoke on one key.
- Assert no `DELETE` was sent.
- Assert the confirmation text is in the same `<li>` and contains the key name and prefix.
- Assert `document.activeElement` is the Cancel button, not the Confirm button.

### AC3 — Cancel sends nothing, closes confirmation, returns focus

- Click Revoke, then Cancel.
- Assert no `DELETE` was sent.
- Assert the confirmation is gone.
- Assert `document.activeElement` is the Revoke button that opened it.

### AC4 — Confirm sends exactly one DELETE, nothing else does

- Click Revoke, then Confirm.
- Assert exactly one `DELETE /api-keys/{keyUuid}` was sent, with the right UUID.
- Assert no `DELETE` was sent on mount, on Revoke click, or on Cancel click.

### AC5 — one confirmation at a time

- With two active keys, click Revoke on the first.
- Click Revoke on the second.
- Assert only the second confirmation is open.
- Assert the first Revoke button is visible again.

### AC6 — keyboard accessible and announced

- Simulate keyboard activation of Revoke and Cancel (focus + click is sufficient; the buttons are native).
- Assert the confirmation text is inside a `[role="status"]` region.

### AC7 — catalogue and census

- Assert every new catalogue key is rendered by its literal name in the screen.
- Update `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` with the `DELETE /api-keys/{keyUuid}` row.

## 7 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/features/api-keys/apiKeyRevokeRequiresConfirmation.test.tsx` | T79 named suite |

### Modify

| Path | Change |
|---|---|
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | Add `confirming` state, Revoke buttons, inline confirmation, DELETE call, focus refs |
| `frontend/src/i18n/catalogue.ts` | Add `revokeAction`, `revokeConfirmMessage`, `revokeConfirmAction`, `revokeCancelAction` |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add `DELETE /api-keys/{keyUuid}` row (`non-reader`, `streams: true`) |

### Do not modify

- `spec/**`, `contracts/**`, `services/**`
- `features/mfa/**`
- T74–T78 suites, except census witnesses from their own failures

## 8 · Catalogue keys to add

```ts
revokeAction: 'Revoke "{{name}}" ({{prefix}})',
revokeConfirmMessage: 'Integrations using "{{name}}" ({{prefix}}) will stop working. This cannot be undone.',
revokeConfirmAction: 'Revoke',
revokeCancelAction: 'Cancel',
```

## 9 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Duplicate accessible names for same-named keys | Prefix included in the button text (OQ-T79-4) |
| Focus lands on Confirm by default | Cancel button is focused when confirmation opens |
| Double Confirm sends two DELETEs | `revoking` ref guard |
| Revoked keys still show Revoke | Render button only when `!key.revokedAt` |
| Modal/focus-trap complexity | Inline confirmation, no trap |

## 10 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T79-1 | Inline vs modal | **Inline.** No dialog library, no focus trap. |
| OQ-T79-4 | Two keys with the same name | **Include prefix in Revoke button text**, making the accessible name unique. |
| OQ-T79-2 | Undocumented 404 on DELETE | Recorded for T80. |
| OQ-T79-3 | 500 on malformed UUID | Recorded for T80. |

## 11 · Deviation from the brief

- The brief proposed visible text that includes only the name and left the duplicate-name problem open. This challenge resolves it by including the prefix in the button text, making every accessible name unique without a new primitive or prop.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
