<!-- MODEL: Claude Opus 5 — Phase 13 (PR Preparation). -->

# frontend · T71 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T71 — Disable needs password and code (R12) |
| **Consumes** | `artifacts/12-specification-verification.md` |
| **Produces** | `artifacts/13-pr-preparation.md` |
| **Status** | **CLOSED — PASS** |

## 1 · What shipped

R12's disable flow, built onto the screen that already owned MFA. `begin`'s **409** — the only enrollment
signal this client has — now means *enrolled*, and the screen offers a password field and a code field,
**refuses to send while either is missing**, and reports the three outcomes the server actually gives.

| File | Change |
|---|---|
| `features/mfa/MfaEnrollmentScreen.tsx` | three statuses, a third `failureContext`, two field values, a rejection arm, a ref guard, the 409 branch, the disable call, four rejection lines, one switched `<Form>` |
| `api/client.ts` | `'DELETE /accounts/me/mfa/totp'` in `AUTH_FINAL_401_OPERATIONS`, with the measured 400/401 shapes recorded |
| `i18n/catalogue.ts` | ten `mfa.disable*` keys |
| `features/mfa/disableMfaRequiresPasswordAndCode.test.tsx` | **new** — 53 cases, AC1–AC14 |
| 9 sibling suites | nineteen cross-suite gates, each run to see it fail first |

## 2 · Gates

| | |
|---|---|
| Named suite | **53 / 53** |
| Whole suite | **2599 / 2599**, 56 files |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| Mutation harness | **52 / 52 regressions killed**, canary killed, **0 survivors**, **0 broken**, **0 disagreements** |
| Per-case coverage | **53 / 53 targeted** — 53 own, **0 inherited** |
| Kimi gates | Phase 8 and Phase 11 both **accept, no changes required** |

## 3 · The four defects the task found, in the order they surfaced

### 3.1 A double-submit bug in the implementation, found by the suite

The guard was `if (status === 'disabling') return;` — a **render** value. Two clicks dispatched before React
commits the first `setStatus` both read `'offering'`, both pass, and **two removals leave for one action**.
The first destroys the enrollment, so the second is sent against something that no longer exists and the
visitor sees one action produce a success and then a failure, **failure last**. Fixed with a ref.

**My first fix introduced a second bug**, caught on the next run: latching the ref before the completeness
check wedged the form shut after one local refusal. Both are now rows 9 and 10.

### 3.2 Two fixtures asserting a problem shape the server has never sent

`urn:themistra:mfa-already-enrolled`, titled *"MFA already enrolled"*. The server sends
`https://checky.pro/problems/mfa-already-enrolled`, titled *"MFA **is** already enrolled"* — measured on the
running stack. It survived two tasks because **nothing read the `type` on that path**. T71 branches on this
exact response, so it is now load-bearing: pinned by AC13 and by row 40.

### 3.3 A reason that had been false for two tasks, inside a table that contradicted it

The L2 credential table's header said the SPA *"collects a password exactly once, to create an account, and
never to authenticate one"*. R12 falsifies it — and **R16's change-password form had already falsified it at
T55**, which Kimi's finding dated to T71.

The contradiction sat in a row of the same table, two screens below, whose own `why` reads *"It is permitted
because R16 REQUIRES the current password"*. **The counts were right the whole time; nothing could fail over
the sentence, because a reason has no behaviour.**

### 3.4 The pin written to fix 3.3 could not fail either

It read the file through `stripComments`, and **the sentence it guards is a comment**. Row 53 restores the
false sentence and survived against it.

`stripComments` exists because a scan asserting what code **does** must not be satisfied by the comment
explaining it. A scan asserting what the **documentation says** needs the opposite. Both now live in that
suite, deliberately and separately.

**A pin added to protect a claim is itself a claim, and it needs a row.**

## 4 · What the audits caught that the scoreboards could not

| Run | Score | What the audit found anyway |
|---|---|---|
| 1 | 39/41, 1 survivor, 1 broken | The survivor is undetectable *in principle* (§5); `TR-T71-38` was killed only from **outside**, because AC11 asked for "more than zero" predecessors; `TR-T71-35` was **broken**, and 1986 tests had not run. |
| 2 | **41/41 clean** | **Eight untargeted cases**, six of them record or source claims. |
| 3 | **51/51 clean** | **One untargeted case** — Phase 9's own pin. |
| 4 | **52/52 clean** | Nothing. 53/53 per-case. |

Three clean scoreboards, three further findings. That is the fifth consecutive task where the per-case audit
or the Phase 10 pass found something the kill count read past.

## 5 · Limits, stated rather than implied

| | |
|---|---|
| **Enrollment is not observable** | The 409 is the only signal. If the server stopped sending it the disable form would never appear and no test here would fail — which is why the fixture is pinned. |
| **"A valid TOTP code" is the server's** | A browser cannot judge validity; the client requires presence and reports the verdict. Same reading T67 applied to R11's "a live code". |
| **Clearing the credentials is unobservable** | After a 204 the form unmounts and `status` is terminal, so nothing in the DOM, URL or any store can distinguish it. Source-pinned, with the reason stated. |
| **The disable form is offered on arrival** | No separate "ask" affordance. Argued in Phase 12 §3 and recorded as `OQ-T71-5`. |
| **No client bound on `currentPassword`** | Phase 3's proposal was impossible twice: no `maxLength` prop on `PasswordField`, no `PASSWORD_MAX_LENGTH` export, and adding the prop would edit `app/ui/**`, which Phase 3's own file list forbids. |

## 6 · Carried out of T71

| Item | Note |
|---|---|
| **Two spec defects, now carried by six reviews** | R11–R13 still say *"Blocked on Q1"* (Q1 closed **2026-10-08**), and `design.md:127-129` tells future tasks not to invent four endpoints that **are** in `auth.yaml` and that six tasks are built on — including **T72's**. Measured against the contract in Phase 12 §5. `spec/**` is the owner's. |
| `confirm`'s identical ref hole | T67's. Same shape, same hole; recorded beside T71's ref, not fixed. |
| `OQ-T71-4` | If a third mode lands on this route, the eight-value union is what to revisit. |
| `OQ-T71-5` | If a status view is ever wanted, the explicit disable affordance is what to add. |
| `FU-T43-2` | The transport copies. Restated with measurement: 22 definitions in 20 files, 17 distinct bodies, 5 exactly redundant. |
| The harness shells out per row | `npx -y pnpm@12.14.0`, ~100 invocations per table; the local `node_modules/.bin/vitest` would drop it. Inherited from 34 copies. |
| `FU-T70-1`, T67's `F6`, `R26`, `recoveryCodes`' unconstrained array, T70's AC12 parse gap | Carried unchanged. |

## 7 · Next

**T72 — regenerate the recovery codes (R13)**, verifying `regenerateRecoveryCodesShowsOnce`. Every
predecessor still forbids its two needles (`/regenerate/i`, `/recovery-codes/`) on this screen, pinned in
both directions by AC11 and rows 38, 39 and 49. **Phase 0 should read Phase 12 §5.2 first**: `design.md`
currently tells T72 not to invent the endpoint it is built to call.

**T71 — CLOSED, PASS.**
