<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T83 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-13).

| | |
|---|---|
| **Task** | T83 — adminDeleteAccount (R27) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Checked before freezing

| Question | Source | Answer |
|---|---|---|
| Kimi §6: the generated operation is at `auth.ts:224-225` | `libs/ts/api-client/src/generated/auth.ts:225` | **Correct** (`delete: operations["adminDeleteAccount"]`) |
| **What a 409 means** (Kimi §7: "because it is in use") | `Account.markDeleted()` throws only `if (status == DELETED)` (`Account.java:109-111`); measured live (00 §2): `"cannot delete while DELETED"` | **Kimi's copy is wrong.** 409 means **already deleted**, and nothing else today |
| **Kimi §4.4's stale guard** | Its own code | **Inert.** `if (shownAccountUuid === target)` compares two values from the **same render's closure** (`target = shownAccountUuid` a few lines above), so it is always true. `if (deleting.current === false)` is never false at that point: only the settle sets it, and §4.4's lookup reset does not touch it. A 404/409/failed delete settling **after a new lookup** renders "Account A …" under account B's lookup. T82's generation counter exists for exactly this |
| Kimi §5.2: the outcomes are announced | Its region lists busy and four failure lines | **No success line.** After a 200 the only change is inside the `FieldList`, **outside** the live region: the defect T82 Phase 4 measured for the lookup ("Looking up…", then silence) |
| Kimi §7 `deleteFailedMessage: 'Could not delete …'` | T80 D2 (`ApiKeysScreen.tsx:173-177`), measured there: a 5xx or a lost connection **may** have done the work | **Overclaims.** The delete may have happened. T80's "may not have been" |
| Kimi §3 hides Delete while confirming; focus "to the status region" after confirm | T79/T80 (`ApiKeysScreen.tsx:157-165, 370-404`): the action button **stays**, `aria-busy` while in flight; focus returns to it on confirm and moves to the outcome's **`FocusHolder`** in the region on settle | **Follow T79/T80.** A live region is not a focus target; `FocusHolder` is the tree's answer. And with Delete and Confirm both labelled "Delete" both on screen, the names collide: the action is **"Delete this account"** |
| Kimi §4.4 `await response.json().catch(() => undefined) as AccountResponse` | T75 D2's shape is `response.clone().json()` on the success status only | The shape is right, the use is not: an unparseable 200 becomes `setAccount(undefined)` and the result **vanishes silently** while the account **was** deleted |
| Kimi §10 renumbers the OQs and **drops** self-deletion and the deleted-admin token | 01 §3 | **Kept under 01's numbers.** Neither is this task's to fix; both are recorded (§5) |

## 1 · Phase 3 (Kimi), item by item

| # | Kimi | Decision |
|---|---|---|
| 1 | Target is the **rendered** account, snapshot on result (§2) | **ACCEPTED.** It is `account.accountUuid` itself, not a second state variable: one source, no way to diverge |
| 2 | Inline confirmation, Cancel focused, message `aria-describedby` on both (§3) | **ACCEPTED** (T79) |
| 3 | Delete hidden while confirming/deleting | **CHANGED**: stays, `aria-busy` while in flight (T79/T80) |
| 4 | Two status variables (§4.1, §4.5) | **ACCEPTED** |
| 5 | Stale guards (§4.4) | **REPLACED** by the generation counter (D4) |
| 6 | Body read on 200 only, `parseAs: 'stream'` | **ACCEPTED, corrected** (D5) |
| 7 | No success announcement | **ADDED** (D6) |
| 8 | Hide Delete on a `DELETED` account | **ACCEPTED** (01 OQ-T83-2) |
| 9 | Catalogue (§7) | **CHANGED**: 409 copy, failure copy, action name, confirmation consequence, success line (D7) |
| 10 | T56 pin: one path, two methods, one module | **ACCEPTED** |

## 2 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | Delete lives in `AccountLookup.tsx`, under the `FieldList`, only while `status === 'result'` and `account.status !== 'DELETED'`. ADMIN-only by construction (T82) |
| **D2** | Target = `account.accountUuid` **of the rendered account**. The field's text is never read by Delete |
| **D3** | T79's step: Delete opens it (and clears the last delete outcome); focus to **Cancel**; message `id` + `aria-describedby` on Cancel and Confirm; Cancel closes, sends nothing, focus back to Delete |
| **D4** | **Generation.** Confirm bumps `generation.current`, captures `issued`, closes the step, focuses Delete, sets busy. The settle **first** clears the in-flight ref, **then** returns if `generation.current !== issued`. `submit()` (the lookup) already bumps the generation; it also clears the step and the delete outcome. A delete superseded by a lookup renders **nothing** |
| **D5** | `parseAs: 'stream'`; on 200 only, `response.clone().json()`, caught. The 200 is a success **whatever the body**: a body that parses to an account with the **same** `accountUuid` replaces the shown account; otherwise the result is cleared (never left showing the old status). Census row `DELETE`, **`reader` / `streams: true`** (T75's shape) |
| **D6** | Every outcome, the success included, is one line inside the `StatusRegion` in a `FocusHolder`, focused on set (T80 D3). The 200 line names the account |
| **D7** | Catalogue: `deleteAction` 'Delete this account'; `deleteConfirmMessage` 'Account {{accountUuid}} will be deleted. This cannot be undone.'; `deleteCancelAction` 'Cancel'; `deleteConfirmAction` 'Delete'; `deleteSubmitting` 'Deleting…' (in the region while in flight); `deletedMessage` 'Account {{accountUuid}} was deleted.'; `deleteNotFoundMessage` 'No account was found with ID {{accountUuid}}.'; `deleteForbiddenMessage` 'You do not have access to delete account {{accountUuid}}.'; **`deleteAlreadyDeletedMessage` 'Account {{accountUuid}} is already deleted.'**; **`deleteFailedMessage` 'Account {{accountUuid}} may not have been deleted.'** |
| **D8** | 404/403/409/other/transport: the line only; the result is **cleared** (the shown status may no longer be true). 401: the boundary's, nothing rendered |
| **D9** | Second press: Delete while busy does nothing; Confirm twice in one task sends one request (the in-flight ref) |
| **D10** | T56's L4 pin: the `/admin/` literals of `AccountLookup.tsx`, **as a set**, equal `{'/admin/accounts/{accountUuid}'}`, and the methods called with it are exactly `GET` and `DELETE`. Still one module |

## 3 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | ADMIN with a shown result: one "Delete this account". COMPLIANCE: none, no `DELETE` sent. No result, an outcome line, or a `DELETED` account: no Delete |
| **AC2** | Look up A, change the field to B (valid, unsubmitted), Delete, Confirm: exactly one `DELETE` whose path ends in **A** |
| **AC3** | Opening the step focuses Cancel, which is described by the message naming A. Cancel sends nothing and focuses Delete. Only Confirm sends |
| **AC4** | 200 `DELETED`: the status field reads `admin.statusDeleted`, Delete is gone, `deletedMessage` naming A is in the region and focused. 200 with an unparseable body: same line, result cleared |
| **AC5** | 404, 403, 409, 500, transport: the five lines, each naming A, in the region and focused; result cleared; the server's `title`/`detail` appear nowhere |
| **AC6** | Busy: `deleteSubmitting` in the region, Delete `aria-busy`; a press while busy sends nothing; Confirm twice in one task sends one |
| **AC7** | Hold a delete; submit a lookup of B; release the delete with **404** (and, separately, **200**): no delete line, and B's lookup result is what renders |
| **AC8** | Catalogue keys via `t()`; census rows (client census, primitives, T56 pin per D10) from their own failures |

## 4 · Files

**Create:** `features/admin/adminOperation_adminDeleteAccount_matchesRoleMatrix.test.tsx`. **Modify:**
`features/admin/AccountLookup.tsx`, `i18n/catalogue.ts`, census suites from their own failures. **Not:** `spec/**`,
`contracts/**`, `services/**`, `auth/**`.

## 5 · Carried (01's numbering)

| | |
|---|---|
| OQ-T83-3 | Self-deletion is accepted by the server. No client gate (it would need a second token read) |
| **OQ-T83-4** | **Backend:** a deleted account's unexpired access token keeps working, an ADMIN's included (measured: a self-deleted ADMIN deleted another account). For the auth service |
| OQ-T83-5 | 404 and 409 undocumented in `auth.yaml`; malformed UUID → 500, unreachable here |
| OQ-T82-1 | Email shown (owner) |
