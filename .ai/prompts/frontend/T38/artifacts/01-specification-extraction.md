<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T38 · Phase 1 — Specification Extraction

| Source | Text |
|---|---|
| `tasks.md:66` **T38** | Sign-out then sign-in requires credentials. After sign-out, sign-in shows the password step. Verifies `signOutThenSignInRequiresCredentials`. Cites R19. Blocked on Q15 |
| `requirements.md:62` **R19** | WHEN the user signs out, THEN the SPA SHALL clear in-memory token state and end the SAS session through the OIDC end-session endpoint … |
| `package.md:421` **Q15** | revoke-all and password reset should also end SAS sessions (D-032); decided, not yet built |
| **L1, L3** | PKCE through the hosted page; no token outside memory (as T134) |

**Derived:**
- "Shows the password step" is observable only against the real SAS session, so the gate runs in a browser against the
  stack, as T134 does.
- Q15's cross-device half stays out of scope.
