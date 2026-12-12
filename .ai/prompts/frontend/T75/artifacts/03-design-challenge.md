<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T75 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T75 — Plaintext shown once with acknowledgement (R24) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: showing a credential the server will never return again

T74 creates an API key and shows nothing. T75 must show the `ck_live_` value exactly once, because the server never returns `plaintextKey` again. The risk is not rendering it; it is rendering it in a way that can leak, duplicate, or survive dismissal. R24 also requires a copy action and an acknowledgement, and R29 forbids storing the key anywhere client-side.

## 2 · State model

Extend `ApiKeysScreen` with three new pieces of state that live only while `status === 'created'`:

```ts
const [createdKey, setCreatedKey] = useState('');
const [copyOutcome, setCopyOutcome] = useState<'untried' | 'copied' | 'failed'>('untried');
const [acknowledged, setAcknowledged] = useState(false);
```

- `createdKey` is set from the 201 body and cleared on dismiss.
- `copyOutcome` is reset on dismiss and on a new create.
- `acknowledged` starts `false`, is reset on dismiss, and gates the dismiss button.

The `submitting` effect that focuses the heading already covers `'created'`. Dismiss sets `status='idle'`, clears `name`, `createdKey`, `copyOutcome` and `acknowledged`, so the next create starts from the empty form.

## 3 · Reading the 201 body

Use the T68 shape:

```ts
const body = response.ok
  ? await response.clone().json().catch(() => undefined) as { plaintextKey?: string } | undefined
  : undefined;
setCreatedKey(body?.plaintextKey ?? '');
```

A missing or unparseable body leaves `createdKey === ''`, which renders the unreadable-201 message instead of the key.

## 4 · The new primitive: `KeyText`

**Create** `frontend/src/app/ui/KeyText.tsx`.

**Justification:**
- `Text` is proportional and the layer forbids `className` on screens.
- `RecoveryCodeList` is a `<ul>` for many codes, not a single token.
- An API key is a single, long, unbroken string that must be readable and wrap without overflowing. `font-mono` and `break-all` are its contract, so they belong inside a primitive.

**Shape:**

```ts
export const KeyText = forwardRef<HTMLSpanElement, {
  children: string;
  label: string;
  'aria-describedby'?: string;
}>(function KeyText({ children, label, ... }, ref) {
  return (
    <span ref={ref} role="img" aria-label={label} aria-describedby={...} className="...">
      {children}
    </span>
  );
});
```

The `role="img"` and `aria-label` keep the key from being read character-by-character by a screen reader; the warning provides the context. The key itself is still selectable and copyable.

## 5 · The created view

```tsx
{status === 'created' && createdKey !== '' ? (
  <>
    <Text id="api-keys-warning">{t('apiKeys.warning')}</Text>
    <KeyText ref={keyRef} label={t('apiKeys.keyAccessibleName')} aria-describedby="api-keys-warning">
      {createdKey}
    </KeyText>
    <ActionButton onClick={copyKey}>{t('apiKeys.copyAction')}</ActionButton>
    <Checkbox
      label={t('apiKeys.acknowledgeLabel')}
      checked={acknowledged}
      onChange={setAcknowledged}
      aria-describedby="api-keys-warning"
    />
    {acknowledged
      ? <ActionButton onClick={dismiss}>{t('apiKeys.dismissAction')}</ActionButton>
      : null}
  </>
) : status === 'created' ? (
  <Text>{t('apiKeys.unreadableMessage')}</Text>
) : null}
```

- The warning comes before the key in document order.
- The key is `aria-describedby` the warning.
- Copy and acknowledgement are available; dismiss is rendered only when acknowledged.
- No focus is moved on copy or acknowledgement; focus stays on the heading after create/dismiss.

## 6 · Copy action

```ts
function copyKey(): void {
  const clipboard = navigator.clipboard as Clipboard | undefined;
  if (clipboard === undefined) {
    setCopyOutcome('failed');
    return;
  }
  void clipboard.writeText(createdKey).then(
    () => setCopyOutcome('copied'),
    () => setCopyOutcome('failed'),
  );
}
```

The outcome is announced in `StatusRegion`, not moved to, and does not alter the acknowledgement.

## 7 · "Exactly once"

AC1 asserts a count, not just presence:

```ts
expect(container.textContent!.split(createdKey), 'the key is not rendered exactly once')
  .toHaveLength(2);
```

This catches duplication and partial rendering. The fixture uses a distinctive `ck_live_ZQXJ…` key so the split is unambiguous.

## 8 · Acceptance criteria design

### AC1 — key shown once, after warning

- 201 with key renders the key byte-for-byte.
- `container.textContent.split(key).length === 2`.
- Warning precedes key; key is `aria-describedby` warning.
- Focus on heading.
- Re-render (e.g. status set again) does not duplicate it.

### AC2 — copy action

- Clicking copy calls `writeText` once with exactly `createdKey`.
- Resolve → "copied" in live region.
- Absent clipboard or reject → "not copied" in live region.
- Neither moves focus nor changes acknowledgement.

### AC3 — acknowledgement gates dismiss

- Checkbox starts unticked.
- Dismiss button rendered only when ticked (never disabled).
- Unticking removes dismiss button.
- Copy action available regardless of acknowledgement.

### AC4 — dismiss returns to empty form

- Click dismiss → form visible, name empty, key gone, copy outcome reset, acknowledgement reset.
- A second create starts from the same clean state.

### AC5 — no leak while shown

- Driver probe asserts key IS on screen first.
- Key not in `localStorage`, `sessionStorage`, URL, console, or any attribute value.

### AC6 — unreadable 201

- 201 with unparseable body or no `plaintextKey` shows `apiKeys.unreadableMessage`.
- No key element, no copy, no acknowledgement.
- Not T74's `failureMessage`.

### AC7 — catalogue and citations

- Every string from `en.apiKeys`.
- T74 suite amended, not weakened.
- T76 cited by verification name and present in `tasks.md`.

## 9 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/app/ui/KeyText.tsx` | Monospace, break-all single-token primitive |
| `frontend/src/features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx` | T75 named suite |

### Modify

| Path | Change |
|---|---|
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | Read 201; render created view; copy; acknowledgement; dismiss |
| `frontend/src/app/ui/index.ts` | Export `KeyText` |
| `frontend/src/i18n/catalogue.ts` | Add T75 keys |
| `frontend/src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx` | Lift T74 AC6 source pin and text-absence half |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Change `POST /api-keys` to `reader` / `streams: true` |
| `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | Update primitive census |
| `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | L2 form budget and T28 vocabulary if needed |

### Do not modify

- `spec/**`, `contracts/**`, `services/**`
- `features/mfa/**`
- T74's 403/failure arms

## 10 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Key duplicated on re-render | Single state value, single render site; count assertion |
| Key persists after dismiss | Clear `createdKey` and reset state; test second create |
| Key leaked to storage | AC5 storage dump; T74's storage half stays |
| Key leaked to console | AC5 console spy |
| Key leaked to URL | AC5 URL scan |
| Clipboard copy not announced | StatusRegion renders outcome |
| Unreadable 201 shows failure line | Separate status branch for empty `createdKey` |
| `plaintextKey` read in source | AC6 source scan, but lifted from T74 because T75 must read it |

## 11 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T75-1 | What dismiss leads to | Empty form (`status='idle'`) |
| OQ-T75-2 | Unreadable-201 copy | "The API key was created, but it cannot be shown." |
| OQ-T75-3 | Spec defect | Recorded, not blocking |

## 12 · Deviation from the brief

None. The brief's design is accepted. This challenge sharpens the primitive justification, the state reset behaviour and the cross-cutting update list.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
