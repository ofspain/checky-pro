<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T78 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T78 — API-key list never shows a secret (R25) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: prove a stronger negative

T77 proved the list renders an allow-list of seven fields. T78 must prove the stronger claim that **no secret material appears anywhere in the list**, including the gap right after a create, when the list gains an entry whose `prefix` is the public half of a plaintext the screen just dismissed.

The list itself is already safe by construction (allow-list). T78 adds behavioural evidence and one small display guard against a backend regression.

## 2 · The shared suite

T78 does **not** get its own file. It adds a new `describe` inside `apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx`, the same file T77 owns. `tasks.md` already cites the same suite name for both tasks.

## 3 · The proposed `prefix` display guard (AC4)

### 3.1 Decision: accept the guard

A backend regression that puts a full credential into `ApiKeyMetadata.prefix` would leak a live key on every future visit to the list. The contract forbids it, but R25 is the SPA's own SHALL. The guard's cost is a truncated prefix if the backend ever legitimately uses a `.` in the lookup handle; that cost is visible and fixable, while an unguarded leak is not.

### 3.2 Shape

A pure local helper in `ApiKeysScreen.tsx`:

```ts
function prefixForDisplay(prefix: string): string {
  const dot = prefix.indexOf('.');
  return dot === -1 ? prefix : prefix.slice(0, dot);
}
```

Used in exactly one place:

```tsx
<FieldListItem label={t('apiKeys.prefixLabel')}>
  {prefixForDisplay(key.prefix)}
</FieldListItem>
```

- No new state.
- No new primitive.
- No new catalogue word.
- The source scan still sees only `key.prefix` as a read.
- Well-formed prefixes (no `.`) render unchanged, so T77's byte-for-byte cases remain valid.

### 3.3 Why not a type-level or validation guard

`prefix` is a string; the screen cannot know the server's intent. Truncating at display time is the only place that cannot be bypassed by a bad response and does not require the SPA to reject or rewrite server data.

## 4 · Acceptance criteria design

### AC1 — after create → dismiss → refresh, the secret half is gone

- Mount with one key.
- Create a new key whose plaintext is `<handle>.<secret>`.
- Acknowledge and dismiss.
- Wait for the second `GET` to return the new metadata.
- Assert the new prefix is on screen (probe not vacuous).
- Assert the `<secret>` half occurs in **no text and no attribute**.

### AC2 — while the key is shown, the secret half occurs exactly once

- Mount with one key.
- Create a new key whose plaintext is `<handle>.<secret>`.
- Do **not** dismiss.
- Assert the secret half occurs **exactly once** in the whole screen's text (the key view).
- Assert the list area (`ul[aria-label]`) does **not** contain the secret half.
- Assert the secret half occurs in **no attribute**.

### AC3 — extra fields under many names, nested and array, are never rendered

- Build a fixture that adds to a measured key:
  - `plaintextKey`
  - `secret`
  - `key`
  - `token`
  - `apiKey`
  - `secretHash`
  - a nested object `{ value: '...' }`
  - an array `['...']`
- Use a single sentinel (e.g. `T78NEEDLE`) inside every extra value so one search covers all of them.
- Assert the sentinel is in no text and no attribute.
- This extends T77's AC4 with more shapes and names.

### AC4 — the guard truncates a malformed prefix at its first dot

- Mount with a key whose `prefix` is `handle.secrethalf`.
- Assert `handle` is rendered.
- Assert `secrethalf` is in no text and no attribute.
- Assert the display value is exactly `handle`.

### AC5 — a 500 body carrying a key-shaped value is not rendered

- Return a 500 whose problem body includes a key-shaped string.
- Assert `listFailure` is rendered.
- Assert the key-shaped string is in no text and no attribute.

### AC6 — extras and secret halves reach no persistence surface

- Spy on `console.log`, `console.error`, `console.warn`, `console.info`.
- Run the full create → dismiss → list-load flow with extras and a `<handle>.<secret>` plaintext.
- After the flow, assert no console call contains the secret half or any extra sentinel.
- Assert `localStorage` and `sessionStorage` contain neither.
- Assert `window.location.href` contains neither.

## 5 · Files to modify

| File | Change |
|---|---|
| `frontend/src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` | Add the T78 `describe` with AC1–AC6 cases |
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | Add `prefixForDisplay` and use it for the prefix field |

No files are created. No primitives, no catalogue entries.

## 6 · What is intentionally NOT changed

- **The key view** (T75-T76) still shows the full plaintext; T78 only protects the list.
- **Revoke** is T79-T80.
- **T77's cases** are not edited; the guard leaves measured prefixes unchanged.
- **No new primitive** is justified: the guard is a one-line string transformation local to the screen.

## 7 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Guard truncates a legitimate future prefix that contains `.` | Documented trade-off: the contract currently describes `ck_live_xxxx` with no dot. A future change would update the guard and tests. |
| The secret half is matched by accident in a label or fixture | Use a distinct sentinel; assert count of secret half, not just presence/absence. |
| AC2 counts the secret half in an attribute | Search both `textContent` and every attribute value. |
| The guard is bypassed by rendering `key.prefix` elsewhere | Source scan limits reads to `key.prefix`; the guard is the only consumer. |

## 8 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T78-1 | Add a display guard for `prefix`? | **Yes.** A pure `prefixForDisplay` helper truncates at the first `.`. |

## 9 · Deviation from the brief

- None. The brief recommended a guard; this challenge accepts it and fixes its exact shape (truncate at first dot, no state, no primitive, no catalogue word).

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
