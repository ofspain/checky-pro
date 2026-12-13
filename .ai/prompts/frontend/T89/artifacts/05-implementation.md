<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T89 · Phase 5 — Implementation

## 1 · Measured first (D3 asked for each refused character)

| Name sent | Server |
|---|---|
| `a%2Fb`, `a%5Cb` | **400** HTML page |
| `50%25`, `a%3Bb`, `.`, `%2E`, `..`, `%2E%2E` | **401**: the session boundary would sign the ADMIN out |
| `a.b`, `a%3Fb`, `a%23b`, `a%2Bb`, `A%20B`, `%C3%A9` | clean 404 problem |

The refused set is exactly D3's, and nothing wider.

## 2 · Changes

| File | Change |
|---|---|
| `AccountLookup.tsx` | `'assignRole'` joins `ActionName`, `OFFERED`, `KEYS`, `MESSAGE_ID` (D1). `isSendableRoleName` (D3). `roleName` / `pendingRoleName` / `roleNameRefused` state. `openAssign()` snapshots and opens the step (D2). `confirmAction(name, target, role)`: a literal streamed `POST …/roles/{roleName}`, settled on **204**. `finish` keeps the account for assignRole and re-reads roles on `succeeded` **and `failed`** (§3). `loadRoles` bumps `rolesGeneration` itself (D6). `submit()` clears the field and the refusal (D7). The field is a `<Form>` with one `TextField` (Enter is Assign), then the Assign button, under the action row |
| `catalogue.ts` | 12 `admin.assignRole*` keys |

## 3 · Beyond the freeze (recorded, not deviations from a decision)

| What | Why |
|---|---|
| A **failed** answer (500, transport) re-reads roles too | the freeze said re-read after a 204. A failed answer cannot say whether the role is now held, and the row is the one place that can. 404/409/403 changed nothing and re-read nothing |
| Assign outcomes never clear the shown account | T83 D8 clears it because a failed action may have changed the **status**. Roles are not the status |
| 409 copy says **"an authenticator app"**, not D5's "two-step sign-in" | the catalogue's existing term for this factor (`mfa.*`). A wording deviation from D5 |
