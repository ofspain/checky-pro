<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T38 · Phase 2 — Task Implementation Brief

**Task.** T38: `signOutThenSignInRequiresCredentials` (R19).

**Purpose.** After sign-out, starting sign-in again must stop at the hosted page's password step.

**Scope.**
- **In:** a `pnpm e2e` file, live, as a person signs out and in.
- **Out:**
  - revoke-all and password reset across devices (Q15, D-032, not built);
  - any production change, since the behaviour holds (00 §2);
  - the spec's "Blocked on Q15" tag, since `spec/` is not edited.

**Acceptance criteria.**
- **AC1.** Sign in, press "Sign out", land on `/app/signed-out`, press "Sign in": the browser stops at `/login`. The
  password field is shown and no authorization code is issued.
- **AC2.** The sign-out went through the end-session endpoint: `/connect/logout`, with `id_token_hint` and the allowlisted
  `post_logout_redirect_uri`.
- **AC3. CONTROL:** in the same browser **without** signing out, a second sign-in resumes silently (`/app/callback` with a
  code, no `/login`). This shows the SAS session does persist, so AC1's result comes from the sign-out.
- **AC4.** After sign-out, the old session's authority is gone at the server. A direct `/oauth2/authorize` in the same
  browser redirects to `/login`, whatever cookie remains.
- **AC5.** Signing in again with the password succeeds and lands home, so the step shown is a working one.
- **AC6.** The record: `tasks.md:66` names `signOutThenSignInRequiresCredentials`.

**Files.** Create `frontend/e2e/signOutThenSignInRequiresCredentials.e2e.ts`. `signIn` is reused from T134's file, by
copy or by a shared helper (OQ-T38-2). Not touched: production code, `spec/`.

**Verification.** `pnpm e2e`. Hand check: a sign-out that skips `/connect/logout` (by editing `endSession.ts` in the main
checkout and restoring it, since the dev server serves the main checkout) must fail AC1 and AC2.

## Open questions

- **OQ-T38-1.** Build T38 although `tasks.md` tags it "Blocked on Q15"?
  - **(a) Proposed:** yes. Q15 concerns other devices; this task is the same browser, built by T36 and measured working
    (00 §2). The tag is recorded as not applying, and `spec/` is not edited.
  - (b) Wait for D-032.
- **OQ-T38-2.** How to share `signIn` with T134's file.
  - **(a) Proposed:** move it to `e2e/support/signIn.ts`, imported by both; T134's file changes only its import.
  - (b) Copy it.
