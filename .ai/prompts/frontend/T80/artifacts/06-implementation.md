<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T80 · Phase 6 — Implementation

## 1 · Production

`ApiKeysScreen.tsx` as planned; `catalogue.ts`: `revokedMessage`, `revokeNotFoundMessage`, `revokeFailedMessage`.
**The client census still reads `non-reader` / `streams: true`** with no edit (D7, measured by its passing).

## 2 · T79's suite, two drivers

| Case | Change | Why |
|---|---|---|
| AC4 "second Confirm while in flight" | The second press is now a **double press of Confirm inside one `act`** | T80 made a busy Revoke open nothing, so the old slow path (Revoke again → Confirm) no longer reaches the guard. **Measured that the new driver still does:** with the `inFlight` guard removed (in place, restored after), the case fails with two `DELETE`s |
| AC6 "focus back to Revoke after Confirm" | Its `DELETE` is **held** | T80 moves focus to the outcome line once it settles; T79's claim is the in-flight focus |

Criteria unchanged; 13 / 13.

## 3 · The named suite: 11 cases

| AC | Cases |
|---|---|
| AC1 | one `DELETE` for the twin, with the bearer |
| AC2 | 204: named line in the live region; exactly one `GET` after the `DELETE`; the refreshed twin shows its `revokedAt` `<time>` and has no button |
| AC3 | 404: not-found line; problem `title` (QXJZ) nowhere; one `GET`; the copy never says "already" |
| AC4 | 500, 403, 200, transport: failure line; no server text; one `GET` each; Revoke still there |
| AC5 | 401 with a challenge: **the boundary ends the session** (sign-in shows `sessionEnded`, measured by a throwaway probe first: renewal fails fast here) and no revoke line of any kind |
| AC6 | busy while held, a press opens nothing, another key opens · not busy once settled |
| AC7 | focus on a `tabindex="-1"` holder whose text is the line · a new step clears the line; the next outcome is the only line and holds focus |
| AC8 | three keys by literal `t()`, each interpolating the name · tasks 79 and 80 cited |

## 4 · Recorded

- The line may be read twice (announced, then focused): accepted in the freeze over losing focus.
- After a failure the list is refreshed, so a key the server did revoke shows as revoked under a line that says
  "may not have been revoked" — which is why the line says **may**.

## 5 · Gates

`tsc` 0, `oxlint` 0, **2783 / 2783**, 64 files (output saved).
