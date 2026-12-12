<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). FROZEN. -->

# frontend · T74 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA (R24) |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/03-design-challenge.md` (Kimi 2.7) |
| **Produces** | `artifacts/04-frozen-task-brief.md` |
| **Status** | **FROZEN** — this is the only specification Phases 5–13 use |

## 0 · Measured against the running stack, 2026-12-12

Docker was brought up for this phase. `auth`, `postgres`, `kafka`, `mailpit`, `notification` and the edge
ran. `anvil` did not, because its `/anvil/state.json` is **truncated** (*"EOF while parsing a string at …
column 8963364"*). Crypto and payment therefore did not start. T74 needs neither, and the chain state was
**not touched** (`OQ-T74-5`). Accounts were minted with `bin/dev-account`; two-factor was turned off with
`DELETE /accounts/me/mfa/totp` (204) where a case needed it.

| Case | Measured response |
|---|---|
| USER, two-factor on | **403** `…/problems/api-key-not-authorized` · "Not authorized to perform this action" · `instance: /api-keys` |
| USER, two-factor off | **403**, the **same four fields** |
| **MERCHANT, two-factor turned off after promotion** | **403**, the **same four fields** |
| MERCHANT, two-factor on, `"  padded  "` | **201** `{keyUuid, plaintextKey, name, createdAt}`, `name` **returned untrimmed** |
| `plaintextKey` | **65 characters**, begins `ck_live_`, contains one `.` |
| name `""`, `"   "`, or field missing | **400** `…/validation-error` "Validation failed", `violations: [{field: name, message: "must not be blank"}]` |
| name of 100 `a` | **201** |
| name of 101 `a` | **400** `validation-error`, "size must be between 0 and 100" |
| **60 × 🔑 (60 code points, 120 UTF-16 units)** | **400**, size. **The limit counts UTF-16 units**, the same as `String.length` in JS |
| blank name from an account that would be refused | **400**, not 403: **the name is validated first** |
| suspended MERCHANT with two-factor | **409** `…/invalid-state` "Account does not permit this transition", **`detail` names the account UUID** |
| no token / a garbage token | **401**, **no body**, no `WWW-Authenticate` |
| unparseable JSON | **400** `…/malformed-request` |

**Two consequences:** the three refusals carry the same four fields with the same values, so the SPA cannot tell
them apart (Phase 1 reading A stands). **No server string may be rendered on any arm**, because the 409's
`detail` carries an account identifier.

**And one finding beyond T74 (`OQ-T74-4`, owner):** the MERCHANT whose two-factor was turned off then tried
to sign in through the real PKCE flow with no code. **SAS refused it** (`/login?error`). The USER in the
same state signed in. So **T71's disable flow lets a merchant lock itself out of sign-in**, with no warning,
and the backend checks D-031 at grant time but not at removal. R24's "MERCHANT without MFA" case is
reachable only by a session already signed in when two-factor was turned off.

## 1 · Kimi's Phase 3, verified

| Kimi | Verdict |
|---|---|
| §2 `'rejected'` = *"403, **or local blank-name refusal**. Renders the fixed requirement copy + MFA link"* | **Overruled (D2).** A blank name would tell the visitor they need two-factor. The local refusal is its own state with its own line |
| §7 `requirementMessage: 'API keys need two-factor authentication on this account.'` | **Overruled (D1).** It drops the merchant requirement, which makes it reading B, the cause claim Phase 1 rejected. Measured: a USER with two-factor gets this 403 and would be sent to set up what they have |
| §7 `genericFailureMessage: '… Try again later.'` | **Overruled (D3).** Its own AC5 forbids "try again" where retrying cannot succeed, and the 409 is exactly that |
| §3 *"Add `API_KEYS_PATH`; **add to `AUTHENTICATED_ROUTE_PATHS`**"* | **Corrected.** `'api-keys'` is already there (`routes.tsx:127`). The literal is promoted in place |
| §5 branch on status alone | **Accepted (D5)**, now measured: `createApiKey`'s only 403 is `api-key-not-authorized`, and no token is a 401 |
| §5 `parseAs: 'stream'`, never read the 201 | **Accepted (D6)** |
| §6 AC2 *"name sent as typed, not trimmed"* | **Accepted (D4)**, with the measured reason: the server keeps padding, and a local length check must count the same string the server counts |
| §4 `TextField` with `type="text"` inside | **Accepted (D10)**, per `ui/index.ts:35-38` rule 2 |
| §9 OQ-T74-3 *"measured live in Phase 4"* | Done, §0 |

## 2 · Decisions — FROZEN

### D1 · The 403 copy states what API keys require

```ts
apiKeys.requirementMessage: 'API keys are available to merchant accounts with two-factor authentication turned on.'
apiKeys.requirementAction:  'Set up two-factor authentication'   // a TextLink to `/${MFA_PATH}`
```

It is true for all three measured refusals. It never says *you lack* anything. It is rendered only for a 403.

### D2 · Six states, and the local refusal is not the 403

`'idle' | 'invalid' | 'submitting' | 'rejected' | 'failed' | 'created'`.
`'invalid'` is local: blank after trimming, or over 100 UTF-16 units. It sends nothing and shows
`apiKeys.nameRequired` or `apiKeys.nameTooLong`. `'rejected'` is the 403 only.

### D3 · One generic failure line, with no advice that can be false

`apiKeys.failureMessage: 'The API key could not be created.'` for 400, 409, 401 after the boundary gives
up, 5xx and transport failure. It does not say "try again" (409), and it does not echo the server.

### D4 · The name is sent as typed

Body `{ name }`, untrimmed. Blankness is judged on `name.trim()`, and length on `name.length` (UTF-16 units,
matching the server's measurement, including the 🔑 case).

### D5 · Branch on status

`403 → 'rejected'`, `201 → 'created'`, anything else → `'failed'`. No body is parsed on any arm.

### D6 · The 201 is not read

`parseAs: 'stream'`. `plaintextKey` is not read, destructured, rendered, stored or logged. On `'created'` the
form is gone and **nothing new is rendered**: what to show is T75's (`OQ-T74-2`: they ship together).

### D7 · One request per submit

A ref guard, set before the call and cleared on settle. A second submit while one is in flight sends nothing.

### D8 · No server string on any arm

Not the 403's title, not the 409's `detail` (it carries an account UUID), not a violation message.

### D9 · `API_KEYS_PATH`

`export const API_KEYS_PATH = 'api-keys';` declared beside `MFA_PATH`, used in place in
`AUTHENTICATED_ROUTE_PATHS` (spelling and position unchanged) and in the element attachment.

### D10 · `TextField`

A labelled text input: `type="text"` and the label `htmlFor`/`id` pair are set inside. `label`, `value`,
`onChange`, `aria-invalid` and `aria-describedby` are props. No `className`, `style` or `type`.

## 3 · Acceptance criteria — FROZEN

| AC | Criterion | Decision |
|---|---|---|
| **AC1** | `/app/api-keys` renders a heading, a labelled `TextField` and a submit, through primitives, under the session gate; `'api-keys'` keeps its spelling and position | D9, D10 |
| **AC2** | A valid name sends exactly one `POST /api-keys` with `{ name }` as typed and the bearer. Blank, whitespace-only and 101-unit names (and 60 🔑) send nothing and show their own line; 100 `a` is sent. A second submit in flight sends nothing | D2, D4, D7 |
| **AC3** | A 403 shows `requirementMessage` **inside the live region** and a link to `/app/account/mfa`. Two 403s with different titles render byte-identical text, and neither title appears | D1, D5, D8 |
| **AC4** | The rejection claims no cause: a cause-phrase scan (*you don't have*, *your account lacks*, *is not a merchant*, *not set up*, *turn on … first*), sentinel-probed, finds nothing in the rendered rejection or in `en.apiKeys` | D1 |
| **AC5** | 400, 409 (with the measured UUID-bearing `detail`), 500 and transport each show `failureMessage`, never the requirement copy or link, never "try again", never a server string | D3, D8 |
| **AC6** | On 201 (the measured shape, with a distinctive 65-character `ck_live_…` key) the form is gone, and the key is in no DOM text or attribute, storage, URL or console call. The screen source (comment-stripped) never names `plaintextKey`. T75 is cited | D6 |
| **AC7** | Every string is from `en.apiKeys`. T28's `PERMITTED_COPY`, the screen-count pins, the primitives census, the generated-client census (`non-reader`), the L2 form budget and T70's sentence about T74 agree in both directions. T75-T77 are cited and present in `tasks.md` | — |

## 4 · Files

| | |
|---|---|
| **Create** | `features/api-keys/ApiKeysScreen.tsx`, `features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx`, `app/ui/TextField.tsx` |
| **Modify** | `app/routes.tsx`, `app/ui/index.ts`, `i18n/catalogue.ts`, and the cross-cutting suites as measured in Phase 5 |
| **Do not modify** | `spec/**`, `contracts/**`, `services/**`, the MFA screen, T73's suite |

## 5 · Open questions

| | |
|---|---|
| `OQ-T74-1` (owner) | Split the 403 so the copy can name the cause. A contract change |
| `OQ-T74-2` | T74 and T75 ship together |
| `OQ-T74-3` | R24 and `design.md:131` call the type PROPOSED. Measured: it is `api-key-not-authorized`, shared with the role check |
| **`OQ-T74-4` (owner, measured)** | **A MERCHANT can turn off two-factor, and then cannot sign in.** The backend allows `DELETE /accounts/me/mfa/totp` for an MFA-gated role, and the SPA (T71) does not warn. Either the backend refuses removal for MERCHANT/ADMIN (symmetric with D-031), or T71 warns. Not T74's |
| `OQ-T74-5` (environment) | `infra/local` anvil's `state.json` is truncated, so crypto and payment do not start. Repairing it resets the local chain; left for the owner |
