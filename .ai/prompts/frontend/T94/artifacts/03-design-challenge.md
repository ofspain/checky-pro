<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T94 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T94 — `listRoles` (`tasks.md:166`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: how to display a list of roles honestly when the backend allows misleading names

T94 adds a read-only list of all roles to `RoleCatalogue.tsx`, beside the create form from T93. The list itself is straightforward, but two decisions need scrutiny: the sort order (OQ-T94-1) and, more importantly, how to display role names that differ only in surrounding whitespace (OQ-T94-2). The latter is a workaround for FU-T93-1, and its UX consequences deserve a hard look.

---

## 2 · Findings

### 2.1 · OQ-T94-2's quote convention for padded names is ad-hoc and inconsistent

**Issue:** OQ-T94-2 proposes rendering a name inside quotes only when it differs from its trim, e.g. `"  NAME  "`. This is intended to prevent two entries from looking identical. However, it introduces a display convention (quotes) that is not used anywhere else in the admin UI, and it only partially solves the problem. It also assumes the admin understands that quotes mean "whitespace present".

**Severity:** Medium — UX inconsistency and potential confusion.

**Evidence:**
- OQ-T94-2: "Padded names are shown visibly: the name is rendered inside quotes only when it differs from its trim".
- FU-T93-1 is acknowledged as the real fix.

**Recommended brief amendment:**
> Either (a) drop the quote convention and accept that padded names may look identical until FU-T93-1 fixes the backend, or (b) choose a more explicit marker and document it in the catalogue. If (b), add an AC asserting the marker is rendered only for padded names and is announced to screen-reader users.

---

### 2.2 · Code-unit sort order may surprise admins

**Issue:** OQ-T94-1 proposes sorting by name in code-unit order (i.e., JavaScript's default `sort()`), which places uppercase before lowercase. For example, `ADMIN` sorts before `admin`, and `RoleA` sorts before `RoleB` but `roleA` sorts after `RoleB`. This is consistent with T88's roles row but may not match user expectations of alphabetical order.

**Severity:** Low — behavioural note.

**Evidence:**
- OQ-T94-1: "Sorted by name (code-unit order, as T88's `sort()`)".
- `AccountLookup.tsx` already sorts effective roles with `[...data].sort()`.

**Recommended brief amendment:**
> Record that sorting is code-unit order, same as T88, and pin the expected order in a test case that includes mixed case. If a future requirement wants case-insensitive sorting, it must change both T88 and T94.

---

### 2.3 · No refresh button leaves admins stranded after a load failure

**Issue:** OQ-T94-4 says there is no refresh button; arrival and T93 outcomes are the only reads. If `GET /admin/roles` fails (403, 500, transport, invalid body), the admin sees a "could not load" line with no way to retry except navigate away and return. This is acceptable for a minimal first version but is a UX gap.

**Severity:** Low — UX gap, not a blocker.

**Evidence:**
- OQ-T94-4: "No refresh button: arrival and T93's outcomes are the only reads".

**Recommended brief amendment:**
> State explicitly that no refresh button is provided in T94; a failed load is recovered only by leaving and re-entering the admin screen. If desired, add a future task for a retry mechanism.

---

### 2.4 · Re-read after failed create is honest but needs precision

**Issue:** OQ-T94-3 says re-read after a 201 and after failures (because transport may have created the role), but not after 409. This is subtle: a 500 may also have side effects, and a transport failure may or may not have reached the server. The distinction between "re-read on failed" and "not on 409" should be explicit in the brief.

**Severity:** Low — behavioural precision.

**Evidence:**
- OQ-T94-3: "Re-read after a 201 only (not after 409: nothing changed; not after failed: the transport case may have created it, so re-read there too)".
- AC3 only says "After T93's 201, the list is read again", which omits the failure case.

**Recommended brief amendment:**
> Update AC3/AC4 to state: the list is re-read after create-role 201 and after any create-role outcome that may have changed server state (403, 400, 500, transport). It is not re-read after 409 because the role definitely was not created.

---

### 2.5 · Response-body validation needs to define what is acceptable for description

**Issue:** AC3 says validate the body as "an array of `{name: string}`". The contract's `RoleResponse` also contains a `description` field. The brief should state whether a missing or non-string `description` is treated as `null`/empty, or whether it makes the whole body invalid.

**Severity:** Low — edge-case ambiguity.

**Evidence:**
- AC2: each entry shows Name and Description or "None" (`null` and `''` alike).
- AC3: body that is not an array of `{name: string}` → could-not-load line.

**Recommended brief amendment:**
> Define validation: each element must have a string `name`; `description` may be absent, `null`, or any type, and is coerced to a string (empty string if absent/null/non-string). Only fail the whole list if `name` is missing or not a string, or the top-level is not an array.

---

### 2.6 · T93's arrival test must change because of the new GET on arrival

**Issue:** T93's test asserts `requests()` is empty on arrival for ADMIN. Once T94 fetches `GET /admin/roles` on arrival, that assertion will fail. The brief mentions this but does not specify exactly which T93 tests need updates.

**Severity:** Low — test maintenance.

**Evidence:**
- Brief "Files to Modify": "T93's suite where its request expectations no longer hold".

**Recommended brief amendment:**
> Specify: in `adminOperation_createRole_matchesRoleMatrix.test.tsx`, update the ADMIN arrival test to expect `['GET /admin/roles']`, and update any other test that asserts the full request list on arrival.

---

### 2.7 · COMPLIANCE must not trigger the GET

**Issue:** AC1 says COMPLIANCE sends nothing and sees nothing. Because `RoleCatalogue.tsx` is rendered only for ADMIN via `AdminScreen.tsx`, this should hold, but the brief should make it a testable AC.

**Severity:** Low — coverage requirement.

**Evidence:**
- AC1 as stated.

**Recommended brief amendment:**
> Add an explicit assertion that COMPLIANCE renders the admin screen with no `GET /admin/roles` request and no role-catalogue section.

---

### 2.8 · Census and pin consequences

**Issue:** The brief lists: client census (a GET reader), T56 (`RoleCatalogue` gains a GET), key set, T93 suite updates. These need exact targets.

**Severity:** Low — mechanics.

**Evidence:**
- `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` tracks non-readers; a GET reader may need a different census.
- `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` (T56) pins method/path combinations.
- `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:1240` pins the catalogue key set.

**Recommended brief amendment:**
> Specify exactly which tests must change:
> - Client census: add `GET /admin/roles` as a reader in `RoleCatalogue.tsx`.
> - T56 pin: add `GET /admin/roles` row.
> - Key-set pin: add new keys for list heading, loading, failed, and "None" description.
> - T93 suite: update arrival request expectation.

---

### 2.9 · Empty list state is not specified

**Issue:** What happens when `GET /admin/roles` returns `200 []`? The brief does not say whether to show an empty `EntryList`, a "no roles" message, or nothing at all.

**Severity:** Low — UX gap.

**Evidence:**
- AC2 says "one entry per role" but does not specify the zero-role case.

**Recommended brief amendment:**
> Define the empty-list state: render the `EntryList` with a single entry or message indicating no roles exist, or render an empty list with a visible label. Add a test case for `200 []`.

---

### 2.10 · Markup in names/descriptions must be escaped

**Issue:** AC5 says names and descriptions are text. The implementation must ensure that any HTML-like content in role names or descriptions is rendered as text, not interpreted. This is a standard React behaviour but should be tested.

**Severity:** Low — security/UX.

**Evidence:**
- AC5: "Names and descriptions are text: markup is not rendered; no server text beyond names and descriptions".

**Recommended brief amendment:**
> Add a test case with a role name and description containing `<script>` or HTML tags, asserting they are rendered as literal text.

---

### 2.11 · Generation ref must be component-local, not module-scope

**Issue:** The brief already constrains this, but it is worth reinforcing because `RoleCatalogue.tsx` will now have two concurrent concerns: create-role requests and list reads. A single generation ref for list reads should be local to the component.

**Severity:** Low — already constrained.

**Evidence:**
- Brief constraint: "A generation ref so a stale read never lands; state, not module scope (FU-T39-1).".

**Recommended brief amendment:**
> No change needed; ensure the test suite verifies that an older list response does not overwrite a newer one (e.g., by holding the first read and releasing it after a create-triggered re-read).

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T94-1 | Sort order | Needs pinning; code-unit order is acceptable but should be explicit. |
| OQ-T94-2 | Padded-name display | Needs a decision on whether to keep the quote convention or choose another marker. |
| OQ-T94-3 | Re-read triggers | Needs to be folded into AC3/AC4 precisely. |
| OQ-T94-4 | No refresh button | Acceptable if explicit; could become a future task. |

---

## 4 · Conclusion

T94 is mostly a read-and-render task, but OQ-T94-2 makes it interesting. The quote convention for padded names is the biggest design risk because it introduces an unexplained visual convention. The other findings are about precision: sort order, re-read triggers, response validation, empty list, and census updates.

**Recommended verdict:** the brief can be frozen once OQ-T94-2 is decided (keep with better documentation, or drop until FU-T93-1), and findings 2.2–2.5, 2.7–2.10 are folded in as explicit constraints.
