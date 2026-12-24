<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T38 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. Its two minor notes:
- **`pnpm e2e` not run by Kimi:** run here at this phase, **20/20**.
- **AC2's live clauses never failed alone:** closed by Phase 10's CONTROL.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **T38** "after sign-out, sign-in shows the password step" | live: sign-out → `/app/signed-out` → its link → the sign-in button → `/login` with the password field; no code issued | **met** |
| **R19** sign-out ends the SAS session through the end-session endpoint | AC2: one `/connect/logout`, this session's `id_token_hint`, return to `/app/signed-out`; AC4: the server issues no code to the same browser afterwards, with `JSESSIONID` still held | **met** |
| Causality | AC3 CONTROL: without sign-out, sign-in resumes silently | **met** |
| **`signOutThenSignInRequiresCredentials`** | 5/5 in `pnpm e2e` | **met** |
| "Blocked on Q15" | Q15/D-032 concerns other devices and is not built; it is not this task (04, OQ-T38-1 a) | **recorded, not applicable** |

## 3 · Verdict

**PASS.** OQ-T38-1 (a) and OQ-T38-2 (a) were frozen on the default. Carried, not T38's: D-032, cross-device sign-out on
revoke-all and password reset.
