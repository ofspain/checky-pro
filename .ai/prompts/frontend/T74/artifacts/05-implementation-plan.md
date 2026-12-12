<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T74 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA (R24) |
| **Consumes** | `artifacts/04-frozen-task-brief.md` (FROZEN) |
| **Produces** | `artifacts/05-implementation-plan.md` |

## 1 · Order

1. **`TextField`** (`app/ui/TextField.tsx`, exported from `index.ts`). `EmailField`'s shape with `type="text"`
   and `PasswordField`'s two ARIA props. **No `maxLength`**: a browser `maxlength` truncates a paste without a
   word, so the screen judges length and says so (D2).
2. **`ApiKeysScreen`**, with six states (D2), a ref guard (D7), `parseAs: 'stream'` and status-only branching
   (D5, D6), and no server string (D8).
3. **`API_KEYS_PATH`** promoted in place, and the element attached (D9).
4. **`en.apiKeys`**: nine keys, with the requirement copy exactly as frozen (D1).
5. **Every cross-cutting suite the whole run turns red**, each updated from its own failure, never
   predicted (T70's D10 rule).
6. **The named suite**, then the gates, then a commit before the harness.

## 2 · Cross-cutting suites, as measured by the first whole run (12 failures in 7 files, then 3 more)

| Suite | Change |
|---|---|
| `publicRouteSetIsExactlyTheDeclaredSet` | `API_KEYS_PATH` appended to the attached-route list |
| `routesResolveUnderAppPrefixOnly` | `'api-keys'` added to `SCREENS_ATTACHED_SO_FAR` |
| `failedRenewalTriggersCleanReauthWithoutHalfSession` | `API_KEYS_PATH` in the attached set **and** in the behind-the-guard loop, which is what discharges that pin's demand |
| `generatedClientCallsDoNotParseBodiesTheyNeverRead` | `ApiKeysScreen.tsx POST non-reader streams` |
| `screensRenderThroughDesignSystemPrimitivesOnly` | `TextField` in `PRIMITIVES`, the element table (2), the label-then-control loop, the token table, `FOCUSABLE`, the ref harness; `ApiKeysScreen.tsx` in `RENDER_SITES`; nine keys; counts 16/18/17/8/34 |
| `loginChallengeRunsInsideSasFlowAndResumesAtCallback` (L2) | a `<Form>` row (table 9 → 10), an `mfa` identifier row (2), two `PERMITTED_MFA_COPY` rows |
| `sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy` (T28) | two `PERMITTED_COPY` rows; catalogue `two-factor` budget 7 → **8**; a new `set up two` row (1) |
| `homeRoute…`, `unauthenticatedRoutes…`, `registrationAccepts…` | the three witnesses of the census numbers, moved to 16 / 18 / 34 |
| `recoveryCodesRequireAcknowledgement` (T70) | one sentence: T74 does **not** read MFA status (measured) |
