<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). FROZEN. -->

# frontend · T73 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/03-design-challenge.md` (Kimi 2.7) |
| **Produces** | `artifacts/04-frozen-task-brief.md` |
| **Status** | **FROZEN** — this is the only specification Phases 5–13 use |

## 0 · What this phase measured

Every fact the design depends on is on the SPA side, so the stack (still down) is not needed. The server
shapes the fixtures use were measured live by T66/T67/T72 and are copied from their suites, not retyped.

| Measured | Result |
|---|---|
| Import graph of the four roots, **following every relative import** | **54 modules**. It reaches `app/routes.tsx`, which imports **every screen**, and through it `auth/idTokenNonce.ts`, which **does** `atob(` and `split('.')` (the ID-token `nonce` read) |
| The same graph, **scanning `app/routes.tsx` but not expanding it** | **40 modules**: the four roots, `app/ui/*`, `api/client`, `api/sessionBoundary`, `auth/accessToken`, `auth/tabSession`, `auth/idToken`, `encodeQr`, and the like. **No module reads `roles`, `authorities`, `amr` or `acr`, and none calls `atob` or splits on `.`** (comments stripped) |
| What the 40 modules import from `app/routes` | `APP_BASENAME`, `SIGN_IN_PATH`, `SIGNED_OUT_PATH`, `HOME_PATH`, `ACCOUNT_PATH`, `AUTHENTICATED_ROUTE_PATHS`. **Constants only; no component** |
| `AUTHENTICATED_ROUTE_PATHS` | 11 entries, `routes.tsx:122-134`, **including `'admin'`** (R27's area, §4c) |
| Requirement or role words in `catalogue.ts` | 9 lines match, **all comments**. No value matches (re-asserted over `en.mfa` in AC3) |
| T70's sentence about T73 | `recoveryCodesRequireAcknowledgement.test.tsx:1155-1158`; `LATER_TASKS` empty, **already pinned at `:1146`** |
| `tasks.md:139` | `73. **Privileged bootstrap path.** … Verifies \`privilegedBootstrapPathEnrollsWithoutEnrollmentHint\`` |

## 1 · Kimi's Phase 3, verified

| Kimi | Verdict |
|---|---|
| §4.2 step 1: follow relative imports **recursively** | **Overruled (D1).** Measured: the recursive graph is the whole app, because the wizard imports `ACCOUNT_PATH` from the route table and the route table imports every screen. It already contains a legitimate decode (`idTokenNonce.ts`), and once R27's admin screen lands it will contain a legitimate role read. The scan would be refuted by the spec, which is exactly what Phase 2's module-boundary constraint was meant to prevent. |
| §4.2 step 2: probe "at least one shared module (e.g. `app/ui`)" | **Accepted, sharpened**: the probe names the four roots plus `auth/accessToken.ts` and `app/routes.tsx` |
| §4.3 step 6: strip comments from `MfaEnrollmentScreen.tsx` before AC3's scan | **Moot.** AC3 scans rendered DOM text and `en.mfa` **values**, never source, so no comment can reach it. Comment-stripping belongs to AC2's source scan, where it applies |
| §4.4 steps 2-3: pin the nine public routes and the eleven authenticated ones | **Narrowed (D3).** The public set is already pinned by `publicRouteSetIsExactlyTheDeclaredSet`, so T73 cites it rather than repeating it. The authenticated set is pinned here, because it is L5's "no separate UI" claim |
| §4.4 step 4: no route contains `merchant`, `privileged`, … | **Accepted.** It correctly leaves out `admin`, which is a §4c route. D3 records why |
| §4.5 step 2: assert T70's `LATER_TASKS` is empty | **Overruled (`nothing-asserts-this-vs-here`).** T70 pins it at `:1146`. T73 pins only what is T73's: the sentence that judges T73 |
| §5 fixture `PROVISIONING_URI = 'otpauth://totp/x?secret=JBSWY3DPEHPK3PXP'` | **Overruled (D2, `fixtures-can-assert-unsent-shapes`).** The server never sends that shape. T66 measured an issuer-prefixed account-UUID label, a **32-character** Base32 secret, and an `issuer` parameter (`enrollmentBeginShowsProvisioningUriAndQr.test.tsx:76-82`) |
| §5 `RECOVERY_CODES` = ten 43-character strings, `CODE = '123456'` | Accepted (T72 measured 43) |
| §8 "no deviation from the brief" | The recursive scan contradicts Phase 2's module-boundary constraint, so there was one, unannounced. Kimi's "If AC6 shows …" is copied from **my own Phase 2** (`02-…:75`), which kept Phase 1's numbering after dropping an AC. The bookkeeping AC is **AC5** |

## 2 · Decisions — FROZEN

### D1 · AC2's graph scans `app/routes.tsx` but does not expand it

- **Roots:** `features/mfa/MfaEnrollmentScreen.tsx`, `auth/RequireSession.tsx`, `app/AuthenticatedLayout.tsx`,
  `app/HomeScreen.tsx`. Follow relative `import … from '…'` and `import '…'` specifiers that resolve inside
  `frontend/src`, ignoring test files.
- **`app/routes.tsx` is a node, not a branch.** Its own text is scanned, because a role gate wrapping
  `MfaEnrollmentScreen` would be written there. Its imports are not followed, because the path never
  *calls* another screen through it.
- **That cut is itself pinned**: every name any graph module imports from `app/routes` must be an all-caps
  constant (`/^[A-Z][A-Z0-9_]*$/`). If a future change imports a component or hook from the route table
  (say, a `RequireRole`), the cut is no longer honest and AC2 fails, pointing here.
- **Probe before any negative:** the graph contains all four roots, `auth/accessToken.ts` and
  `app/routes.tsx`, and every listed file exists.
- **Forbidden after comment stripping:** `\broles\b`, `\bauthorities\b`, `\bamr\b`, `\bacr\b`, `atob(`,
  `jwt` (case-insensitive), and `.split('.')` / `.split(".")`. A synthetic source containing each needle
  must be flagged first.
- **Scope of the claim, written in the suite header:** "nothing on *this path* reads a role or a factor".
  A production-wide role read is R27's to introduce, and T28 AC7 already guards role *comparisons* on the
  sign-in path.

### D2 · Fixtures copy measured shapes

`BeginEnrollResponse` uses T66's URI shape (issuer-prefixed UUID label, 32-character secret, `issuer` param).
`RecoveryCodesResponse` holds ten disjoint 43-character codes. The token is an opaque string. **No fixture
mentions a role**, because no channel carries one (Phase 2), and a fixture that "says MERCHANT" would be
decoration.

### D3 · AC4 pins the authenticated set; it cites the public one

- `AUTHENTICATED_ROUTE_PATHS` equals the eleven §4c paths, in order.
- No path, public or authenticated, matches `/bootstrap|enrol|setup|privileg|first-?login|merchant|onboard/i`.
  `admin` is **not** in the list: it is §4c's R27 area, a promotion target, not a bootstrap surface.
- `MFA_PATH` is the only path matching `/mfa|totp|two-factor|2fa/i`.
- The public set is cited (`publicRouteSetIsExactlyTheDeclaredSet`), and enrollment-named files are cited
  (T28 AC6).

### D4 · AC5 pins only T73's part of the bookkeeping

- `MfaEnrollmentScreen.tsx` (comments stripped) names exactly three `/accounts/me/mfa…` paths: `…/totp`,
  `…/totp/confirm`, `…/recovery-codes`.
- T70's suite still contains the sentence that judges T73 (`T73 EXERCISES THIS VERY SCREEN` … `owns no
  WORDS here`) and still pins `tasks.md`'s line 73.
- `LATER_TASKS` emptiness is T70's own pin (`:1146`) and is **cited, not repeated**.

### D5 · AC3 scans what is rendered, at every step

- After each step (home, wizard offering, provisioning shown, codes shown, acknowledged),
  `document.body.textContent` is collected. Every collection must first **contain** a string proving that
  step was reached (see D6), then contain no requirement word (`/\b(required|requires?|must|mandatory|need to|have to)\b/i`)
  and no role word (`/\b(merchant|admin(istrator)?|privileged?|roles?)\b/i`).
- The same two expressions run over every **value** of `en.mfa`. A missing or empty section fails, and the
  section must hold more than 40 values (measured in Phase 5, then pinned).
- Each expression flags a sentinel of its own kind first, and passes a neutral sentence.
- Attributes are included: `aria-label`, `title` and `placeholder` values are appended to the collection.

### D6 · AC1 drives the path through the router, and each step asserts it was reached

- Mount `createMemoryRouter(appRoutes, { initialEntries: [`${APP_BASENAME}/home`] })` with a retained token.
  Assert the home heading (`en.home.*`) rendered.
- `router.navigate(`${APP_BASENAME}/${MFA_PATH}`)`. No link exists (`OQ-T73-1`), so a click is impossible.
  The suite header records this.
- Begin → assert the provisioning URI is in the document. Confirm with `'123456'` → assert all ten codes are
  rendered. Tick the acknowledgement → assert the gate released.
- **Requests:** exactly two, `POST …/mfa/totp` then `POST …/mfa/totp/confirm`; the bearer is the opaque token;
  no URL or body contains `role`, `merchant`, `admin`, `amr` or `acr`.
- **Canary:** a harness row that makes the begin call fail must kill AC1's driver probes, proving a dead
  path cannot pass the negatives.

## 3 · Acceptance criteria — FROZEN

| AC | Criterion | Decision |
|---|---|---|
| **AC1** | From `/app/home`, an ordinary session reaches the wizard and completes begin → live code → ten codes → acknowledge, sending exactly the two contract requests, with nothing role- or factor-shaped in them | D2, D6 |
| **AC2** | No module on the path's import graph (routes scanned, not expanded) reads `roles`, `authorities`, `amr` or `acr`, or decodes a token; the cut is honest; the graph and the needles are probed | D1 |
| **AC3** | No rendered view on the path, and no `en.mfa` value, contains a requirement or role word; both expressions are probed | D5 |
| **AC4** | The authenticated route set is §4c's eleven; no route names a bootstrap; `MFA_PATH` is the only MFA route | D3 |
| **AC5** | The screen names exactly three MFA paths; T70's judgement of T73 still stands | D4 |

## 4 · Files

| | |
|---|---|
| **Create** | `frontend/src/features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx` |
| **Modify** | none |
| **Do not modify** | all production files; T28's and T70's suites; `spec/**`; `contracts/**` |

## 5 · Gates

Named suite; T28's suite unmodified and green; whole suite (baseline 2659/2659, 57 → 58 files); `tsc --noEmit`;
`oxlint src`; mutation harness (copied from T72, with the begin-fails canary); per-case audit.

## 6 · Open questions

None blocking. `OQ-T73-1` (no navigation to the wizard) and `OQ-T73-2` (`assignRole`'s undeclared 409) are carried.
