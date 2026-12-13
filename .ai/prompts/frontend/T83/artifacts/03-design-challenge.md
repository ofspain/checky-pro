<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T83 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T83 — `adminDeleteAccount` (`tasks.md:155`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a destructive action on a shown account

T82 lets an ADMIN look up an account. T83 adds the first destructive operation: deleting that account. The delete action must:

- appear only when an account result is shown (and only to ADMIN, because `AccountLookup` itself is already ADMIN-only);
- target the account rendered on screen, not the current contents of the UUID input (OQ-T83-2);
- require an inline confirmation (OQ-T83-1), with Cancel focused first and described by the warning;
- send `DELETE /admin/accounts/{accountUuid}` and render the server's new state or a neutral outcome line;
- ignore a second press while a delete is in flight;
- share the generation counter with the lookup so a new lookup cancels a pending delete.

The component remains the only production module that reaches an admin endpoint (T56 AC6 pin), but it now reaches that one path with two methods: `GET` and `DELETE`.

## 2 · Target identity: the rendered account, never the input field

The Delete button's target must be the account currently shown. If the user edits the UUID field after a successful lookup, the Delete button must still refer to the account rendered in the `FieldList`. This is the safer default and matches the confirmation message: "Delete account {{accountUuid}}?" names what is on screen.

```ts
// Snapshot taken when the result renders, not when Delete is pressed.
const [shownAccountUuid, setShownAccountUuid] = useState<string | null>(null);
```

On a successful lookup:

```ts
setAccount(data);
setShownAccountUuid(data.accountUuid);
```

On any new lookup submit (valid or invalid), the generation bumps and the old result is cleared, so `shownAccountUuid` resets as part of the same transition.

Open question **OQ-T83-2** is therefore resolved: the UUID field is a query tool, not an argument to the delete action.

## 3 · Confirmation pattern

Reuse T79's inline confirmation: two buttons (Cancel, Confirm) and a message that describes the action. The Delete button itself is replaced while confirming, so focus has a stable destination.

```tsx
{status === 'result' && account && !deleting && !confirmingDelete ? (
  <ActionButton
    ref={deleteButtonRef}
    onClick={() => {
      setConfirmingDelete(true);
      setDeleteOutcome(null);
    }}
  >
    {t('admin.deleteAction')}
  </ActionButton>
) : null}

{confirmingDelete ? (
  <>
    <Text id="admin-delete-message">
      {t('admin.deleteConfirmMessage', { accountUuid: shownAccountUuid })}
    </Text>
    <ActionButton
      ref={cancelDeleteRef}
      aria-describedby="admin-delete-message"
      onClick={() => {
        setConfirmingDelete(false);
        deleteButtonRef.current?.focus();
      }}
    >
      {t('admin.deleteCancelAction')}
    </ActionButton>
    <ActionButton
      aria-describedby="admin-delete-message"
      onClick={confirmDelete}
    >
      {t('admin.deleteConfirmAction')}
    </ActionButton>
  </>
) : null}
```

**Focus management (L11):**

- Opening confirmation moves focus to Cancel (the safe choice).
- Cancelling returns focus to the Delete button.
- Confirming moves focus to the outcome or the updated result region.
- The confirmation text is `aria-describedby` on both buttons so a screen reader hears the warning when focus lands.

This resolves **OQ-T83-1**: confirmation is required, inline, and Cancel is the default.

## 4 · State design

### 4.1 Status

Extend the existing `LookupStatus` or add a parallel delete status. The cleaner model is one status machine that knows which surface is active:

```ts
type LookupStatus = 'idle' | 'loading' | 'result' | 'outcome';
type DeleteStatus = 'idle' | 'confirming' | 'deleting' | 'result' | 'outcome';
```

`LookupStatus` stays responsible for the form and lookup result; `DeleteStatus` is responsible for the confirmation and delete outcome. They can coexist only in the transition where a new lookup clears a pending delete.

### 4.2 Outcomes

Delete outcomes name the UUID and never echo server text:

```ts
type DeleteOutcome = {
  kind: 'notFound' | 'forbidden' | 'conflict' | 'failed';
  accountUuid: string;
};
```

A 200 is not an "outcome" — it is a new account state rendered as a result. A 404, 403, 409, or any other status becomes a `DeleteOutcome` with a catalogue line.

### 4.3 In-flight guard

A boolean or a `Set` is enough because there is only one delete at a time:

```ts
const deleting = useRef(false);
```

`deleting.current = true` on confirm; `false` on settle. The Confirm button is ignored while true. The Delete button also checks `deleting` so a rapid second click does nothing.

### 4.4 Generation sharing

`generation.current` is already shared for the lookup. A delete does not need its own generation unless the screen supports multiple concurrent deletes, which it does not. The important property is:

- A new lookup submit bumps `generation` and clears `account`, `shownAccountUuid`, `confirmingDelete`, `deleteOutcome`, and sets `deleteStatus` to idle.
- A pending delete that settles after that finds `account` gone and its UI no longer rendered; it should still clear `deleting.current` but must not re-render a stale result.

The simplest guard is to check, in the delete settle callback, that `shownAccountUuid` is still the UUID that was deleted:

```ts
function confirmDelete(): void {
  if (deleting.current) return;
  const target = shownAccountUuid;
  if (target === null) return;
  deleting.current = true;
  setDeleteStatus('deleting');
  setConfirmingDelete(false);
  void createAuthApi(tabSessionBoundary(navigate))
    .DELETE('/admin/accounts/{accountUuid}', { params: { path: { accountUuid: target } }, parseAs: 'stream' })
    .then(async ({ response }) => {
      if (deleting.current === false) return; // superseded by a new lookup
      if (response.status === 200) {
        const body = await response.json().catch(() => undefined) as unknown;
        const updated = body as AccountResponse;
        if (shownAccountUuid === target) {
          setAccount(updated);
          setDeleteStatus('result');
        }
      } else if (response.status === 404) {
        setDeleteOutcome({ kind: 'notFound', accountUuid: target });
        setDeleteStatus('outcome');
      } else if (response.status === 403) {
        setDeleteOutcome({ kind: 'forbidden', accountUuid: target });
        setDeleteStatus('outcome');
      } else if (response.status === 409) {
        setDeleteOutcome({ kind: 'conflict', accountUuid: target });
        setDeleteStatus('outcome');
      } else {
        setDeleteOutcome({ kind: 'failed', accountUuid: target });
        setDeleteStatus('outcome');
      }
      deleting.current = false;
    }, () => {
      if (shownAccountUuid !== target) {
        deleting.current = false;
        return;
      }
      setDeleteOutcome({ kind: 'failed', accountUuid: target });
      setDeleteStatus('outcome');
      deleting.current = false;
    });
}
```

Note: the body is parsed only on 200; this preserves the reader-census contract from T75/T82.

### 4.5 Alternative: a single status machine

One could fold delete into `LookupStatus` as `'deleting'`, `'deleteResult'`, `'deleteOutcome'`. This reduces state but couples lookup and delete rendering. The brief says T83 depends on T82's account state and generation counter, not on its status type. Keeping two status variables is the more maintainable choice and matches T79/T80's separation between list state and revoke state.

## 5 · Rendering plan

### 5.1 Result region

When `lookupStatus === 'result' && account`, render the `FieldList` plus the Delete button. After a successful delete that returns `DELETED`, the `FieldList` re-renders with the updated account. The Delete button may disappear once the status is `DELETED` (OQ-T83-4); this is the safer default because a deleted account cannot be deleted again.

### 5.2 Status region

The existing `StatusRegion` handles lookup messages. Add delete messages below or beside it. Because `StatusRegion` is a live region, a delete outcome inserted there is announced. Keep lookup and delete messages in the same region so announcements do not compete.

```tsx
<StatusRegion>
  {/* lookup messages, unchanged */}
  {deleteStatus === 'deleting' ? <Text>{t('admin.deleteSubmitting')}</Text> : null}
  {deleteOutcome?.kind === 'notFound' ? <Text>{t('admin.deleteNotFoundMessage', { accountUuid: deleteOutcome.accountUuid })}</Text> : null}
  {deleteOutcome?.kind === 'forbidden' ? <Text>{t('admin.deleteForbiddenMessage', { accountUuid: deleteOutcome.accountUuid })}</Text> : null}
  {deleteOutcome?.kind === 'conflict' ? <Text>{t('admin.deleteConflictMessage', { accountUuid: deleteOutcome.accountUuid })}</Text> : null}
  {deleteOutcome?.kind === 'failed' ? <Text>{t('admin.deleteFailedMessage', { accountUuid: deleteOutcome.accountUuid })}</Text> : null}
</StatusRegion>
```

### 5.3 Where the confirmation lives

Render the confirmation inline, immediately after the `FieldList` for the account it affects. Do not use a modal or a separate route: T79's pattern is proven, keeps focus local, and avoids a new route just for confirmation.

## 6 · API contract

`DELETE /admin/accounts/{accountUuid}` (`auth.ts:224-225`) returns `200` with an `AccountResponse`. On 200 the body is parsed; on every other status only the status code is inspected. The path literal is identical to the GET path, satisfying the T56 pin update.

## 7 · Catalogue additions

```ts
admin: {
  // ... existing T82 keys ...
  deleteAction: 'Delete',
  deleteSubmitting: 'Deleting…',
  deleteConfirmMessage: 'Delete account {{accountUuid}}?',
  deleteCancelAction: 'Cancel',
  deleteConfirmAction: 'Delete',
  deleteNotFoundMessage: 'Account {{accountUuid}} was not found.',
  deleteForbiddenMessage: 'You are not allowed to delete account {{accountUuid}}.',
  deleteConflictMessage: 'Account {{accountUuid}} could not be deleted because it is in use.',
  deleteFailedMessage: 'Could not delete account {{accountUuid}}.',
}
```

Every new key is asserted through `t()` in the named suite (AC6).

## 8 · Acceptance criteria design

### AC1 — role matrix

No change from T82. `AccountLookup` is rendered only for ADMIN. The delete button is part of the lookup result, so COMPLIANCE never sees it.

### AC2 — delete action appears only on a result

- After a successful lookup, the Delete button is present and labelled by `admin.deleteAction`.
- After a lookup outcome (404/403/failed/invalid), no Delete button is present.
- After a delete returns `DELETED`, the Delete button is absent (OQ-T83-4 default).

### AC3 — confirmation

- Clicking Delete shows `admin.deleteConfirmMessage` with the looked-up UUID, a Cancel button, and a Confirm button.
- Cancel hides the confirmation and sends no request.
- Confirm sends exactly one `DELETE /admin/accounts/{accountUuid}`.

### AC4 — target UUID is the rendered account, not the input field

- Look up UUID A.
- Change the input to UUID B (invalid or valid, no submit).
- Click Delete and Confirm.
- Assert the request path contains UUID A, not B.

### AC5 — outcomes name the UUID and never echo server text

- 200 + status `DELETED` → `FieldList` shows `admin.statusDeleted`.
- 404 → `admin.deleteNotFoundMessage` with the UUID; no server title/detail.
- 403 → `admin.deleteForbiddenMessage` with the UUID; no server title/detail.
- 409 → `admin.deleteConflictMessage` with the UUID; no server title/detail.
- 500/transport → `admin.deleteFailedMessage` with the UUID; no server title/detail.

### AC6 — busy state and second press ignored

- While delete is in flight, the Confirm button shows `aria-busy` and a busy word (optional) or simply ignores clicks.
- A second click during the flight sends no additional request.
- A second lookup during the delete flight cancels the delete UI (the generation bump clears account and confirmation state).

### AC7 — generation sharing

- Start a delete, hold the response.
- Submit a new lookup with a different UUID, release the delete response first.
- Assert the delete outcome does not appear.
- Release the lookup response.
- Assert the new account is shown.

### AC8 — body parsed only on 200

- Add a census row for `DELETE /admin/accounts/{accountUuid}` in `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` with `reader: true` (the 200 body is read) and confirm the test still passes.
- All non-200 branches do not read `response.json()`.

### AC9 — catalogue and census

- Assert every new catalogue key is rendered through `t()`.
- Update T56's AC6 pin from "exactly one admin endpoint is fetched, from exactly one module" to "exactly one admin endpoint path literal is used, by GET and DELETE, in exactly one module (`features/admin/AccountLookup.tsx`)".

## 9 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/features/admin/adminOperation_adminDeleteAccount_matchesRoleMatrix.test.tsx` | T83 named suite |

### Modify

| Path | What |
|---|---|
| `frontend/src/features/admin/AccountLookup.tsx` | Add delete button, confirmation, request, outcomes |
| `frontend/src/i18n/catalogue.ts` | Add delete keys |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add DELETE admin accounts row |
| `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | Update T56 AC6 pin: one path, two methods, one module |

## 10 · Open questions

| ID | Question | Proposed resolution |
|---|---|---|
| OQ-T83-1 | Should deletion require confirmation? | **Yes.** Inline Cancel/Confirm, Cancel focused first. |
| OQ-T83-2 | Should the target UUID be the input or the rendered account? | **Rendered account.** Snapshot `shownAccountUuid` on result. |
| OQ-T83-3 | What does the backend do on 409? | Out of scope for frontend; map 409 to a conflict line and document. |
| OQ-T83-4 | Should the Delete button remain after the account is deleted? | **No.** A deleted account cannot be deleted again; hide the button. |

## 11 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| User edits the UUID field and deletes the wrong account | Target is `shownAccountUuid`, taken from the result, not the input. |
| Double-click on Confirm sends two deletes | `deleting` ref ignores the second click. |
| Stale delete result overwrites a newer lookup | Generation bump on lookup clears result and confirmation state; settle callback also checks `shownAccountUuid`. |
| Focus lost when confirmation appears/disappears | Focus refs move to Cancel on open and back to Delete on cancel; after confirm, focus moves to the status region. |
| T56 pin breaks because two methods now hit the admin path | Update the assertion to count path literals, not method calls, and assert both methods are in the same module. |

## 12 · Conclusion

T83 extends `AccountLookup` with a destructive operation while keeping the component the sole admin-endpoint caller. The design reuses T79's inline confirmation, T82's generation counter, and the existing `StatusRegion`/`FieldList` primitives. The key decisions are: (1) delete targets the rendered account, not the input; (2) confirmation is inline with Cancel focused; (3) body is parsed only on 200; (4) the T56 pin is relaxed from "one endpoint" to "one endpoint path, GET and DELETE, one module".
