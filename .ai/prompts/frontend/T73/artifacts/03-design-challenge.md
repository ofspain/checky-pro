<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T73 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path enrolls without enrollment hint |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: proving a negative about a path that has no special UI

L5 says the privileged bootstrap path is the ordinary USER-level MFA wizard. T73's job is not to build a path but to prove, in one suite, that no role or requirement leaks into it. The risk is not that the wizard fails — T66–T72 already test the wizard — but that a future change gates it on a role, adds an enrollment hint, or creates a separate privileged-bootstrap route.

## 2 · The path under test

`/app/home` → `/app/account/mfa` → begin (201) → confirm (200) → ten codes → acknowledge.

- No navigation link to the wizard exists (OQ-T73-1), so the test navigates by router, not by clicking a control.
- The session is an opaque token. No fixture can "say MERCHANT" because no SPA module decodes the access token and `AccountResponse` has no roles field.
- The wizard itself is unchanged. AC1 reuses its behaviour; the rest of the suite proves the path is not special-cased.

## 3 · Test architecture

### Create

| Path | What |
|---|---|
| `frontend/src/features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx` | The named suite (AC1–AC5) |

### Modify

| Path | Change |
|---|---|
| `frontend/src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx` | If AC6 shows T70's wording about T73 is no longer true, update that one sentence and its pin |

### Do not modify

- All production files under `frontend/src`
- T28's suite (cite it; do not widen its table)
- `spec/**`, `contracts/**`

## 4 · Acceptance criteria design

### 4.1 AC1 — the path completes under an ordinary session

**Approach:**
1. Retain an opaque token.
2. Create a memory router with initial entry `/app/home`.
3. Navigate to `/app/account/mfa`.
4. Stub `fetch` so that `POST /accounts/me/mfa/totp` returns 201 `{ provisioningUri: ... }`.
5. Enter the TOTP code and submit; `POST /accounts/me/mfa/totp/confirm` returns 200 `{ recoveryCodes: [...] }`.
6. Tick the acknowledgement checkbox.
7. Assert exactly two backend requests were sent: begin and confirm.
8. Assert no request carried a role, factor, or account-state parameter.

**Driver probe:** before any negative assertion, assert the MFA screen rendered (e.g. the code field or QR is present) and the home screen rendered first.

### 4.2 AC2 — no role or factor can reach the path

**Approach:**
1. Build the import graph of `MfaEnrollmentScreen.tsx`, `RequireSession.tsx`, `AuthenticatedLayout.tsx` and `HomeScreen.tsx`, recursively following relative imports that stay inside `frontend/src/`.
2. Probe that the graph contains the four roots and at least one shared module (e.g. `app/ui`).
3. Strip comments from every file in the graph.
4. Search for forbidden patterns:
   - `roles`, `authorities`, `amr`, `acr`
   - access-token decoding (`jwt_decode`, `atob`, `JSON.parse` on token, splitting token by `.`)
5. Cite T28 AC7 for the production-wide role-comparison scan; AC2 adds reads, factor claims and decode checks scoped to this path.

**Why recursive:** R27's admin area will legitimately read roles. A whole-tree ban would be refuted by the spec. The path's import graph is the smallest defensible scope.

### 4.3 AC3 — no enrollment hint on the path

**Approach:**
1. Render every view from `/app/home` through the acknowledged codes.
2. Collect all text rendered in the live document for each view.
3. Read every `mfa.*` value from `i18n/catalogue.ts`.
4. Probe each scan with a sentinel: a synthetic string containing one forbidden word must be flagged.
5. Assert the real text and catalogue values contain none of:
   - requirement words: `required`, `must`, `mandatory`, `need to`
   - role words: `merchant`, `admin`, `privileged`, `role`
6. Strip comments from `MfaEnrollmentScreen.tsx` before scanning, because its header names L5, MERCHANT and ADMIN in prose.

**Citations:** T28 AC5/AC8 for the refusal path and production-wide enrollment vocabulary.

### 4.4 AC4 — no privileged-bootstrap UI

**Approach:**
1. Read `app/routes.tsx`.
2. Assert the public route set is exactly the nine paths declared in `PUBLIC_ROUTE_PATHS`.
3. Assert the authenticated route set is exactly the eleven paths under `RequireSession`.
4. Assert no route path contains `bootstrap`, `enroll`, `setup`, `privileged`, `first-login` or `merchant`.
5. Assert `MFA_PATH` is the only route whose path contains `mfa`.
6. Cite T28 AC6 for enrollment-named files.

### 4.5 AC5 — the bookkeeping stays true

**Approach:**
1. Read `MfaEnrollmentScreen.tsx` and assert it names exactly three MFA paths:
   - `/accounts/me/mfa/totp`
   - `/accounts/me/mfa/totp/confirm`
   - `/accounts/me/mfa/recovery-codes`
2. Read T70's `LATER_TASKS` table and assert it is empty.
3. Assert T70 still cites T73's verification name (`privilegedBootstrapPathEnrollsWithoutEnrollmentHint`) and T74's.
4. If T70's prose says T73 "owns no word or endpoint" on the MFA screen, verify that is still literally true: T73 adds no import, no path constant and no catalogue key to the screen.

## 5 · Helpers and fixtures

Reuse the existing shape from T66–T72:
- `installBrowserRequest()` shim for `Request`.
- `installTransport(beginAnswer, confirmAnswer)` that dispatches on path.
- `arrive(path)` helper using `createMemoryRouter` and `createI18n`.
- `type(input, value)` helper.

Fixtures:
- `TOKEN = 'a-token-this-tab-holds'`
- `PROVISIONING_URI = 'otpauth://totp/x?secret=JBSWY3DPEHPK3PXP'`
- `RECOVERY_CODES` = ten disjoint 43-character strings
- `CODE = '123456'`

## 6 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| AC1 tests the wizard, not the path | Explicitly navigate from `/app/home`; assert the home screen rendered first |
| A role gate is added in an imported file | Recursive import-graph scan, not just the four files |
| The scan flags `MfaEnrollmentScreen.tsx` header prose | Strip comments before scanning |
| A catalogue key legitimately contains "required" | Sentinel probe proves the regex works; real scan then fails, forcing a design decision |
| T70's wording about T73 rots | AC5 source-pins the sentence and the empty table |
| A separate bootstrap route is added | AC4 route-set pin catches it |

## 7 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T73-1 | How to navigate to the wizard | The spec specifies no link; the test navigates by router |
| OQ-T73-2 | `assignRole`'s 409 | Out of scope; R27 tasks own promotion |

## 8 · Deviation from the brief

None. The brief's scope and constraints are accepted as stated. The design challenge sharpens the scanning strategy and the probe structure so the suite cannot pass vacuously.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
