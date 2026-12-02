<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T56 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T56 — Breach rejection shows server copy |
| **Consumes** | `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/05-implementation-plan.md` |

---

## 1 · The contract I committed yesterday stated the wrong URIs

`2143599d` described the discriminators as `about:blank#validation-error` and
`about:blank#current-password-mismatch`. **The server emits neither.**
`ProblemTypes.java:11-26` defines:

```
BASE = "https://checky.pro/problems/"
VALIDATION_ERROR            = BASE + "validation-error"
CURRENT_PASSWORD_MISMATCH   = BASE + "current-password-mismatch"
```

Had this gone unmeasured, **the screen would have branched on a value the server never sends** — and the
fallback path would have made it look like it worked, because an unmatched `type` falls through to generic
copy. A wrong discriminator fails *quietly*, which is the worst direction.

That file's own header is the reason this is more than a typo: it calls these values *"part of the public
API contract (contracts/api/auth.yaml)"* and says *"never change a published value"* — a claim that was
aspirational while `auth.yaml` declared no error responses at all.

**Corrected, and the correction paid for itself.** The two URIs are now an `enum` on `ProblemDetail.type`,
so `openapi-typescript` emits a **literal union**:

```ts
type?: "https://checky.pro/problems/validation-error" | "https://checky.pro/problems/current-password-mismatch"
```

**The branching is now compile-checked.** A typo is a `tsc` error rather than a silent fallthrough — a
strictly stronger instrument than the string comparison the freeze assumed. Verified:
`AuthOpenApiContractTest` **11/11**, frontend **2268/2268**, `tsc` exit 0.

## 2 · T55 wrote a case to forbid exactly what T56 does, and said so

`changePasswordRequiresCurrentPassword.test.tsx:350` — **"names NO reason for the failure, whatever the
origin"**:

```ts
installTypedTransport(400, '{"type":"CURRENT_PASSWORD_MISMATCH","detail":"wrong current password"}',
  'application/problem+json');
...
const REASON_WORDS = ['mismatch', 'incorrect', 'wrong', 'invalid', 'expired', 'current password is',
  'does not match', 'CURRENT_PASSWORD', 'VALIDATION', 'detail'];
```

It asserts the screen contains **none** of those words while being handed a `detail` that says "wrong
current password". **T56's AC1 and AC2 both violate it**, deliberately.

This is not an accident of coupling. `ChangePasswordScreen.tsx:22-26` says:

> *"`contracts/api/auth.yaml` declares only `204` for this operation … **Tasks 56 and 57 own that copy once
> the contract declares it.** So do not add a reason here while the contract is silent, and do not read the
> body to find one."*

**T55 pinned the then-correct behaviour with a case built to fail when this task landed.** The precedent is
T48/T49 inverted: there, a case written expecting to fail **passed**, because five empty strings are equal
too, and it became an attribution pin. Here the case will genuinely fail, and T54's precedent governs what
to do — **REWRITTEN, NOT DELETED**, in its own words, against the advice to delete.

So `:350` becomes **T56's attribution pin**: rewritten to assert the new behaviour while recording in its
own comment that it used to forbid it, and which task reversed it. Deleting it would erase the only
executable record that the reversal was intended rather than accidental.

## 3 · A title is a claim with no instrument — and one is now false

`:294` reads:

```ts
['a 400, which is a current-password mismatch the client cannot see', () => { installTypedTransport(400); }],
```

Once T56 lands, **the client can see it.** The fixture still passes — its body is `null`, so `error` is
`undefined` and the generic fallback holds — so **nothing will fail and the title will simply be wrong.**

T52's lesson exactly: *a case title is a claim with no instrument.* It must be rewritten by hand because
no test will ever complain.

## 4 · Phase 4's file prediction was imprecise, and the unit was wrong

The freeze said *"six `account.failureMessage` assertions must be retargeted."* Measuring the fixtures
behind them:

| site | fixture | after T56 |
|---|---|---|
| `:267`, `:305`, `:357`, `:489`, `:494` | 400/409/500 with **`null` body** | `error` is `undefined` → generic copy → **unchanged** |
| `:346` | the three null-body origins | **unchanged** |
| `:350`'s case | 400 **with a `detail`** | **conflicts by design** (§2) |

**The assertion was never the unit — the case is.** Six assertions share one catalogue key, and only the
case whose fixture carries a body can change behaviour. The freeze counted keys where it should have
counted fixtures.

## 5 · Order of work

1. `i18n/catalogue.ts` — a mismatch string (`OQ-T56-5`), keeping `account.failureMessage` for the
   unknown-400 fallback.
2. `ChangePasswordScreen.tsx` — branch on the typed `type` union; **rewrite the header comment** (AC10),
   since it currently instructs the opposite.
3. `RegisterScreen.tsx` — a `failure` status, and the branch that stays on the form **only** for a 400
   `validation-error`, so 409/500 keep navigating (AC5).
4. T55's suite — rewrite `:350`'s case and `:294`'s title.
5. The new suite, then commit **before** the harness runs.

**Phase 5 complete.** No code changed.
