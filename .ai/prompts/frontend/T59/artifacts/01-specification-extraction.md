<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T59 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T59 — Identical across token states |
| **Verifies** | `identityErrorsIdenticalAcrossTokenStates` (**free — no collision**) |
| **Consumes** | `artifacts/00-repository-understanding.md` |

---

## 1 · Business Rules

- **R30** — when an identity-related screen shows an error, the copy, redirect target and visual treatment
  are identical across the account states **and across bad, expired and already-used tokens**. Covers
  SPA-observable copy, redirects and styling only; *"Server response timing is out of SPA scope."*

## 2 · Locked Decisions

- **L4 `[ALL]`** — enumeration-safe UI for every unauthenticated or low-trust caller, without carve-out
  there; copy, redirects, styling **and timing** identical **across bad, expired and used tokens**, on every
  public or self-service surface. **No lockout timers.**
- L4's ADMIN carve-out (D-033) is **irrelevant** here — it concerns account status, not tokens. L4's timing
  clause does apply, and the R30/L4 timing reading frozen in T58 carries over: L4 is platform-wide, R30 is
  the SPA's slice, T29 owns the SPA-side timer scan tree-wide.

## 3 · The three token states are indistinguishable BY CONSTRUCTION — measured

Both surfaces were scanned with comments stripped:

| | `response.ok` | `.status` | `error` | `data` | `detail` | `.json(` |
|---|---|---|---|---|---|---|
| `VerifyScreen` | **1** | 0 | 0 | 0 | 0 | 0 |
| `PasswordResetScreen` | **1** | 0 | 0 | 0 | 0 | 0 |

The one `type` hit in `VerifyScreen` is `import { … type ReactElement }` — a TypeScript annotation, checked
rather than assumed.

**Neither screen can observe a token state.** Bad, expired and used all arrive as a non-`ok` response and
collapse into one boolean. Both also pass `parseAs: 'stream'`, so the body is never even parsed on success.

> This is the **third** uniformity mechanism in the platform, and the strongest. T58's two settle-only
> surfaces are uniform by not looking; `register` reads `error` and renders `detail`, which is why T58's AC9
> had to record a leak. **T59 has no AC9 analogue** — the measurement above is why, and it is the claim the
> suite must make falsifiable rather than merely true.

## 4 · The contract asymmetry, resolved

| Endpoint | Declared |
|---|---|
| `POST /accounts/verify-email` | **`204` only** — one response, no error, no `ProblemDetail` reference |
| `POST /accounts/password-reset` | `204` and `400`, the `400` carrying `ProblemDetail` (two non-state enum values) |

Phase 0 asked what the contract-side claim is for an endpoint that declares no failures. **It is the
absence itself, pinned.** T58's AC3 asserted *"only these codes"*; T59 inverts it for verify-email:
**exactly one declared response, and no problem schema reachable from it.** A future amendment adding a
`400` with a token-state discriminator would fail that case and force T59 to be revisited — which is
precisely the signal wanted, since the screen's `response.ok` branch is the *entire* defence.

For `/accounts/password-reset` the T58 pin applies unchanged: two codes, and an enum of two values naming no
token state.

## 5 · What the existing suites own, and what they do not

| Suite | Dimension | T59 should |
|---|---|---|
| `verifyFailureShowsOneUniformMessage` (30 cases) | **status**, parametrised `[400, 401, 403, 404, 409, …]`; tokenless link; empty token; dead transport; *"renders the same thing whether or not the server sent a problem document"* | **cite** |
| `passwordResetFailureUsesSameUniformMessage` (13 cases) | the same status list; tokenless; empty; dropped connection; *"shows none of the server problem document, however much of it there is"* | **cite** |

Neither parametrises over **bad / expired / used**. Their 10–11 token-vocabulary hits are prose. T59's
dimension is the **three token states**, which can only travel in the body — the one thing neither screen
reads. Same shape as T58: cite what is owned, measure what is not.

## 6 · Files involved

**Read:** `VerifyScreen`, `PasswordResetScreen`, both existing suites (to cite), `app/routes.tsx`,
`i18n/catalogue.ts`, `contracts/api/auth.yaml`, and T58's suite for the pattern.
**Expected new:** one suite, carrying the spec's own name.
**Expected production changes: none** — §3 measured why. Any production edit is a finding, not a step.

## 7 · Dependencies

`createMemoryRouter` + `appRoutes` · `I18nextProvider` + `en` · `vi.stubGlobal('fetch', …)` with the
browser-`Request` shim · `@themistra/api-client` · `auth.yaml` read as text.

## 8 · Acceptance Criteria (proposed)

| AC | Claim |
|---|---|
| **AC1** | both surfaces produce an **identical outcome** — rendered copy, redirect target, DOM shape, styling — for bad, expired and used, injected as hostile problem documents |
| **AC1b** | each arrival **reached its outcome** (the uniform failure copy), not merely rendered something — T58's lesson, applied from the start |
| **AC2** | the three fixtures are **genuinely three**, each naming its own token state and no other's |
| **AC3** | `verify-email` declares **exactly one response and no problem schema**; `password-reset` declares two codes and a two-value enum naming no token state |
| **AC4** | neither screen reads anything but `response.ok` — source scan, comments stripped, the §3 measurement made executable |
| **AC5** | styling identical across the three states **and non-empty** (T58's correction to Kimi's finding 8) |
| **AC6** | each outcome is reached **with the clock at zero**; no lockout timer |
| **AC7** | the two existing suites are **cited by exact assertion** for status-uniformity, tokenless and empty-token arrivals |
| **AC8** | T58's boundary is stated: **account** states are T58's, token states are T59's |

## 9 · Tests required

The spec's name is free, so the suite is `identityErrorsIdenticalAcrossTokenStates.test.tsx`. Required by
local convention: a fixture-distinctness gate **first**, a positive control per needle, lower bounds on
every text scan, comment stripping on every code scan, a canary whose **breadth is read** rather than its
mere firing, and harness rows that include mirrors for **both** surfaces — T58's first pass left one of two
surfaces riding on the other's reputation.

## 10 · Open Questions

| ID | Question |
|---|---|
| **OQ-T59-1** | AC4 asserts a screen reads *only* `response.ok`. Should it be a blanket "reads nothing else" scan, or an enumerated forbidden list? T58's AC1b used an enumerated list; a blanket scan is stronger but will fail on an unrelated legitimate read. **Recommendation: enumerate, plus a positive assertion that `response.ok` is present** — the T58 shape, which caught its target. |
| **OQ-T59-2** | Does T59 cite T58's suite for the account-state boundary, or merely name it in prose? **Recommendation: cite by exact assertion**, the T173 pattern, so a rename of T58's boundary case is visible here. |

**No blockers.** Both Phase 0 unknowns are resolved by measurement in §3 and §4.

**Phase 1 complete.**
