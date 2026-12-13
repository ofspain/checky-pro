<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T86 · Phase 6 — Implementation

## 1 · Production

| File | Change |
|---|---|
| `AccountLookup.tsx` | `reinstate` (D1): `=== 'SUSPENDED'`; order activate, reinstate, suspend, delete; literal call reading its 200 |
| `ComplianceAccountActions.tsx` | Rewritten as an action table (D2-D5): `ACTION_ORDER` suspend, reinstate; one `ActionButton` each, all `aria-busy` while any is in flight; `pending = {action, accountUuid}` snapshot; Cancel and Confirm focus the opening button; **no submit button**; one literal call per action, status only |
| `catalogue.ts` | 11 `reinstate*` keys |

## 2 · Deviations from the freeze

| D | Deviation | Why |
|---|---|---|
| D6 | ADMIN's 409 key is **`reinstateAlreadyLiftedMessage`**, not `…NoLongerSuspendedMessage` | T29's catalogue scan flags state words in key **names** ("suspended"). The value still names the state (T28 copy row) |
| D3 | A valid Enter **withdraws a standing refusal** ("Enter an account ID.", `aria-invalid`); a step or any other outcome stays | The frozen "nothing changes" left a refusal on screen describing an entry that is now valid. Found by AC6's own case |

## 3 · Earlier suites, from their own failures

| Suite | Change |
|---|---|
| T85 named | COMPLIANCE's Suspend pressed as its action button, not the form's submit (10 call sites in `suspendById`, AC1, AC3, AC5, AC6); AC1 asserts **no** submit button. Outcomes, body, focus and busy claims unchanged |
| Client census | Two `POST` rows (`AccountLookup` reader; form non-reader) |
| T56 | Lookup 4 paths, `POST ×3`; form 2 paths, `POST ×2` |
| T28 | Copy row `reinstateAlreadyLiftedMessage` and its list; gate `=== 'suspended'` ×1 |
| Sign-out | `ComplianceAccountActions.tsx` excuse, 2 declarations (`ACTION_ORDER`, `KEYS`) |
| Key set | +11 |

## 4 · Gates

Named **24 / 24**; whole **2924 / 2924**, 70 files; `tsc` 0; `oxlint` 0.
