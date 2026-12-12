<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T77 · Phase 1 — Specification Extraction

## 1 · Business rules

| ID | Rule | Source |
|---|---|---|
| **R25** | The SPA SHALL show `name`, `prefix`, `scopes`, `createdAt`, `lastUsedAt`, `expiresAt` and `revokedAt` from `ApiKeyMetadata`, and **SHALL never display secret material** | `requirements.md:84-86` |
| contract | `prefix` is non-secret; the list carries no key material | `auth.yaml:380-381`, `:833-838` |
| L7 | Not money; not applicable | — |
| L11 | Accessible structure, catalogue-only words, a live region for the async load | `design.md:47-48` |

**U5 resolved:** R25 names seven fields. `keyUuid` is not among them, so it is **not displayed**. It is held for
revocation (T78-T79), never shown. **"Only contract fields"** (the verification name) means that a field the
server sends beyond the contract, such as a future `secretHash`, is **never rendered**: the screen renders an
allow-list, not the object.

## 2 · Locked decisions

L6 (the generated client), L11, L3/L16 (nothing stored), L13 (no new date library: `Intl` is built in).

## 3 · Files

| File | Status |
|---|---|
| `ApiKeysScreen.tsx` | extend: `GET /api-keys` on mount, render the list |
| `apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` | **new** |
| `app/ui/*` | probably a primitive for a record list and one for a timestamp (U1, U2) |
| `catalogue.ts` | field labels, null words, load and empty lines |
| client census | a `GET` reader row |

## 4 · Acceptance criteria

| AC | Criterion | Req |
|---|---|---|
| AC1 | Each key renders its seven fields, **each labelled**, `name` and `prefix` byte-for-byte | R25 |
| AC2 | Timestamps render as a machine value equal to the server's and a human-readable one; each `null` reads as its own catalogue word | R25, L11 |
| AC3 | `scopes` renders every scope, in order | R25 |
| AC4 | **Only the seven**: `keyUuid` and any extra field (fixture: `plaintextKey`, `secretHash`) are in no text or attribute | R25 |
| AC5 | Loading is announced; an empty list says so; a failed load says so without server text; a 401 follows the existing session boundary | L11, R30 |
| AC6 | Revoked keys stay in the list and are distinguishable (by their `revokedAt`) | R25, measured |
| AC7 | Catalogue, census rows, T78 cited | — |

## 5 · Tests required

`apiKeyListShowsOnlyContractFieldsAndNeverSecrets`, and the harness with a canary and a per-case audit.

## 6 · Open questions

| # | |
|---|---|
| OQ-T77-1 | **Time zone.** The visitor's own (what `Intl` gives) vs UTC. Proposal: the visitor's own, with the exact value in `<time datetime>` |
| OQ-T77-2 | Refresh after a create: proposal, re-fetch when the key view is dismissed, so the list never shows the new key's metadata beside its plaintext |
| `design.md:131` | Still lists `prefix` as blocked; R25 resolved it, and it is measured present. Spec defect, recorded (`OQ-T75-3` family) |
