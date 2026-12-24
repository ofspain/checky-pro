<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T136 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. Kimi again could not reach the stack or load auth's Testcontainers suite. Both were
run here: `pnpm e2e` **15/15** at this phase (medians 487-505 ms), auth **803/803** at Phase 10.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **T136** "identity errors stay indistinguishable across account states" | six states, live: one `302` to `/login?error`, the same headers, the same page, the one sentence, no state word | **met** |
| **L4**, copy, redirect target and visual treatment | the page byte-identical with CSRF masked | **met** |
| **L4**, timing; `agents.md:44` keeps the SPA's duty to its own rendering | T29's suite (clock at zero) for the SPA; server timing measured too, medians within 50 ms | **met**, and beyond the SPA's own scope |
| auth **L5**, login does "not reveal whether an email exists, whether an account is locked/suspended/deleted" | was broken by timing (00 §2), fixed in 76c4a913, and the gate fails against the revert (07 §2) | **met after the fix** |
| **`identityErrorsIndistinguishableAcrossAccountStates`** | T29's 60 cases unchanged and green; the gate 5/5; the record asserted | **met** |

## 3 · Verdict

**PASS.** OQ-T136-1 (a) was the owner's choice; OQ-T136-2 (a) was frozen, then measured and closed: registration shows no
leak. Carried: MFA refusal timing has not been measured.
