<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T72 · Phase 6 — Implementation

| | |
|---|---|
| **Task** | T72 — Regenerate shows once (R13) |
| **Consumes** | `artifacts/05-implementation-plan.md` |
| **Produces** | the code, the named suite, and this record |

## 1 · Verification

| Command | Result |
|---|---|
| `vitest run src/features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx` | **55 / 55** |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| `vitest run` | **2654 / 2654**, 57 files |

Per-`describe` counts, measured: fixture 1, AC1 4, AC2 6, AC3 3, AC4 3, AC5 4, AC6 3, AC7 4, **AC8 7**,
AC9 3, AC10 4, AC11 3, AC12 3, AC13 2, AC14 2, AC15 3.

## 2 · The bug the whole stack had hidden

Four cases sat on `mfa.regenerating` waiting for an outcome that could never arrive.

**`openapi-fetch` parses a non-2xx body itself even under `parseAs: 'stream'`.** Measured from inside the
handler: for a 400, `Object.keys(result)` is `['error', 'response']`, `response.bodyUsed` is **already
`true`**, and `error` holds the parsed problem document. So `response.clone().json()` — the shape T68
established and the shape I planned in D3 — **never settles** on a failure. The success path is untouched
by the library, which is the whole point of the stream, so it still clones and parses.

Nothing in this tree had read a problem document off a streamed call before, so nothing had met this.
`TR-T72-32` puts the hanging clone back.

## 3 · The design gap my own plan had

`AC5`'s "offers the action again after a regeneration" failed, and it was right to. The plan put the
affordance on `'offering'` alone, which makes the action available **once per page load** — somebody who
mistypes the new list while copying it cannot replace it again without signing out.

It now renders on `'regenerated'` too, and moved **out of the `<Form>`**: a control that must appear on a
view where its container does not is not a child of that container. Still not on `'confirmed'` — that is
an enrollment wizard's last step, where offering to destroy an unacknowledged set would sit beside the
gate asking the visitor to confirm they saved it. `TR-T72-16` and `-17` hold both edges.

## 4 · The instrument findings

### 4.1 The census scan called the new call a non-reader

Its statement window ends at the **first `;`-terminated line below the call**, and the ref-lowering
assignment T71's shape puts first truncated the window above the parse. The fix is not a row claiming
`non-reader` — that is false, and the suite calls it the dangerous direction — but reading the body up
front, which is better code anyway: `await` yields, so lowering the guard first leaves a window in which a
second click mints a third set.

### 4.2 The L2 scan reported an autofill hint that does not exist

`/current-password|new-password/gi` matched `…/problems/current-password-mismatch`. The case that fires
asserts this shape appears in **no** production file — no screen here asks a password manager to fill a
sign-in credential — so excusing a URN with a permitted row would have spent a deliberately-empty negative
on a hit that never contradicted it. The pattern now rejects a hyphenated identifier, keeps every attribute
spelling, and `TR-T72-48` widens it back.

### 4.3 Three predecessor pins moved for reasons they predicted in writing

- **T66's `/\berror\b/` list is scoped to the begin handler.** "Status: yes. Document: no." is still right
  for that call and measurably wrong for T72's. Third needle in that one case to need scoping, after
  `.json(` and `parseAs` — and its own comment says why: *a file-level needle cannot tell two calls apart.*
- **T66's `.json(` count went 1 → 3 → 2 within this task**, the third parse being the clone that hung.
- **T70's focus count is 6, not 7.** The `not-enrolled` arm focuses nothing: the password was accepted and
  the code was never reached, so there is no field to correct.

### 4.4 And one in my own new suite

AC12's first draft scanned each predecessor **entire** and failed on T71, which contains the literal
`'/regenerate/i,'` inside the assertion that checks the needle is gone. A scan that reads something real
and says it about something else, for the third time in this pipeline. Scoped to the parsed needle list.

## 5 · The MFA sequence is over

T70's union table is now **empty**, and three of its cases **invert** rather than shrink, because a loop
over an empty table asserts nothing. Each predecessor must now forbid *nothing* and must carry the positive
claim the needles stood in for: the screen names exactly the three MFA paths `auth.yaml` declares. T71's
two forward-looking cases invert the same way.

## 6 · Measured, not recited

Every budget count came from the scans' own per-key totals, printed by a temporary probe and then removed —
not inferred from an overage and not recited: screen `enroll` **5**, catalogue `two-factor` **7**,
catalogue `enroll` **1** (a *key*, not a value), screen `mfa` **73** / `recovery` **25** / `totp` **10**,
catalogue `authenticator` **12** / `recovery` **24**, client `mfa` **3** / `recovery` **1**.

## 7 · Carried, not fixed

`FU-T43-2` (the twelfth shim), `FU-T71-1` (T71's 404 reads "try again"), T67's render-value guard in
`confirm` and its `F6`, and the stale `spec/` markers. None is T72's.
