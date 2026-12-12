<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T74 · Phase 2 — Task Implementation Brief

## Task

**T74: Create blocked without MFA.** *"Without confirmed MFA, creation shows fixed copy."* Verifies
`apiKeyCreationRejectedWithoutMfaShowsFixedCopy`. Cites R24.

## Purpose

Give a signed-in visitor a way to ask for an API key, and when the server refuses because the account
cannot hold one, tell them, in one fixed sentence, what an API key requires and where two-factor
authentication is set up. It is the first screen of the API-key feature (R24-R26), and T75 to T77 build
on it.

**The constraint that shapes everything (Phase 0 §1, Phase 1 §0):** the server's 403
`api-key-not-authorized` means *"not a MERCHANT, or no confirmed TOTP"*, and nothing tells the SPA which.
The copy therefore states the requirement, never the cause.

## Scope

**In:** a new `ApiKeysScreen` at `'api-keys'`; a name field and a submit; one `POST /api-keys`; the 403 copy
with a link to the MFA wizard; a generic line for every other failure; leaving the form on 201 without
reading the key; a `TextField` primitive if none fits; catalogue keys; cross-cutting suite updates.
**Out:** showing, copying or acknowledging the key (T75); not redisplaying it (T76); the list (T77); revoke
(R26); hiding the form from non-merchants (impossible, because no role reaches the SPA); any backend or
contract change (`OQ-T74-1`).

## Business Rules

- **R24**: `POST /api-keys`. The MFA rejection shows fixed copy directing to enrollment. (The success clause
  is T75's.)

## Locked Decisions

L6 (generated client), L14 (no new path), L3/L16 (no storage), Rule 3 (catalogue), primitives only,
`agents.md:82` (never log a key). L5 is the reason the copy's requirement order is true (enroll, then be
promoted).

## Dependencies

`auth.yaml:362-380` (`createApiKey`, 201 only), `:803-825` (`CreateApiKeyRequest`, `ApiKeyCreateResult`).
Server, from source: 403 `https://checky.pro/problems/api-key-not-authorized`, title *"Not authorized to
perform this action"*; 409 `invalid-state` when the account is not `ACTIVE`; 400 on a blank or over-long name.
**All of these are to be measured live in Phase 4**, and the fixtures copy the measurements.

## Inputs

A name typed by the visitor. A signed-in tab.

## Outputs

One `POST /api-keys {"name": …}`. One of: the requirement copy and link (403); a generic failure line
(anything else); the form gone (201).

## State Changes

Screen-local status only: `idle → submitting → (rejected | failed | created)`. Nothing persisted.

## Files to Create

- `frontend/src/features/api-keys/ApiKeysScreen.tsx`
- `frontend/src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx`
- `frontend/src/app/ui/TextField.tsx` (if Phase 3 does not find a reason against it)

## Files to Modify

- `frontend/src/app/routes.tsx`: `if (path === API_KEYS_PATH) return { path, element: <ApiKeysScreen /> };`,
  promoting `'api-keys'` to a constant (the house rule: a path with a second reader is a constant). The
  screen links to `MFA_PATH`.
- `frontend/src/app/ui/index.ts`: export `TextField`.
- `frontend/src/i18n/catalogue.ts`: an `apiKeys` section (heading, name label, submit, submitting, the
  requirement copy, the link label, the generic failure).
- Cross-cutting suites, measured in Phase 5: T28 `PERMITTED_COPY` (one row per key naming two-factor,
  with R24 as the reason); the screen-count pins (`routes.tsx:222-223` and their suites); the primitives
  census; the generated-client census (`POST /api-keys`, `non-reader` on 201, because the key is not read);
  the L2 form budget (a `<Form>` with no credential field); T70's sentence about T74, if *"reads whether MFA is
  confirmed"* is now provably false.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`, the MFA screen, T73's suite.

## Acceptance Criteria

| AC | Criterion |
|---|---|
| **AC1** | `/app/api-keys` renders a heading, a labelled name field and a submit, through primitives, under the session gate. `'api-keys'` keeps its spelling and position in the route set |
| **AC2** | A non-blank name sends **exactly one** `POST /api-keys` with body `{ name }`, carrying the bearer. A blank or whitespace-only name sends nothing and says why. A second submit while one is in flight sends nothing |
| **AC3** | A **403** shows the **fixed requirement copy inside the live region**, with a link whose destination is `/app/account/mfa`. Two 403s with different `title`/`detail` render **byte-identical** copy, and neither server string appears |
| **AC4** | **No cause is claimed.** The rendered rejection contains no sentence asserting the visitor lacks two-factor or lacks a role (a cause-word scan, sentinel-probed), and the copy is a statement about API keys |
| **AC5** | **400, 409, 500 and a network failure** each show the generic line, **never** the requirement copy or link. No arm says "try again" for 409 (an inactive account cannot succeed by retrying) |
| **AC6** | **201**: the form is gone and nothing from the body appears in the DOM, storage, the URL or the console. A distinctive `plaintextKey` fixture is searched for. The screen source never reads `plaintextKey` (comment-stripped). T75 is cited |
| **AC7** | Every string comes from `en.apiKeys`; T28's table, the pins and the censuses agree in both directions; T75-T77 are cited by verification name and present in `tasks.md` |

## Required Tests

`apiKeyCreationRejectedWithoutMfaShowsFixedCopy` (AC1-AC7). Cross-cutting suites updated, not weakened.
Mutation harness (38th copy) with a driver canary and a per-case audit.

## Constraints

- **Security:** never read `plaintextKey` (AC6); no storage; no logging.
- **Truthfulness:** the 403 copy must be true for a USER with two-factor and for a MERCHANT without it.
  Phase 4 measures both live.
- **Vacuity:** every negative is paired with what rendered (the copy *and* the absence of server text; the
  form gone *and* no key).
- **Fixtures:** only measured shapes. The 403's `type` and title come from the running stack, not from this
  brief's source reading.
- **Null handling:** a 403 with no body, or an unparseable one, still shows the requirement copy (branch
  on **status**, because `api-key-not-authorized` is the only 403 `createApiKey` can produce. Phase 4 must
  confirm that, for example against `@PreAuthorize`).

## Open Questions

No blockers. `OQ-T74-1` (owner: split the 403 so the copy can name the cause), `OQ-T74-2` (T74 and T75 ship
together), `OQ-T74-3` (R24 and `design.md:131` drift on the type). Docker is down, so Phase 4 must bring the
stack up.
