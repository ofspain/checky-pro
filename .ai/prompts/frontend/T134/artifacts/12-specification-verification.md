<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T134 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. Kimi again could not reach the stack; `pnpm e2e` was run here at this phase: **5/5**.
The task line is `tasks.md:247`, not 246: an entry above it gained a line since 01 was written.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **T134** "the full sign-in round trip passes end to end against a faithful identity provider" | a real browser, the real Spring Authorization Server behind the edge, nothing stubbed; a plain account and a MERCHANT with TOTP both land signed in | **met** |
| **L1**, authorization code with PKCE (S256), state and nonce, a public client | the authorize query, the token body and the ID token's nonce are checked against what the SPA stored; no secret, no Basic header | **met** |
| **L3**, no token outside memory | no stored value, readable cookie or URL holds either token; the PKCE items and `return_to` are gone after the callback | **met** |
| **L16**, return target single-use and allowlisted | allowlisted: stored, honoured, removed; off-list: never stored, home | **met** |
| auth **R21**, a failure indistinguishable from bad credentials | the new page shows one sentence after any failure (`LoginPageFilterTest`) | **unchanged, kept** |
| **`oidcRoundTripEndToEnd`** | 5/5, and the record is asserted | **met** |

## 3 · Verdict

**PASS.** Carried: recovery codes typed in a browser (covered by the backend only); the local chain (anvil) is down, which
this gate does not need. T27 OQ1 is closed by the owner's choice (OQ-T134-1 a).
