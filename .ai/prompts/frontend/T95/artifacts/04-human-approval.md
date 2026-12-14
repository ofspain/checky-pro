<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: brief frozen; owner items flagged). -->

# frontend · T95 · Phase 4 — Human Approval

## 1 · Kimi's Phase 3, checked

| § | Finding | Checked | Verdict |
|---|---|---|---|
| 2.1 | The contract lists only 201, so AC4 is "untestable against the contract" | every status in AC4 was **measured** (00 §2) | **Rejected**, as in T89-T94: the brief's evidence is the live server. The gap is FU-T89-2, widened to this path |
| 2.2 | The empty list is unhandled | AC1/AC6 | **Accepted**: its own line (D3) |
| 2.3 | The prop contract | — | **Accepted, narrowed**: `roleNames: string[] \| null` and `onRolesStale`, names only, so `TemplateCatalogue` imports no type from its parent (D1) |
| 2.4 | The step's order | measured again | **Accepted, and it exposed a wrong measurement of mine**: the server does NOT store roles sorted (set order; 00 §2 corrected). Code-unit order is the SPA's choice, as T94's (D5) |
| 2.5 | Say why `isSendableRoleName` applies | T91/T92 put the template name in the path | **Accepted** (D4) |
| 2.6 | The no-role refusal needs its own line | there is no group primitive to mark `aria-invalid` on | **Accepted**: its own line in the status region; no `aria-invalid` on twelve boxes (D3) |
| 2.7 | Name the census targets | — | **Accepted as a list**; exact counts come from the failures, as every task |
| 2.8 | No change | — | Agreed |
| 2.9 | COMPLIANCE: no section, no POST | — | **Accepted** |
| 2.10 | Pin the body's `roleNames` order | — | **Accepted**: code-unit sorted (D5) |
| 2.11 | Focus as T93 | `RoleCatalogue.tsx:89-125` | **Accepted**: as T93, verbatim (D7) |
| 2.12 | "A role deleted between load and submit" | no endpoint removes a role (T93, measured) | **Premise rejected, case kept**: through the API a listed role cannot vanish, so a 404 means the list and the server disagree (a change made outside the API). The copy says "not found", never "no longer exists" (D6) |

## 2 · Frozen decisions

| # | Decision |
|---|---|
| **D1** | `TemplateCatalogue.tsx`, rendered by `RoleCatalogue` after its list, with `roleNames` (the loaded list's names, or `null` while loading/failed) and `onRolesStale` (calls `loadList`). Own state, guard and refs; nothing at module scope |
| **D2** | One `Checkbox` per role, in the list's (code-unit) order, labelled with the name; a padded name with `admin.roleNamePadded` as T94 |
| **D3** | `null` → "A template can be made once the roles have loaded."; `[]` → "There are no roles to put in a template."; no boxes in either. Create template with nothing checked → "Choose at least one role." (status region) |
| **D4** | Name trimmed, `isSendableRoleName` (it travels in T91/T92's path); description trimmed, ≤ 255 units |
| **D5** | `roleNames` = checked names still in the list, code-unit sorted; the step lists them in that order in an `EntryList` "Roles the template will hold" |
| **D6** | Streamed `POST '/admin/role-templates'`, a non-reader. 201 succeeded (name, description, checks cleared); 409 conflict; **404 not found + `onRolesStale()`**; 403 forbidden; 401 nothing; else (400, 500, transport) failed. No role re-read except the 404's: a template changes no role |
| **D7** | Focus exactly as T93: Cancel on opening, Create template after confirm/cancel, the outcome when it lands |
| **D8** | Labels unique on the screen: "New template name", "Template description (optional)", "Create template" |

## 3 · For the owner

FU-T93-1 now covers templates too (`/` and padded template names accepted, measured). Templates, like roles, cannot be
removed: probes `T95_D52548*`, `t95_d52548`, `USER`, `T95S_1AF340` stay in the LOCAL db. Carried: FU-T90-1, OQ-T89-3,
FU-T89-1, FU-T89-2 (now including this path), OQ-T85-4, OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1.

**Brief FROZEN.**
