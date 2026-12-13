<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T85 · Phase 6 — Implementation

## 1 · Production

| File | Change |
|---|---|
| `features/admin/accountUuid.ts` | **new** (D3): `UUID_RE`, `isValidUuid`, moved from `AccountLookup.tsx` |
| `features/admin/AccountLookup.tsx` | `suspend` in the action table (D2): `OFFERED.suspend = status !== 'SUSPENDED' && status !== 'DELETED'`; order activate, suspend, delete; literal `POST …/suspend` reading its 200 |
| `features/admin/ComplianceAccountActions.tsx` | **new** (D5, D6): ID field, Suspend, the step on a **snapshotted** ID, settled on status alone, nothing while in flight |
| `features/admin/AdminScreen.tsx` | D1, the ADMIN expression verbatim; `isCompliance = !isAdmin && hasRole(currentRoles(), 'COMPLIANCE')` |
| `app/ui/SubmitButton.tsx` | **optional `aria-busy`**, as `ActionButton` has. Found by AC5: TypeScript does not check hyphenated JSX attributes against props, so it was **silently dropped**. No other primitive drops one (grep) |
| `i18n/catalogue.ts` | 12 keys |

## 2 · Deviations from the freeze

| D | Deviation | Why |
|---|---|---|
| D4 | **No `suspendByIdAction`.** The form's button is `suspendAction` ('Suspend this account') | With the step open, D4 put two buttons named "Suspend" on screen: the form's and Confirm. A screen reader lists both by the same name |
| AC6 "T82-T84 suites unchanged" | **Three COMPLIANCE cases changed**, one per suite (`adminGetAccount`, `adminDeleteAccount`, `adminActivateAccount`) | They proved "no lookup" by "no text field" and "no submit button". The owner's decision gives COMPLIANCE both, so the premise went false. Each now asserts the lookup's own button (`admin.lookupAction`) is absent, after a probe that COMPLIANCE's form rendered. The claim is kept, not weakened. The freeze was wrong to promise them unchanged |

## 3 · Earlier suites, from their own failures

| Suite | Change |
|---|---|
| Client census | `AccountLookup` second `POST` `reader`/`streams: true`; `ComplianceAccountActions` `POST` **`non-reader`**/`streams: true` |
| T56 pin | Per-module: the lookup's 3 paths and `DELETE, GET, POST, POST`; the form's `…/suspend` and **`POST` only**: a `GET` there would be a lookup |
| T28 | `PERMITTED_STATE_COPY` +4 suspend keys and its list; `PERMITTED_ROLE_GATES` `!== 'deleted'` ×2, `!== 'suspended'` ×1 |
| Credential shapes | `ComplianceAccountActions` `<Form>` row; table 11 → 12 |
| Design system | render site 19; union 42 (and the three echo pins); key set +12 |

## 4 · Gates

Named **23 / 23**; whole **2900 / 2900**, 69 files; `tsc` 0; `oxlint` 0.
