<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T80 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T80 — Revoke calls DELETE (R26) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: make the confirmed DELETE mean something

T79 built the gate. T80 must show the visitor what happened, refresh the list when appropriate, and keep their place. The key constraints are:

- Branch on status only; read no body.
- Use the existing `StatusRegion` and `FocusHolder`.
- Keep T79's gate unchanged.

## 2 · State model

Add one outcome state and mirror the per-key in-flight set in state:

```ts
type RevokeOutcome = {
  kind: 'revoked' | 'notFound' | 'failed';
  name: string;
  prefix: string;
};
const [revokeOutcome, setRevokeOutcome] = useState<RevokeOutcome | null>(null);
const [revoking, setRevoking] = useState<ReadonlySet<string>>(new Set());
```

- `revokeOutcome` is set from the `DELETE` response.
- `revoking` is a reactive mirror of `inFlight.current` so the UI can show `aria-busy`.
- `inFlight.current` still decides whether a second Confirm is ignored.
- Clear `revokeOutcome` when a new Revoke step opens, so stale outcomes do not stack.

## 3 · The DELETE handler

Extend `confirmRevoke` to read the status:

```ts
function confirmRevoke(key: KeyMetadata): void {
  if (inFlight.current.has(key.keyUuid)) return;
  inFlight.current.add(key.keyUuid);
  setRevoking(new Set(inFlight.current));
  setConfirming(null);

  const finish = () => {
    inFlight.current.delete(key.keyUuid);
    setRevoking(new Set(inFlight.current));
  };

  void createAuthApi(tabSessionBoundary(navigate))
    .DELETE('/api-keys/{keyUuid}', { params: { path: { keyUuid: key.keyUuid } }, parseAs: 'stream' })
    .then(({ response }) => {
      finish();
      if (response.status === 401) return; // session boundary handles it
      if (response.status === 204) {
        setRevokeOutcome({ kind: 'revoked', name: key.name, prefix: prefixForDisplay(key.prefix) });
        loadKeys();
      } else if (response.status === 404) {
        setRevokeOutcome({ kind: 'notFound', name: key.name, prefix: prefixForDisplay(key.prefix) });
        loadKeys();
      } else {
        setRevokeOutcome({ kind: 'failed', name: key.name, prefix: prefixForDisplay(key.prefix) });
      }
    }, () => {
      finish();
      setRevokeOutcome({ kind: 'failed', name: key.name, prefix: prefixForDisplay(key.prefix) });
    });
}
```

- 204 and 404 trigger `loadKeys()`; 500/403/unexpected status and transport failures show `revokeFailedMessage`; 401 is left to the session boundary.
- `loadKeys()` already has T77's latest-wins guard, so a 204 racing a mount load is safe.

## 4 · Rendering the outcome

Inside the existing `StatusRegion`:

```tsx
<StatusRegion>
  ...existing create/list messages...
  {revokeOutcome ? (
    <FocusHolder ref={revokeOutcomeRef}>
      <Text>
        {revokeOutcome.kind === 'revoked'
          ? t('apiKeys.revokedMessage', { name: revokeOutcome.name, prefix: revokeOutcome.prefix })
          : revokeOutcome.kind === 'notFound'
            ? t('apiKeys.revokeNotFoundMessage', { name: revokeOutcome.name, prefix: revokeOutcome.prefix })
            : t('apiKeys.revokeFailedMessage', { name: revokeOutcome.name, prefix: revokeOutcome.prefix })}
      </Text>
    </FocusHolder>
  ) : null}
</StatusRegion>
```

A `useEffect` focuses `revokeOutcomeRef.current` whenever `revokeOutcome` changes to a non-null value. `FocusHolder` is tabIndex={-1}, so focus moves there without adding a tab stop.

## 5 · Busy state and guarding the Revoke button

An in-flight key shows `aria-busy` and ignores clicks:

```tsx
const busy = revoking.has(key.keyUuid);
<ActionButton
  aria-busy={busy}
  onClick={busy ? undefined : () => { setRevokeOutcome(null); setConfirming(key.keyUuid); }}
>
  {t('apiKeys.revokeAction', { name: key.name, prefix: prefixForDisplay(key.prefix) })}
</ActionButton>
```

- The button stays visible and focusable.
- A second click while busy does nothing, so the confirmation does not reopen.
- Another key's Revoke remains fully interactive.

## 6 · Acceptance criteria design

### AC1 — one DELETE per confirmation

Cited from T79 AC4; not repeated in the T80 suite. T80's transport records the DELETE.

### AC2 — 204 → revoked message + refresh

- Hold the DELETE until after assertions, then release as 204.
- Assert the `revokedMessage` line appears in the live region and names name and prefix.
- Assert exactly one subsequent `GET /api-keys`.
- Assert the revoked key now shows `revokedAt` and has no Revoke button.

### AC3 — 404 → not-found message + refresh

- Return 404.
- Assert `revokeNotFoundMessage` with name and prefix.
- Assert exactly one subsequent `GET /api-keys`.

### AC4 — 500/403/unexpected 200/transport failure → failed message, no refresh

- For each bad status and a thrown transport error:
  - Assert `revokeFailedMessage` with name and prefix.
  - Assert **no** `GET /api-keys` after the DELETE.
  - Assert the key still shows a Revoke button.

### AC5 — 401 → session boundary handling, no revoke line

- Return 401 with a `WWW-Authenticate: Bearer` challenge.
- Assert no `revokedMessage`, `revokeNotFoundMessage`, or `revokeFailedMessage` appears.
- Assert the session boundary navigates to the signed-out route (or equivalent boundary outcome).

### AC6 — in-flight state

- Hold the DELETE unresolved.
- Assert the key's Revoke button has `aria-busy="true"`.
- Click that Revoke button and assert no confirmation opens.
- Click Revoke on a second key and assert its confirmation opens normally.

### AC7 — focus after outcome

- After a 204 outcome, assert `document.activeElement` is the `FocusHolder` wrapping the message.
- Trigger a second outcome on another key and assert focus moves to the holder again (the new line replaced the old).

### AC8 — catalogue and census

- Assert every new catalogue key is rendered through `t()`.
- Update `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` if the row classification changed (it should remain `non-reader` / `streams: true`).
- Cite T79 as the owner of the gate.

## 7 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/features/api-keys/apiKeyRevokeCallsDeleteAfterConfirm.test.tsx` | T80 named suite |

### Modify

| Path | Change |
|---|---|
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | Read DELETE status, set outcome, refresh, busy state, focus management |
| `frontend/src/i18n/catalogue.ts` | Add `revokedMessage`, `revokeNotFoundMessage`, `revokeFailedMessage` |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Ensure `DELETE /api-keys/{keyUuid}` row is correct |

### Do not modify

- `spec/**`, `contracts/**`, `services/**`
- `features/mfa/**`
- T74–T79 suites, except census witnesses from their own failures

## 8 · Catalogue keys to add

```ts
revokedMessage: 'The API key "{{name}}" ({{prefix}}) has been revoked.',
revokeNotFoundMessage: 'The API key "{{name}}" ({{prefix}}) was not found. It may have been revoked already.',
revokeFailedMessage: 'Could not revoke "{{name}}" ({{prefix}}). Try again.',
```

## 9 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| 401 shows a failed line | Branch returns early on `response.status === 401`; boundary handles navigation |
| Transport failure confused with 401 | Transport failure hits the rejection handler and shows `revokeFailedMessage`; 401 is a resolved status branch |
| Outcome focus not moved | `useEffect` on `revokeOutcome` focuses `FocusHolder` |
| Stale outcome line stays forever | Clear `revokeOutcome` when a new Revoke step opens; later outcomes replace earlier ones |
| Double revoke | `inFlight` ref still blocks; `revoking` state mirrors it for rendering |
| Race with list load | `loadKeys()` generation guard handles it |

## 10 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T80-1 | Named success line? | **Yes.** `revokedMessage` names the key. |
| OQ-T80-2 | 404 wording | `revokeNotFoundMessage` — no server text, no type. |
| OQ-T80-3 | Census kind | `non-reader` / `streams: true` (status-only read, empty body). |

## 11 · Deviation from the brief

- The brief proposed clearing `revokeOutcome` only via later outcome. This challenge also clears it when a new Revoke step opens, preventing stale messages from stacking while still satisfying "later outcome replaces earlier line".
- The brief's state model says "in-flight set mirrored in state"; this challenge implements that with a `revoking` state Set that mirrors `inFlight.current`.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
