<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T97 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T97 — `listAuditEvents` (`tasks.md:169`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a shared ADMIN/COMPLIANCE read surface that may conflict with COMPLIANCE's existing restrictions

T97 is the last R27 operation and the first one reachable by COMPLIANCE besides the ID-only form. It introduces a paginated audit log with an optional account filter. The biggest design challenge is OQ-T97-1: COMPLIANCE filtering audit events by account could reveal `account.deleted` events, which D-033/L4 deliberately keep out of COMPLIANCE's ID-only account form. The brief labels this as an owner decision, but it is a genuine conflict that should be escalated rather than silently accepted.

---

## 2 · Findings

### 2.1 · OQ-T97-1 conflicts with D-033/L4 and must be owner-resolved before freezing

**Issue:** OQ-T97-1 proposes that COMPLIANCE can read a filtered audit trail, including `account.deleted` events. D-033 and L4 restrict COMPLIANCE to an ID-only form precisely so it cannot see account status words like "deleted". The contract grants both roles access and R27 names both, but the existing frontend design system deliberately withholds account state from COMPLIANCE. Allowing COMPLIANCE to see `eventType: "account.deleted"` undermines that decision.

**Severity:** High — potential policy conflict with locked design decisions.

**Evidence:**
- OQ-T97-1: "COMPLIANCE's filtered audit is an account's history, including `account.deleted`".
- `AdminScreen.tsx` comment: "COMPLIANCE, which may not look accounts up (D-033), gets an ID-only action form instead".
- L4: no catalogue string says "deleted".

**Recommended brief amendment:**
> Do not freeze the brief until the owner explicitly resolves OQ-T97-1. If COMPLIANCE is allowed to see `account.deleted` in the audit, record the override of D-033/L4. If not, add an AC that COMPLIANCE's audit view filters out `account.deleted` events or cannot filter by account.

---

### 2.2 · `auth.yaml` documents only `200` for `GET /admin/audit`, but AC5 assumes `403`, `500`, transport, non-200 2xx, and invalid body

**Issue:** AC5 maps several failure modes to a could-not-load line. The contract at `contracts/api/auth.yaml:564-601` lists only a `200` response for `GET /admin/audit`. The generated client likewise exposes only `200`.

**Severity:** High — same contract mismatch as T93–T96; implementation would be guessing at status codes not documented in the contract.

**Evidence:**
- `auth.yaml` lines 595-601: only `responses: '200': description: A page of audit events`.

**Recommended brief amendment:**
> Either (a) update `auth.yaml` to document 403, 500, and a generic error response, or (b) record these as empirically measured before implementation. Until then, AC5 is untestable against the contract.

---

### 2.3 · Event types shown as sent may expose internal or surprising names

**Issue:** OQ-T97-2 proposes showing `eventType` exactly as the server sends it, without translation. This is pragmatic but means the UI will display values like `account.deleted`, `role.assigned`, etc. While these are data, they are also UI copy that COMPLIANCE will read. There is no fallback for an unexpected event type; the value is shown as-is, which is acceptable but should be explicit.

**Severity:** Low-Medium — UX/copy policy.

**Evidence:**
- OQ-T97-2: "Event types are shown as sent, not translated".
- L4: no catalogue string says "deleted".

**Recommended brief amendment:**
> State explicitly that `eventType` is rendered as plain text without translation or mapping, and that any string the server sends is valid. Add a test asserting an unknown event type renders literally and that markup in an event type is escaped.

---

### 2.4 · The account filter's local UUID validation must match the server's expectation

**Issue:** AC4 says a non-UUID is refused locally because the server answers 500. The contract defines `accountUuid` as `format: uuid`. The local refusal should use the same rule as the lookup form's `isValidUuid`. The brief does not state which validator to use.

**Severity:** Low — implementation detail.

**Evidence:**
- AC4: "a non-UUID is refused locally (the server answers 500)".
- `AccountLookup.tsx` uses `isValidUuid` from `./accountUuid`.

**Recommended brief amendment:**
> State that the account-filter field reuses `isValidUuid` from `./accountUuid`. A blank filter clears the filter and resets to page 0; a non-UUID shows a refusal line and sends nothing.

---

### 2.5 · Detail rendering for missing or empty `details.name` is ambiguous

**Issue:** AC2 says Detail is shown only when `details.name` is present, as "Name: …". The brief does not define what happens when `details` is missing, `details` is an empty object, or `details.name` is an empty string.

**Severity:** Low — edge-case ambiguity.

**Evidence:**
- AC2: "Detail (only `name`, as 'Name: …', when present)".
- OQ-T97-4: `details` is an object.

**Recommended brief amendment:**
> Define: render the Detail row only when `details.name` is a non-empty string. If `details` is missing, empty, or `name` is absent/empty/non-string, omit the Detail row entirely (do not show "Name: None").

---

### 2.6 · Pagination edge cases need explicit handling

**Issue:** AC3 says "Page N of M", Older/Newer buttons offered based on `last`/`first`, and a page past the end reads "No events." It is unclear what happens when `totalPages` is 0, or when the server returns an empty `content` array on a valid page.

**Severity:** Low — precision gap.

**Evidence:**
- AC3 as stated.
- OQ-T97-4: `first`/`last` booleans; `number`/`totalPages` numbers.

**Recommended brief amendment:**
> Define: if `totalPages === 0`, show "No events." and no page label/buttons. If `content` is empty but `totalPages > 0` (page past end), show "No events." with the page label "Page N of M" and buttons based on `first`/`last`. Pin these cases.

---

### 2.7 · The outcome values "Succeeded"/"Failed" need catalogue keys

**Issue:** AC2 says Outcome is "Succeeded" or "Failed". These are UI copy and should come from the catalogue, not be hardcoded English strings in the component. L4/D-033 also require localised copy.

**Severity:** Low — copy/localisation.

**Evidence:**
- AC2: "Outcome ('Succeeded'/'Failed')".

**Recommended brief amendment:**
> Add catalogue keys `admin.auditOutcomeSucceeded` and `admin.auditOutcomeFailed`, and test that the rendered outcome uses them.

---

### 2.8 · Census and cross-suite consequences are extensive

**Issue:** The brief lists: client census (GET reader), T56 (fifth admin module, first COMPLIANCE-reachable), credential `<Form>` table, render sites, key set, and every older admin suite that counts requests/regions on arrival. These need exact targets.

**Severity:** Low — mechanics, but high blast radius.

**Evidence:**
- `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` tracks readers.
- `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` (T56) pins method/path combinations.
- `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` has a `<Form>` render-site allowlist.
- COMPLIANCE suites currently assert no requests on arrival.

**Recommended brief amendment:**
> Specify exactly which tests must change:
> - Client census: add `GET /admin/audit` reader row for `AuditLog.tsx`.
> - T56 pin: add `GET /admin/audit` row.
> - `<Form>` allowlist: add the account-filter form in `AuditLog.tsx`.
> - Render-site census: add `AuditLog.tsx`.
> - Key-set pin: add keys for audit section, filter label, filter action, loading, failed, empty, page label, Older, Newer, outcome Succeeded/Failed, Actor None.
> - Older suites: update every admin-suite arrival test to expect `GET /admin/audit` for ADMIN and COMPLIANCE, and to route it apart (return `[]`) where the test is not about the audit log.

---

### 2.9 · COMPLIANCE suites' "no requests on arrival" assertions will break

**Issue:** COMPLIANCE's existing suite asserts `mockFetch` is never called on arrival. Once `AuditLog` fetches on arrival for COMPLIANCE, those assertions fail. The brief mentions this but does not list the exact suites.

**Severity:** Medium — cross-suite breakage.

**Evidence:**
- Brief "Files to Modify": "every older admin suite that counts requests or regions on arrival".
- `ComplianceAccountActions` test likely asserts no requests.

**Recommended brief amendment:**
> List the suites that need updating: `adminOperation_admin*Account_matchesRoleMatrix.test.tsx` (if they assert arrival requests), `adminOperation_createRole_matchesRoleMatrix.test.tsx`, `adminOperation_listRoles_matchesRoleMatrix.test.tsx`, `adminOperation_createRoleTemplate_matchesRoleMatrix.test.tsx`, `adminOperation_listRoleTemplates_matchesRoleMatrix.test.tsx`, and especially any COMPLIANCE-focused tests. Each must either serve `GET /admin/audit` → `[]` or update its arrival request count.

---

### 2.10 · The filter form and paging buttons need clear focus/keyboard behaviour

**Issue:** AC4 has a filter field and "Show events" button. AC3 has Older/Newer buttons. The tab order and focus management after applying a filter or paging should be explicit. After paging, where does focus go? After a filter, does focus return to the filter field or the list?

**Severity:** Low — a11y detail.

**Evidence:**
- AC3 and AC4 as stated.

**Recommended brief amendment:**
> State the intended focus behaviour: after pressing "Show events", focus moves to the audit log heading or first event; after pressing Older/Newer, focus moves to the first event on the new page or the page label. Add tests if focus management is a requirement.

---

### 2.11 · No `sort` ever sent must be asserted

**Issue:** AC6 says no `sort` is ever sent. The contract defines a `sort` parameter with default `occurredAt,desc`. The implementation must omit it from all requests. The test should assert the query string never contains `sort`.

**Severity:** Low — coverage requirement.

**Evidence:**
- AC6: "No `sort` is ever sent".
- `auth.yaml` line 589-594: `sort` parameter with default.

**Recommended brief amendment:**
> Add an AC/test asserting that `GET /admin/audit` requests never include a `sort` query parameter, on arrival, after paging, and after applying a filter.

---

### 2.12 · Page size is never sent must also be asserted

**Issue:** OQ-T97-6 says page size is the server's default (50) and is never sent. The contract defines a `size` parameter with default 50. The implementation must omit it.

**Severity:** Low — coverage requirement.

**Evidence:**
- OQ-T97-6: "Page size: the server's default (50), never sent".
- `auth.yaml` line 583-588: `size` parameter with default 50.

**Recommended brief amendment:**
> Add an AC/test asserting that `GET /admin/audit` requests never include a `size` query parameter.

---

### 2.13 · The audit log renders after role-specific sections, which affects region count

**Issue:** `AuditLog` is rendered for both ADMIN and COMPLIANCE after their respective sections. ADMIN already has three status regions (lookup, role catalogue, template catalogue); COMPLIANCE has one (ComplianceAccountActions). Adding `AuditLog` with its own status region makes four for ADMIN and two for COMPLIANCE. Tests that count regions must be updated.

**Severity:** Low — test maintenance.

**Evidence:**
- Brief "Files to Modify": "every older admin suite that counts requests or regions on arrival".

**Recommended brief amendment:**
> State the expected region counts after T97: ADMIN has 4 status regions, COMPLIANCE has 2. Update region-index assertions in T95/T96 suites accordingly.

---

### 2.14 · An invalid body shape could leak server text or crash rendering

**Issue:** OQ-T97-4 defines validation rules. If the body is invalid, the could-not-load line must not show server title/detail. The implementation must validate before rendering any event fields.

**Severity:** Low — safety.

**Evidence:**
- AC5: "could-not-load ... an invalid body".

**Recommended brief amendment:**
> Add a test case with a 200 body that fails validation (e.g., `content` missing, `eventType` not a string, `outcome` not one of the two values) and assert the could-not-load line with no server text.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T97-1 (owner) | COMPLIANCE's filtered audit vs D-033/L4 | Potential policy conflict; needs owner decision. |
| OQ-T97-2 | Event types shown as sent | Acceptable if explicit; test unknown/markup types. |
| OQ-T97-3 | ip/userAgentHash/traceId omitted | Acceptable privacy decision; record it. |
| OQ-T97-4 | Validation details | Needs test cases for invalid shapes. |
| OQ-T97-5 | New component placement | Acceptable if region counts updated. |
| OQ-T97-6 | Page size default | Acceptable if never sent. |

---

## 4 · Conclusion

T97 is the widest-reaching admin task because it is the first COMPLIANCE-visible read surface and adds pagination and filtering. The OQ-T97-1 conflict with D-033/L4 is the most serious issue and must be resolved before the brief is frozen. After that, the contract mismatch and the extensive cross-suite census/routing updates are the main remaining risks.

**Recommended verdict:** do not freeze the brief until OQ-T97-1 is owner-resolved and finding 2.2 (contract mismatch) is addressed. Once those are resolved, the brief can be frozen with findings 2.3–2.14 folded in as explicit constraints.
