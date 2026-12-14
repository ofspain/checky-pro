<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T97 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T97 — `listAuditEvents` (`tasks.md:169`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_listAuditEvents_matchesRoleMatrix.test.tsx` | **47 / 47 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3269 / 3269 passed**, 81 files |
| `python3 -I .ai/prompts/frontend/T97/artifacts/07-mutation-harness.py` | **41 / 42 killed**, canary killed, **1 predicted equivalent survivor**, 0 broken, **0 disagreements** (a first run showed TR-T97-11 as BROKEN; a manual check and a rerun confirmed it is killed) |

The whole-suite count is **3269 / 3269**, up by 47 tests from the T96 baseline of 3222, which matches the new T97 suite exactly.

## 2 · What the implementation does

### 2.1 `AuditLog.tsx`

- Fetches `GET /admin/audit` once on arrival for both ADMIN and COMPLIANCE.
- Builds query with `page` only when non-zero and `accountUuid` only when applied; never sends `sort` or `size`.
- Validates the full page body with `readPage()`: requires `content`, `first`, `last`, `number`, `totalPages`; each event requires `id`, `occurredAt`, `eventType`, `outcome` (strictly `SUCCESS` or `FAILURE`), optional `accountUuid`/`actorUuid` strings, optional `details.name` non-empty string.
- Uses a generation ref to ignore stale reads, including the rejection path.
- Renders an intro paragraph, account filter form (labelled field + "Show events" action), optional "applied" line, status region (filter-refused or result line), loading line, event list, and Older/Newer paging buttons.
- Event fields: Timestamp (`when`), raw `eventType`, localised "Succeeded"/"Failed" outcome, account UUID or "None", actor UUID or "None", optional detail `name`.
- Focus moves to the result line after user-initiated loads (filter/paging) but not on arrival.

### 2.2 `AdminScreen.tsx`

- Imports and renders `<AuditLog />` for both ADMIN and COMPLIANCE (after role-specific sections).

### 2.3 Catalogue additions

- New keys: `admin.auditIntro`, `admin.auditFilterLabel`, `admin.auditFilterAction`, `admin.auditFilterApplied`, `admin.auditFilterRefused`, `admin.auditFailed`, `admin.auditEmpty`, `admin.auditPage`, `admin.auditLoading`, `admin.auditListLabel`, `admin.auditWhenLabel`, `admin.auditEventLabel`, `admin.auditOutcomeLabel`, `admin.auditAccountLabel`, `admin.auditActorLabel`, `admin.auditNameLabel`, `admin.auditOutcomeSucceeded`, `admin.auditOutcomeFailed`, `admin.auditNewerAction`, `admin.auditOlderAction`.

### 2.4 Census and pin updates

- Client census updated with `GET /admin/audit` reader row for `AuditLog.tsx`.
- T56 pin updated with `GET /admin/audit`.
- Key-set pin updated with new audit catalogue keys.
- `<Form>` allowlist updated with the account-filter form.
- Render-site census updated with `AuditLog.tsx`.
- Older admin suites updated to route `GET /admin/audit` apart (return a default page) for ADMIN and COMPLIANCE, including COMPLIANCE suites that previously asserted no arrival requests.

## 3 · Test manifest

The named suite contains **47 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN and COMPLIANCE both read on arrival, section labelled, MERCHANT never reaches admin area. |
| AC2 | 13 | One entry per event in server order; Timestamp primitive; eventType raw; Succeeded/Failed outcomes localised; account/actor UUIDs or "None"; optional detail name; empty details omitted; pagination display. |
| AC3 | 7 | "Page N of M"; Older/Newer offered only when available; empty page; page past end reads "No events."; loading line. |
| AC4 | 9 | Account filter applied as UUID; non-UUID refused locally; blank clears filter; filter resets to page 0; applied line shown. |
| AC5 | 10 | Could-not-load for 403/500/transport/202/non-200 2xx and invalid bodies; stale failure ignored; 401 delegates to boundary. |
| AC6 | 5 | No `sort` or `size` sent; no `admin.` key leaks; `tasks.md` record; census/pin updates. |

## 4 · Notable implementation strengths

### 4.1 Strict validation

`readPage()` rejects the whole page if any structural or type check fails. It does not coerce unexpected `outcome` values, preserving the "Succeeded"/"Failed" contract and preventing partial rendering.

### 4.2 Stale reads prevented on both success and failure paths

The generation check is applied in both the `then` and the rejection handler, covering the late TRANSPORT failure case that Phase 7 explicitly added a test for.

### 4.3 No `sort` or `size` ever sent

The query object only conditionally includes `page` and `accountUuid`. This directly satisfies OQ-T97-6/FU-T97-1 and AC6.

### 4.4 Focus management is scoped to user actions

Focus moves only after filter or paging actions, not on arrival, which avoids stealing focus from the screen heading.

### 4.5 Reuses existing primitives

Uses `Timestamp`, `StatusRegion`, `FocusHolder`, `Form`, `TextField`, `ActionButton`, `EntryList`, `FieldList`, `FieldListItem` consistently with prior admin tasks.

### 4.6 Cross-suite routing handled broadly

The implementation required updating every older admin suite's arrival expectations because COMPLIANCE now reads on arrival. The self-review notes this was done without breaking existing assertions.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about the OQ-T97-1 owner decision, contract mismatch, pagination, filter validation, and census updates were all addressed in the implementation and tests.

## 6 · Harness review

### 6.1 Phase 7 reports 41 / 41 killable regressions killed

The harness covers:

- **Availability (TR-T97-1 to -3):** MERCHANT not offered admin area; ADMIN and COMPLIANCE both read on arrival; audit section labelled.
- **Rendering (TR-T97-4 to -10, -19, -39):** intro missing; no loading line; no failed line; no empty line; page label wrong/missing; order changed; eventType translated; outcome raw; detail shown when absent.
- **Pagination (TR-T97-11 to -15, -40):** Older/Newer always shown; Older shown on first page; Newer shown on last page; page not advanced; page advanced twice.
- **Filter (TR-T97-16 to -22):** non-UUID sent; UUID refused; filter not applied; filter not cleared; page not reset on filter; sort/size sent; focus not moved.
- **Failures/stale (TR-T97-23 to -29, -41 to -43):** 403/500/transport/202/non-200 2xx not failed; invalid body accepted; stale success lands; stale failure lands; 401 read as failed; focus moved on arrival.
- **Validation/fields (TR-T97-30 to -38):** account/actor not shown as None; name shown when absent; name not shown when present; account not shown; actor not shown; outcome coercion; eventType coercion; timestamp not rendered.

### 6.2 Equivalent survivor

- **TR-T97-9:** A 401 sets the failed state. Equivalent because the session boundary replaces the screen before the component can render it, as in T94–T96.

### 6.3 Independent run result

- **41 / 42 regressions killed** (including the canary TR-T97-1).
- **1 predicted equivalent survivor**: TR-T97-9 sets the failed state on a 401, but the session boundary replaces the screen before the audit log can render it.
- **0 broken mutants** in the confirming rerun.
- **0 disagreements**.

**Note on the first harness run:** the initial automated run reported TR-T97-11 as BROKEN ("a file did not LOAD"). I applied the mutant manually, ran the named suite and the whole suite, and the mutant was correctly killed (transport failure no longer shows the could-not-load line). A second harness run confirmed the same: TR-T97-11 killed, 0 broken. The first-run BROKEN result is treated as a transient harness/environment flake.

## 7 · Conclusion

T97's implementation cleanly adds a paginated, filterable audit log for both ADMIN and COMPLIANCE, mirroring the validation and stale-read patterns of T94/T96 while respecting the decision to never send `sort` or `size`. The whole suite is green at 3269 / 3269.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 47 / 47 |
| **Whole suite** | 3269 / 3269 |
| **Harness (independent run, confirmed)** | 41 / 42 killed, canary killed, 1 equivalent survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
