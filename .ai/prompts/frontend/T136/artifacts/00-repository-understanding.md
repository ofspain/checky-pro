<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T136 · Phase 0 — Repository Understanding

**T136, the enumeration gate** (`tasks.md:249`): "Identity errors stay indistinguishable across account states." Verifies
`identityErrorsIndistinguishableAcrossAccountStates`; cites **L4** (`design.md`), which lists copy, redirect target, visual
treatment and **timing**. `agents.md:44` narrows the SPA's timing duty to "the SPA's own rendering only".

## 1 · What exists

- **`auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx`**, built by **T29** (2026-10-29), now **60 cases**.
  - **Why hostile fixtures:** a failed sign-in never reached the SPA; Spring re-rendered its own `/login`. So T29 fed the
    SPA five hostile callbacks, each carrying its state's words, and proved one outcome with no state word reaching any
    surface. It also checks the clock at zero, no timers keyed on a cause, no state names in modules or copy.
- **What changed since:** T134 replaced Spring's page with auth's own `LoginPageFilter`. The surface where a state could
  show is now ours, and it can be measured.

## 2 · Measured live, 2026-12-24 (local stack, scratch accounts, the hosted page as a browser posts it)

**Copy and redirect: identical.** Every state below answers `302` to `/login?error`. The page that follows is
byte-identical with the CSRF value masked, and shows the one sentence.

**Timing: not identical.** Four interleaved rounds, in shuffled order:

| Account | Median to refuse |
|---|---|
| active, wrong password | **507 ms** (600, 494, 520, 489) |
| unknown email | 9 ms |
| pending verification, right password | 6 ms |
| suspended, right password | 7 ms |
| locked, right password | 8 ms |
| deleted, right password | 7 ms |

**Cause, from the source:** `TotpAuthenticationProvider`:
- `loadUserDetailsOrFail` refuses an unknown email before any hash;
- `verifyAccountUsableOrFail` refuses a disabled or locked account before any hash;
- only a usable account reaches `passwordEncoder.matches`, the ~500 ms.

Spring's own `DaoAuthenticationProvider` hashes a dummy password when the user is not found; this provider does not.
**This breaks auth's L5** (`spec/auth-service/design.md:9`): login must "not reveal whether an email exists, whether an
account is locked/suspended/deleted". A prober learns which emails hold a live account. The other states cannot be told
apart from each other.

**Other public forms** (four rounds, existing against unknown email):
- password-reset request: 17 / 13 ms;
- resend verification: 11 / 12 ms;
- registration: 579 / 749 ms, **not settled** at four samples.

All replies are identical.
