<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T75 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T75 — Plaintext shown once (R24) |
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |

## 1 · Business rules

| ID | Rule (one sentence) | Source |
|---|---|---|
| **R24 (T75's clause)** | On a successful create, the SPA shows the `ck_live_` key **exactly once**, **with a copy action and an acknowledgement** | `requirements.md:81-82` |
| R24 (contract) | `plaintextKey` *"is returned exactly once and never retrievable again"* | `auth.yaml:375-376`, `:818-820` |
| R29 / agents.md | An API key reaches **no storage** of any kind, including while a session expires mid-task | `requirements.md:101-103` |
| agents.md:82 | An API key is never **logged** or sent to analytics | `agents.md:82`; checklist `package.md:307` |
| R30 | Identity error copy is uniform; an outcome the SPA cannot vouch for is not described | `requirements.md:104` |

**U2 resolved:** `tasks.md:144` abbreviates. The task cites R24, and R24's success sentence names **both** a copy action
and an acknowledgement, so both are T75's. The named test (`apiKeyIsShownExactlyOnceWithAcknowledgement`) names only
the second because the second is the gate.

**U1 resolved, with a line:** T76 owns *"after the user dismisses the key, it cannot be displayed again"*
(`tasks.md:145`). So T75 must **provide** a dismiss (R24's acknowledgement has to lead somewhere), and T76 proves
nothing re-displays the key after it: no back navigation, no re-mount, no state retained. **"Exactly once"
inside one view** (one rendering of the key, not two, and not re-shown on a re-render or a second 201) is T75's.

## 2 · Locked decisions that constrain T75

| ID | Constraint here |
|---|---|
| **L3** | Tokens in memory only. The API key is a bearer credential (`Authorization: ApiKey <key>`, `auth.yaml:614`), so it gets at least the same treatment |
| **L6** | The 201 is read through the generated client; no hand-rolled `fetch` |
| **L11** | WCAG AA, keyboard operation, managed focus, **live regions for async results** (the copy outcome), catalogue-only strings |
| **L16** | The sessionStorage carve-out does not include API keys; nothing else is stored client-side |
| L13 | Stack: React, React Router; no new dependency for clipboard |

## 3 · Files involved

| File | Status |
|---|---|
| `features/api-keys/ApiKeysScreen.tsx` | **extend**: read the 201, render the key once, copy, acknowledge, dismiss |
| `features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx` | **new**, the named suite |
| `i18n/catalogue.ts` `apiKeys` | **extend**: warning, accessible name, copy action, copy outcomes, acknowledgement label, dismiss |
| `app/ui/*` | possibly a primitive for one monospace token (Phase 0 U5); Phase 2 |
| `features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx` | **amend**: its AC6 pins T75's absence (*"never names plaintextKey"*, `parseAs: 'stream'` shape, key absent from page text). T74 recorded these as T75's to lift |
| `api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts:264` | **amend**: the row becomes a reader |
| Cross-cutting censuses (primitives, catalogue keys, L2/T28 vocab tables) | amend from their own failures |

## 4 · Dependencies

`POST /api-keys` → 201 `ApiKeyCreateResult {keyUuid, plaintextKey, name, createdAt}` (all required). The
generated `createAuthApi`, `tabSessionBoundary`. `navigator.clipboard.writeText` (absent in jsdom, measured T70).
Existing primitives `ActionButton`, `Checkbox`, `Text`, `StatusRegion`, `TextLink`.

## 5 · Acceptance criteria

| AC | Criterion | Req |
|---|---|---|
| AC1 | A 201 renders the `plaintextKey` exactly as sent, **in one place, once**, preceded by a warning that it is shown only this time, and the key is described by that warning | R24 |
| AC2 | A copy action writes exactly the key (from state, not the DOM) and announces copied / not copied; an absent or refusing clipboard is a not-copied outcome, never a crash or a silence | R24, L11 |
| AC3 | An acknowledgement, never pre-ticked, gates the dismiss; the dismiss is rendered only while acknowledged; copying is not required to acknowledge | R24 |
| AC4 | The key reaches no storage, no console, no URL, and no attribute other than where it is displayed | R29, agents.md:82, L16 |
| AC5 | A 201 whose body is unreadable or lacks a string `plaintextKey` does not claim to show a key, and does not say creation failed | R24, R30 |
| AC6 | Neither the 403 nor any failure arm of T74 changes | R24 (T74) |

## 6 · Tests required

- **Named:** `apiKeyIsShownExactlyOnceWithAcknowledgement` (`package.md:132`).
- **Implied:** the key appears exactly once in the text (count, not presence); a re-render does not duplicate it;
  the copy payload equals the key byte-for-byte; clipboard absent / rejecting / resolving; acknowledgement
  undo removes the dismiss; storage, console, URL scans with a driver probe that the key **is** on screen;
  malformed 201s; T74's suite still green with its AC6 lifted only as far as T75 needs.

## 7 · Open questions

| # | Question | Blocking? |
|---|---|---|
| OQ-T75-1 | **What the dismiss leads to.** The list is T77's and not built. Options: back to the empty form (a second key), or a link to an existing route. Phase 2 | No, a design choice |
| OQ-T75-2 | **What a 201 without a readable key says** (AC5). The key exists server-side and cannot be fetched again; the honest remedy is to revoke it, which is T78-T79 and not built | No: copy must not promise a remedy that does not exist |
| OQ-T75-3 | **Spec defect, tenth review:** `package.md:398-402` (Q12(c)) says the MFA problem type *"does not exist"*. Measured 2026-12-12 it does: `api-key-not-authorized` (T74 §0). Not T75's; recorded for the owner | No |
