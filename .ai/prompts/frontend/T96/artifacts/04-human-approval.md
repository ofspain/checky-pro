<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: brief frozen; owner items flagged). -->

# frontend · T96 · Phase 4 — Human Approval

## 1 · Kimi's Phase 3, checked

| § | Finding | Checked | Verdict |
|---|---|---|---|
| 2.1 | Only 200/201 in the contract, so AC3/AC4 are "untestable" | every status was **measured** (00 §2; T95 00 §2) | **Rejected**, the seventh time: FU-T89-2 |
| 2.2 | The list's lines may collide with the create outcomes in one region | T94's lines are plain `Text` outside every region | **Accepted as T94 does**: loading, failed and empty are plain `Text` after the step, outside the region; ADMIN keeps **three** regions (D2) |
| 2.3 | `roleNames: []` must validate | — | **Accepted** (D3) |
| 2.4 | Pin both orders with mixed case | — | **Accepted** |
| 2.5, 2.6 | Re-read triggers and the stale read, pinned | — | **Accepted** (D5), as T94's AC4 |
| 2.7 | Name the census targets | — | **Accepted as a list**, counts from the failures |
| 2.8 | "T89-T94 route `GET /admin/roles`; **T95 already serves** `GET /admin/role-templates`" | `grep` | **Wrong twice**. The seven that route it are T82 (`adminGetAccount`), T88 (`getEffectiveRoles`), T89, T90, T91, T92 and T93; **T94's does not** (it counts that read). **T95's serves only the POST** and throws on anything else. Those seven gain the template route; T94's and T95's suites meet the read as their failures show (D6) |
| 2.9 | "No templates." distinct; the form stays usable | — | **Accepted**: the form does not depend on the template list |
| 2.10 | COMPLIANCE: no GET | — | **Accepted** |
| 2.11 | Padded template AND role names marked | — | **Accepted** (D4) |
| 2.12 | The join must not use server text | — | **Accepted**: a literal `', '`, as T88's Roles row. A role name holding `, ` reads ambiguously there as it does in T88; the server takes such a name (FU-T93-1) |
| 2.13 | No refresh button | — | **Accepted, stated**: as T94, re-entering the screen reads again |

## 2 · Frozen decisions

| # | Decision |
|---|---|
| **D1** | The list lives in `TemplateCatalogue`, after the step: one literal `GET '/admin/role-templates'` on mount, its own generation ref; only the newest read lands; a re-read leaves the list on screen |
| **D2** | Loading "Loading templates…", failed "The templates could not be loaded.", empty "No templates.", as plain `Text`; the list is an `EntryList` "All templates" |
| **D3** | Valid: an array of objects, each with a string `name` and an ARRAY of strings `roleNames` (`[]` allowed); otherwise the whole read fails. A description that is not a non-empty string reads "None". Only a 200 is read |
| **D4** | Templates sorted by name, each template's roles sorted, code-unit order. Entry: Name (padded marked), Description, Roles (joined `', '`, padded role names marked; none → "None") |
| **D5** | Re-read after a create answered 201 or failed (400, 500, 202, transport); not after 409, 404, 403 or 401 |
| **D6** | The seven suites that route `GET /admin/roles` apart also route `GET /admin/role-templates` apart (`[]`); no assertion edited unless a failure shows it must be |

## 3 · For the owner

Carried: FU-T93-1, FU-T90-1, OQ-T89-3, FU-T89-1, FU-T89-2, OQ-T85-4, OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1. Probe
template `T96_504D6C` stays in the LOCAL db.

**Brief FROZEN.**
