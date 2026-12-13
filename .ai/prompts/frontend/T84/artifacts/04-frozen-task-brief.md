<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T84 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-13).

| | |
|---|---|
| **Task** | T84 — adminActivateAccount (R27) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Checked before freezing

| Question | How | Answer |
|---|---|---|
| Kimi §8: `auth.ts:231-241, 1028-1049` | `libs/ts/api-client/src/generated/auth.ts` | **Correct** |
| **Kimi §5.3: one call, `client[config.method](config.path(target), …)`** | A scratch module with exactly that shape, `tsc --noEmit` (deleted after) | **Does not compile**: `TS2349: This expression is not callable. Each member of the union type 'ClientMethod<paths, "delete", …> \| ClientMethod<paths, "post", …>' has signatures, but none of those signatures are compatible`. And even if it did: the client census finds calls by `/\.\s*(POST\|GET\|PUT\|PATCH\|DELETE)\s*\(/` (`generatedClientCalls…test.ts:86`) and T56's method pin by `\.(GET\|…)\(\s*'/admin/`; a computed call is invisible to both, so the census would lose the `DELETE` row and nothing would see the `POST` |
| **Kimi §5.4: `submit()` resets `actionInFlightRef.current = null`** | Interleaving, from the sketch | **Opens a double send.** Action on A in flight → lookup B (ref reset) → action on B confirmed (ref = B) → **A settles: `finish` sets the ref to `null` while B is still in flight** → a second press on B passes the guard. T83 did not reset in `submit()` for this reason; its AC7b pins the opposite half (a superseded request still releases) |
| Kimi §3 state + ref for in-flight | §5.1 checks the **state**, §5.3 both | One source: the **ref** guards (synchronous), the state renders busy. Both set together, cleared only by the request that set them |
| Kimi §6.1 `actionLabelKey`, `confirmActionKey` | Its own type (§4) | **Not in the type.** Settled below (D4) |
| Kimi §7 confirm copy "will be activated and marked as email-verified" | OQ-T84-1's reason for asking at all | **Omits the point**: the holder never confirmed the address. Copy names it (D6) |

## 1 · Phase 3 (Kimi), item by item

| # | Kimi | Decision |
|---|---|---|
| 1 | Generalise, action-keyed, inside `AccountLookup.tsx`, T83's suite unchanged | **ACCEPTED** (OQ-T84-2) |
| 2 | Availability table (§2) | **ACCEPTED** |
| 3 | One confirmation at a time; one action in flight; both buttons busy | **ACCEPTED** |
| 4 | Computed client call | **REPLACED**: literal calls, one per action (D3) |
| 5 | `submit()` resets the in-flight ref | **REJECTED** (§0) |
| 6 | Per-action keys; T83's keys untouched | **ACCEPTED** |
| 7 | Confirmation (OQ-T84-1), 409 copy (OQ-T84-3) | **ACCEPTED**, confirm copy changed |
| 8 | OQ-T84-4 noted | **Carried** |

## 2 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `type ActionName = 'delete' \| 'activate'`. State: `confirmingAction: ActionName \| null`, `busyAction: ActionName \| null` (render), `actionOutcome: { action, kind, accountUuid } \| null`; refs: in-flight (`ActionName \| null`, the guard), one button ref per action, Cancel, outcome holder. **T83's observable behaviour is unchanged**: its suite passes with no edit |
| **D2** | Availability: `delete` iff `status !== 'DELETED'`; `activate` iff `status === 'PENDING_VERIFICATION'`. Buttons in that order: **Activate, then Delete** (the routine action before the terminal one) |
| **D3** | `send(name, target)` is a `switch` with one **literal** call per action: `.DELETE('/admin/accounts/{accountUuid}', …)` and `.POST('/admin/accounts/{accountUuid}/activate', …)`, both `parseAs: 'stream'`. Settle shared: ref cleared **first** (only by the request that set it; `submit()` never touches it), then the generation check, then the outcome (T83 D4, D5, D8) |
| **D4** | Per-action catalogue keys in a `Record<ActionName, {...}>` of key strings, passed to `t()`: action label, confirm message, cancel, confirm, submitting, succeeded, notFound, forbidden, conflict, failed. Delete's map is exactly T83's ten keys |
| **D5** | Opening a step clears the last outcome and closes any other step; both buttons `aria-busy` while any action is in flight; a press while busy does nothing |
| **D6** | Catalogue `admin.activate*`: `activateAction` 'Activate this account'; `activateConfirmMessage` 'Account {{accountUuid}} will be activated and its email marked verified, without the account holder confirming it.'; `activateCancelAction` 'Cancel'; `activateConfirmAction` 'Activate'; `activateSubmitting` 'Activating…'; `activatedMessage` 'Account {{accountUuid}} was activated.'; `activateNotFoundMessage` 'No account was found with ID {{accountUuid}}.'; `activateForbiddenMessage` 'You do not have access to activate account {{accountUuid}}.'; `activateNoLongerPendingMessage` 'Account {{accountUuid}} is no longer waiting for verification.'; `activateFailedMessage` 'Account {{accountUuid}} may not have been activated.' |
| **D7** | T56 pin: the `/admin/` literals as a set equal `{'/admin/accounts/{accountUuid}', '/admin/accounts/{accountUuid}/activate'}`; methods on them exactly `DELETE`, `GET`, `POST`. Client census `POST` row, `reader` / `streams: true` |

## 3 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | Shown `PENDING_VERIFICATION`: Activate and Delete, Activate first. `ACTIVE`, `LOCKED`, `SUSPENDED`, unknown: Delete only. `DELETED`: neither. COMPLIANCE: no lookup surface, no request |
| **AC2** | Look up A, field to B, Activate, Confirm: one `POST …/A/activate`, no `DELETE` |
| **AC3** | Step focuses Cancel, described by the message naming A (and the unconfirmed email); Cancel sends nothing, focuses Activate; opening Activate's step after Delete's closes Delete's |
| **AC4** | 200 (`ACTIVE`, verified): status `admin.statusActive`, verification `admin.emailVerified`, Activate gone, Delete still there; `activatedMessage` announced and focused |
| **AC5** | 404, 403, 409, 500, transport: the five activate lines naming A, announced, focused; result cleared; no server text |
| **AC6** | Busy: `activateSubmitting` in the region; **both** buttons `aria-busy`; pressing Delete or Activate opens nothing |
| **AC7** | A lookup of B supersedes an activation of A: no A line. **And the double-send interleaving (§0) cannot happen**: A in flight, look up B, act on B, A settles, a second press on B sends nothing more |
| **AC8** | Catalogue via `t()`; census rows from their own failures; **T83's suite unchanged and green** |

## 4 · Files

**Create:** `features/admin/adminOperation_adminActivateAccount_matchesRoleMatrix.test.tsx`. **Modify:**
`features/admin/AccountLookup.tsx`, `i18n/catalogue.ts`, census suites from their own failures. **Not:** `spec/**`,
`contracts/**`, `services/**`, T83's named suite.

## 5 · Carried

**OQ-T84-4** (COMPLIANCE cannot reach the lookup, and T85-T87 are its operations too: **needs an owner decision
before T85**), OQ-T83-4 (backend), OQ-T83-3, OQ-T82-1, D6.
