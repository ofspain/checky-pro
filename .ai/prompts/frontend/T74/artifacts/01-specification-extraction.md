<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T74 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA |
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |

## 0 · Phase 0's central question, answered from the spec

R24 makes the copy **conditional on a cause**: *"IF the server rejects the request because MFA is not
confirmed"*. The server sends one 403 for two causes (Phase 0 §1), and the spec offers no read that
separates them. Three readings:

| Reading | Copy | Verdict |
|---|---|---|
| **A. A requirement statement, true for both causes** | *"API keys are available to merchant accounts with two-factor authentication turned on."* plus a link to the setup screen | **Chosen.** It directs the visitor to enrollment, as R24 asks. It does not claim the reason, so a non-merchant is told something true. "Fixed" holds: one string, whatever the server's title says |
| B. A cause statement: *"Turn on two-factor authentication first"* | — | **Rejected.** False for a merchant-less account that already has two-factor. That visitor would follow the link to a wizard that says they are set up, and come back to the same refusal |
| C. Ask the backend to split the problem type | — | **Out of scope** (frontend task, `contracts/**` not ours). Recorded as `OQ-T74-1`, so the owner can make B correct later |

Reading A is also the only one compatible with L5. A USER enrolls first and is promoted afterwards, so
"you need two-factor, and you need to be a merchant" is the order the platform enforces.

**R10 does not forbid this copy.** R10's *"SHALL NOT tell the user that enrollment is required"* governs the
**sign-in failure**, where the hint would leak which accounts are privileged. On the API-key screen the
visitor is already signed in, and R24 *requires* the direction. T28's vocabulary scan will need a
`PERMITTED_COPY` row per new key, with that reason.

## 1 · Business rules

| ID | Rule, as it applies to T74 |
|---|---|
| **R24** | Submit `POST /api-keys`. On the MFA rejection, show **fixed copy directing to enrollment**. On success, show the key once with copy and acknowledgement. **The success half is T75's** (`tasks.md:144`) |
| **R25, R26** (context) | List and revoke are T77 and later. T74 renders neither |
| **R27** (context) | Role-scoped operations. The SPA cannot read roles (T73), so T74 cannot hide the form from a non-merchant. The server is the gate |
| **R10** (context) | Sign-in only; see §0 |

## 2 · Locked decisions and rules

| ID | Constraint |
|---|---|
| **L6** | Generated client only (`createAuthApi`), census row |
| **L14** | `api-keys` is already in the route set; T74 attaches an element and adds no path |
| **L3/L16** | Nothing written to storage. This matters most on T75's 201, but it holds here too |
| **Rule 3** | Every string in the catalogue |
| Primitives only | Screens render through `app/ui`. A name needs a **`TextField`**, which does not exist |
| `agents.md:82` | Never log an API key. T74 must not read `plaintextKey` at all (§3) |

## 3 · The 201, before T75

Precedent: T67's D11 confirmed enrollment **without reading `recoveryCodes`**, and T68 displayed them. T74
follows it. On 201, `plaintextKey` is **not read, not destructured, not rendered, not stored**. Success is
`response.ok`. The screen leaves the form, and T75 owns what it shows.

**The cost, stated plainly:** between T74 and T75, a real merchant who creates a key loses it. Nothing is
deployed (the demo stack has been destroyed), and T75 is the next task on this branch. **T74 and T75 must
not be separated by a deploy** (`OQ-T74-2`).

## 4 · Files involved

| File | Role |
|---|---|
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | **new**: the create form and the rejection |
| `frontend/src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx` | **new**: the named test |
| `frontend/src/app/ui/TextField.tsx` (+ `index.ts`) | **new primitive**, if Phase 3/4 confirm none fits |
| `frontend/src/app/routes.tsx` | attach the element to `'api-keys'` |
| `frontend/src/i18n/catalogue.ts` | an `apiKeys` section |
| `frontend/src/api/client.ts` | only if `POST /api-keys` needs a final-401 declaration (it should not: a 401 here is an expired bearer) |
| Cross-cutting suites | T28 `PERMITTED_COPY`; screen-count pins; primitives census; generated-client census; L2 form budget; T70's sentence about T74 |

## 5 · Acceptance criteria

| AC | Criterion | Req |
|---|---|---|
| **AC1** | `/app/api-keys` renders a create form (a name field and a submit) under the session gate, through primitives, with a heading | R24, L14 |
| **AC2** | Submitting a non-blank name sends **exactly one** `POST /api-keys` with `{ name }`. A blank name is refused locally, with nothing sent | R24, contract |
| **AC3** | A **403 `api-key-not-authorized`** shows the **fixed** copy inside the live region, with a link to `MFA_PATH`. The server's title and detail are never rendered, and the copy is the same whatever they say | R24 |
| **AC4** | **The copy claims no cause.** It states what API keys require. It never says the visitor lacks two-factor or lacks a role | R24, §0 |
| **AC5** | Every **other** failure (400, 409 `invalid-state`, 500, network) shows a generic line that is **not** the enrollment copy and does not say "try again" where retrying cannot succeed (`FU-T71-1`'s lesson) | — |
| **AC6** | On **201**, `plaintextKey` reaches no render, no storage and no log, while the screen does leave the form. The negative is paired with a positive | R24 (T75's), `agents.md:82` |
| **AC7** | Catalogue only. T28's table, the screen-count pins, the census rows and T70's sentence are updated in both directions | Rule 3 |

## 6 · Tests required

- **`apiKeyCreationRejectedWithoutMfaShowsFixedCopy`**: AC1-AC7, new.
- Implied boundaries: the fixed copy is identical across two 403s with different titles; a 403 with an
  unknown `type` (measured in Phase 4: does one exist?); a name at the contract's `maxLength` (100), and one
  past it; whitespace-only.
- Canary on the driver; per-case audit.

## 7 · Open questions

| | |
|---|---|
| `OQ-T74-1` (non-blocking; **owner**) | The server's 403 does not say which precondition failed. Reading A is true for both. If the owner wants copy that names the cause, the backend must split `api-key-not-authorized`, and that is a contract change |
| `OQ-T74-2` (non-blocking) | T74 does not display the 201's key, which is T75's job. **T74 and T75 must ship together** |
| `OQ-T74-3` (spec drift) | R24 and `design.md:131` still call the rejection type "PROPOSED/blocked on Q12". Q12(c) closed it by reasoning about the login provider. The real type is `api-key-not-authorized`, and it is shared with the role check |
| Carried | Spec defects (R11-R13; `design.md:127-129`), `OQ-T73-1/2`, `FU-T43-2`, `FU-T71-1`, `OQ-T72-1/2` |
