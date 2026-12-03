<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T58 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T58 — Identical across account states |
| **Verifies** | `identityErrorsIndistinguishableAcrossAccountStates` (**already exists — see §3**) |
| **Consumes** | `artifacts/00-repository-understanding.md` |

---

## 1 · Business Rules

- **R30** — when an identity-related screen shows an error, the **copy, redirect target and visual
  treatment** are identical across unknown-or-missing, locked, suspended and deleted accounts, and across
  bad, expired and already-used tokens. Explicitly: *"covers SPA-observable copy, redirects, and styling
  only. Server response timing is out of SPA scope."*
- **R10** (T29's other citation, not T58's) — every SAS failure shows one uniform message.

## 2 · Locked Decisions

- **L4 `[ALL]`** — enumeration-safe UI for every unauthenticated or low-trust caller, **without carve-out
  there**. Copy, redirects, styling **and timing** identical across the five account states and the three
  token states, **on every public or self-service surface**. **No lockout timers.**
- **L4's scoped carve-out (Q14, `auth-decisions.md` D-033)** — the ADMIN-only `adminGetAccount` status view
  is a deliberate disclosure to a trusted operator role. **Resolved for the SPA: it has no such surface.**
  `src/features/` contains exactly one directory, `account`; the only `/admin` references in `src` are
  `pwa/navigationDenylist.ts` and four tests. The carve-out cannot apply here, and an AC should pin that so
  it stays true.

### The R30 / L4 timing reading — resolved, not deferred

They conflict on their face: R30 puts timing out of SPA scope, L4 includes it. The reconciliation is scope,
not precedence — **L4 is `[ALL]`, a platform-wide decision; R30 is the SPA's slice of it.** The SPA cannot
control *server* timing, which is what R30 excuses. It can perfectly well introduce timing of its **own** —
a `setTimeout` on one branch, a lockout timer — and L4's *"No lockout timers"* is aimed exactly there.

**T29 already owns the SPA half of that claim**: AC5 asserts the sentence renders *with the clock at zero*
and AC6 that no production module holds an unexplained timer, tree-wide, with an upper-and-lower-bound
allowlist. T58 must **cite**, not re-own. Logged as **OQ-T58-1** only because a freeze should ratify the
reading rather than inherit it from this artifact.

## 3 · The named test already exists, and T58 is the second task on it

`src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx` — 46 cases, built for **T29**
(`b0078d0c`). T29 is surface-scoped (*"Every SAS failure"*); T58 is state-scoped and cites **L4**, which
T29 did not. **T58's whole contribution is the part L4 adds: *"every public or self-service surface."***

T29's behavioural half is the **OAuth callback arrival** only. Its scanning half — AC6 timers, AC7 no
production module names a state, AC8 no user-facing string names one, AC9 no state- or role-shaped gate —
is **already tree-wide** and therefore already covers T58's surfaces for those claims.

> **This is T57's `SCAN_ROOTS` shape in a new place.** An existing instrument is narrower than the claim it
> is named for — but here the narrowness is in the *behavioural* half, and the scans are already wide. T58
> must not re-prove what AC6–AC9 already prove tree-wide; it must close the behavioural gap and cite the
> rest, the T173 pattern used by T56 AC9.

## 4 · The five states are unobservable by **contract** on T58's surfaces

Measured from `contracts/api/auth.yaml`, not assumed:

| Endpoint | Declared responses |
|---|---|
| `POST /accounts` | `202`, `400` |
| `POST /accounts/password-reset-request` | `200` |
| `POST /accounts/resend-verification` | `200` |
| `POST /accounts/verify-email` | `204` |
| `POST /accounts/password-reset` | `204`, `400` |

**No endpoint declares a state-distinguishing answer** — no 403-locked, no 423, no state field, and the
`400`s carry a `ProblemDetail.type` **enum** of exactly two values (`validation-error`,
`current-password-mismatch`), neither state-specific. Enumeration safety on these surfaces is a property of
**the contract**, not merely of an implementation.

That makes T58's claim precise, and it is the weaker-sounding but more useful of the two readings Phase 0
left open:

> **The server cannot tell the SPA which state an account is in — and the SPA would not leak it even if a
> response carried one.**

The first half is pinnable against the contract. The second half is testable by injecting the five states
into each surface's response and asserting the rendered outcome is identical. Neither duplicates T29.

## 5 · Surfaces, and the T58 / T59 boundary

| Route | Error cause | Owner |
|---|---|---|
| `callback` | SAS OAuth error | **T29** (cite) |
| `register` | account state | **T58** |
| `reset/request` | account state | **T58** |
| `resend-verification` | account state | **T58** |
| `verify` | **token** state | **T59** |
| `reset` | **token** state | **T59** |
| `account` (change password) | authenticated, not low-trust | out of L4's scope |

The split falls out of the two task statements exactly: T58 is account states, T59 is token states. Each of
T58's three surfaces has a uniformity suite today, but keyed on **existence** (existing vs new email), not
on the five states — mentions of `locked`/`suspended`/`deleted` run 0 to 4 per file, which is prose.

## 6 · Files involved

**Existing, to read:** the T29 suite (to cite, and to avoid duplicating), `RegisterScreen`,
`PasswordResetRequestScreen`, `ResendVerificationScreen`, `app/routes.tsx`, `i18n/catalogue.ts`,
`contracts/api/auth.yaml`, and the three existing uniformity suites whose scope T58 extends.

**Expected new:** one suite. **Expected production changes: none** — the surfaces are already uniform
because the contract gives them nothing to branch on. **If a screen changes, that is a finding, not a task
step.**

## 7 · Dependencies

`@themistra/api-client` (generated paths and the `ProblemDetail` enum), `createMemoryRouter` + `appRoutes`,
`I18nextProvider` + `en`, `vi.stubGlobal('fetch', …)` with the browser-`Request` shim both T56 and T29 use.

## 8 · Acceptance Criteria (proposed, for Phase 2 to shape and Phase 4 to freeze)

| AC | Claim | Maps to |
|---|---|---|
| AC1 | the three surfaces render an **identical** outcome for all five states — copy, redirect target, DOM shape | R30, L4 |
| AC2 | the five fixtures are **genuinely five** (T29's AC2 guard, which answered Kimi F2) | — |
| AC3 | the contract declares **no state-distinguishing response** on these endpoints, derived from the generated client | L4 |
| AC4 | no class and no inline style keyed on the response | R30 |
| AC5 | the outcome is reached **with the clock at zero** on these surfaces; no lockout timer | L4 |
| AC6 | the ADMIN carve-out has **no SPA surface**, and the pin fails if one appears | L4/D-033 |
| AC7 | **cite** T29's suite for the callback and for AC6–AC9's tree-wide scans, by exact assertion | T173 pattern |
| AC8 | **cite** T59's boundary once it exists, so token states are not silently claimed here | R30 |

## 9 · Tests required

`identityErrorsIndistinguishableAcrossAccountStates` is **taken**. T58 therefore needs a **distinct file
name** for a suite the spec does not name — Phase 2 must choose one and justify it, because a second file
cannot carry the verification name and two files answering to one name would make `package.md` §8 ambiguous.
Logged as **OQ-T58-2**.

Controls required by local convention: a positive control per needle, a distinctness guard on the fixtures,
an empty-input refusal on every scan, and a canary that makes every behavioural case fail.

## 10 · Open Questions

| ID | Question |
|---|---|
| **OQ-T58-1** | Ratify the R30/L4 timing reading in §2 — L4 platform-wide, R30 the SPA's slice, T29 owning the SPA half. |
| **OQ-T58-2** | What is T58's suite called, given T29 holds the spec's verification name? Does `package.md` §8 need T58 mapped to a second name, and if so is that a spec edit the owner must make? |
| **OQ-T58-3** | T58 and T59 share R30 and the instrument shape. Does T58 build a shared harness for both, or does each own its own? |
| **OQ-T58-4** | Is injecting a state-distinguishing response the contract forbids a legitimate fixture, or a test of a situation that cannot arise? (My reading: legitimate — defence in depth is what L4's *"without carve-out"* asks for, and AC3 pins the contract separately. Needs ratification.) |

**No blockers.** Phase 2 can proceed; OQ-T58-2 is the only one that may need the owner, and only if §8 must change.

**Phase 1 complete.** Nothing designed, no files changed.
