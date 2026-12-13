<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T88 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-13).

| | |
|---|---|
| **Task** | T88 — getEffectiveRoles (R27) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Checked before freezing

| Kimi | Source | Finding |
|---|---|---|
| §3.2 roles guarded by `generation.current !== issued` | `AccountLookup.tsx:212`: `confirmAction` **also** bumps `generation` (T83 D4) | **Defect.** Confirm any action while roles are in flight and the roles reply is discarded as superseded: the row says **"Loading…" forever**. No action changes roles (measured, 00 §2), so an action must not cancel them. Roles get **their own counter**, bumped only by a lookup (D2) |
| §11 "`setRoles(null)` on every new submit"; §3 code does not | §3.1 | Kimi's risk table promises what its code omits. Frozen: every submit clears roles (D2) |
| §4 the row inside the existing `FieldList` | `AccountLookup.tsx:298-310` | **Correct**; after Created (D3) |
| §6.1 "reads `data`, so the census classifies it `reader` / `streams: false`" | the lookup's own `GET` row is exactly that | **Correct** by precedent; confirmed from the census's own result at implementation |
| §3.2 malformed 200 → failed; 401 → nothing | — | **Correct** |
| §8 AC4 superseding | — | Correct, and extended: a **confirmed action** while roles load must not stop them (D2) |

## 1 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | On the lookup's 200 only: `GET '/admin/accounts/{accountUuid}/roles'` for the **shown** account, a literal in its own statement reading `data`. 404/403/other/transport/invalid: no roles request |
| **D2** | `rolesGeneration` ref, bumped by **every submit** (valid or not), never by an action. `submit()` sets roles `null`. A roles reply whose `rolesGeneration` is stale renders nothing |
| **D3** | A `FieldListItem` labelled `admin.rolesLabel`, after Created: `loading` → `rolesLoading`; `[]` → `rolesNone`; names → sorted, joined ', ', as text; malformed 200 / other status / transport → `rolesFailed`; 401 → unchanged (the session boundary navigates) |
| **D4** | Catalogue: `rolesLabel` 'Roles', `rolesNone` 'None', `rolesLoading` 'Loading…', `rolesFailed` 'Could not be loaded' |
| **D5** | COMPLIANCE unchanged |

## 2 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | ADMIN: a Roles row after a successful lookup. COMPLIANCE: nothing sent |
| **AC2** | Lookup 200 → `GET …/A/roles` after `GET …/A`. Lookup 404, 403, 500, invalid entry: no `/roles` |
| **AC3** | `["MERCHANT","ADMIN"]` → 'ADMIN, MERCHANT'; `[]` → None; in flight → Loading…; 500, transport, malformed (`{}`, `[1]`) → Could not be loaded, the account still shown |
| **AC4** | A's roles landing after B is shown never render. **An action confirmed while roles load does not stop them**: they land |
| **AC5** | A name with markup (`<b>X</b>`) renders as its own text; an unknown name renders as itself |
| **AC6** | Census from failures; `tasks.md` |
