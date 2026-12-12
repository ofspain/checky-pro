<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T78 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| **R25** | *"…and SHALL never display secret material"* | `requirements.md:84-86` |
| R24 | Plaintext once (T75), never redisplayed (T76) | `requirements.md` |
| contract | `prefix` is the non-secret handle, never the credential | `auth.yaml:837-840` |
| L3 / L16 | Nothing secret persisted client-side | `design.md` |

**U1 resolved:** T77 owns what the list shows; T78 owns that nothing secret is shown **anywhere in the list**, and
adds its cases to the shared suite under a T78 heading. T77's AC4 is cited, not repeated.

## 2 · Acceptance criteria

| AC | Criterion | Req |
|---|---|---|
| AC1 | **The secret half never appears in the list**: after a create and a dismiss, the refreshed list holds the new key, and the plaintext's text after its `.` is in no text or attribute of the screen; the prefix (the half before it) is | R25, R24 |
| AC2 | **While the key is shown**, the list on screen (the stale one) contains neither the plaintext nor its secret half outside the key view itself | R25 |
| AC3 | **Any field name**: a `GET` whose entries carry extra fields under several names, including nested objects and arrays, each holding a sentinel, renders none of them | R25 |
| AC4 | **A credential in an allowed field** (U2): to be decided in Phase 3. Candidate: a `prefix` containing a `.` is shown only up to it | R25, contract |
| AC5 | **The other list states**: a `GET` failure whose body carries a key-shaped value shows none of it (T77 checked server *text*; this checks a credential) | R25 |
| AC6 | Nothing from the list response (extras included) reaches storage, the URL or the console | L3, L16 |

## 3 · Files

Shared suite (new `describe` for T78); `ApiKeysScreen.tsx` only if AC4 needs a guard; census and catalogue untouched
unless AC4 adds a word.

## 4 · Open questions

| # | |
|---|---|
| OQ-T78-1 | AC4: guard the `prefix` against a backend regression, or trust the contract? Proposal below |
| `OQ-T77-3` | Settled by §1 |
