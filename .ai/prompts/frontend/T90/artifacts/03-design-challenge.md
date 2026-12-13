<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T90 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T90 — `removeRole` (`tasks.md:162`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: Remove is almost Assign, except for the self-ADMIN check that wants to read a forbidden token claim

T90 reuses T89's role-name field and most of its machinery: a snapshot, a confirmation step, a streamed call, and a roles re-read. The only new behaviour is the refusal to remove `ADMIN` from the signed-in account itself. The brief says this check must read the token's `sub` claim and never ask the server. That is in direct tension with the existing T30 test that forbids reading `sub` off an access token.

The challenge is to decide whether the self-ADMIN guard is worth carving a new exception in the token-claims scan, or whether the brief should change.

---

## 2 · Findings

### 2.1 · Reading `sub` from the access token conflicts with the locked T30 token-claims scan

**Issue:** OQ-T90-2 proposes: "Refuse removing ADMIN from yourself (the token's `sub` equals the shown account) … The self check reads the signed-in subject from the token the screen already has; it never asks the server." However, `frontend/src/profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx` (T30) has a locked scan that:
- permits token decoding only in `auth/idTokenNonce.ts` and `auth/roles.ts`;
- forbids reading `sub` off a decoded token anywhere (`FORBIDDEN_TOKEN_CLAIM` includes `\bsub\b`).

There is no other client-side source for the signed-in account UUID. `AccountLookup.tsx` does not receive it as a prop, and no existing module exposes it.

**Severity:** High — implementing the brief as written will break a whole-suite gate.

**Evidence:**
- `contracts/api/token-claims.md:18,43` confirms `sub` is the account UUID for interactive logins.
- `frontend/src/profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx:190-192`: `FORBIDDEN_TOKEN_CLAIM` includes `sub`.
- Same file lines 734-737: the claim scan runs on every file that decodes a token and expects zero hits for forbidden claims.
- Same file line 735: only `auth/idTokenNonce.ts` and `auth/roles.ts` may decode tokens.

**Recommended brief amendment:**
> Pick one:
> 1. **Drop the client-side self-ADMIN refusal.** Rely on the backend FU-T90-1 (refuse removing the last ADMIN) and accept that an ADMIN can remove ADMIN from themselves, leaving the issue to backend policy. This is the smallest change.
> 2. **Call `GET /accounts/me`.** The brief already rules this out, but it is the clean server-side source for the current account UUID and does not violate the token-claims scan.
> 3. **Update the T30 allowlist.** Add a third permitted token read in `auth/roles.ts` (or a new `auth/currentAccount.ts`) that reads `sub`, with a recorded reason, and update `PERMITTED_TOKEN_READS` and the claim/why assertions in T30's test. This changes a test file not listed in the brief.

Until one of these is chosen, OQ-T90-2 is not implementable without a whole-suite regression.

---

### 2.2 · The shared field makes the step message important

**Issue:** AC1 puts a Remove button beside Assign, both using the same role-name field. The step must make clear that Remove only removes directly-assigned roles, because a template-held role will survive a 204 and still appear in the Roles row.

**Severity:** Low-Medium — copy/UX, not correctness.

**Evidence:**
- OQ-T90-1: "a name held through a template cannot be removed here (measured: 204, still held)."
- OQ-T90-4 proposes the step adds: "A role held through a template stays."

**Recommended brief amendment:**
> Record the exact step key and sentence, and add an AC asserting the step text contains the template warning when removing a role that is also held by template.

---

### 2.3 · The contract only documents `204` for `removeRole`

**Issue:** AC4 maps 404 and 403 to catalogue lines, but `contracts/api/auth.yaml:452-462` lists only a `204` response for `DELETE /admin/accounts/{accountUuid}/roles/{roleName}`. The same mismatch exists for T89 (FU-T89-1).

**Severity:** Medium — less severe than T89 because 404/403 are standard authn/authz, but still a contract gap.

**Evidence:**
- `auth.yaml` lines 452-462: only `204`.
- Generated client `auth.ts` removeRole operation: only `204`.

**Recommended brief amendment:**
> Either document 404 and 403 in `auth.yaml` or record them as empirically measured (FU-T89-1/FU-T90-1 style) before implementation.

---

### 2.4 · Remove must reuse T89's sendability check and refusal line

**Issue:** AC5 says "T89's refusals; plus removing ADMIN from the signed-in account itself". The implementation will naturally call the same `isSendableRoleName` helper, but the brief should make this explicit so the test manifest does not accidentally skip it.

**Severity:** Low.

**Evidence:**
- T89's `UNSENDABLE_ROLE_NAME` and length checks are already tested.
- A Remove-specific path that bypassed the check would send `/`, `%`, etc. to the server.

**Recommended brief amendment:**
> State explicitly that `openRemove()` runs the same `isSendableRoleName` check as `openAssign()` and uses the same refusal line.

---

### 2.5 · Focus return on Cancel must distinguish Assign from Remove

**Issue:** T83 D3 requires Cancel to return focus to the button that opened the step. With two buttons sharing one field, the implementation must record whether Assign or Remove opened the step. The existing `actionButtons` ref maps `ActionName` to button, so adding `removeRole` to the union covers this.

**Severity:** Low — existing pattern handles it.

**Evidence:**
- `AccountLookup.tsx` line 155: `actionButtons = useRef<Partial<Record<ActionName, HTMLButtonElement | null>>>({});`.
- `cancelAction` focuses `actionButtons.current[name]`.

**Recommended brief amendment:**
> No change needed; confirm `removeRole` is added to `ActionName` and `KEYS`/`MESSAGE_ID` so the focus return works.

---

### 2.6 · Census and T56 pin are underspecified

**Issue:** The brief says "client census: `DELETE`, non-reader, streamed; T56: methods gain a second `DELETE` on the existing `…/roles/{roleName}` path". It does not say which file the census row targets or how the T56 pin changes.

**Severity:** Low.

**Evidence:**
- T89 already added the path `/admin/accounts/{accountUuid}/roles/{roleName}` to T56 as a POST.
- The DELETE call will be in `AccountLookup.tsx`.

**Recommended brief amendment:**
> Specify: add a non-reader census row for `AccountLookup.tsx` DELETE `/admin/accounts/{accountUuid}/roles/{roleName}`. Update the T56 pin so `AccountLookup.tsx` now has two DELETEs on that path (or one path with methods `['POST', 'DELETE']`).

---

### 2.7 · Success copy under idempotence

**Issue:** AC3 wants a line "true under idempotence and templates". OQ-T90-4 proposes: "Account {{accountUuid}} no longer holds the role {{roleName}} directly." This is true whether the role was never held, was held directly, or is still held via template. Good.

**Severity:** Low.

**Evidence:**
- Same idempotence reasoning as T89.

**Recommended brief amendment:**
> Pin the exact success key and sentence in the brief.

---

### 2.8 · The self-ADMIN refusal copy uses "you"

**Issue:** OQ-T90-2 proposes: "You cannot remove ADMIN from your own account here." Most of the admin catalogue uses third-person neutral copy naming the account. Using "you" is a departure and may fail a copy-consistency scan.

**Severity:** Low.

**Evidence:**
- T83-T89 action messages name the account, e.g. "Account {{accountUuid}} holds the role {{roleName}}."
- agents.md/L11: every user-facing string is in the catalogue; no rule forbids "you", but consistency is a design choice.

**Recommended brief amendment:**
> Decide and record whether the refusal uses "you" or a neutral form such as "ADMIN cannot be removed from account {{accountUuid}} here."

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T90-3 | Offered wherever Assign is (not on DELETED) | Acceptable if recorded; follows from sharing the field. |
| OQ-T90-4 | Copy for step and success | Needs pinning; the template warning is important. |

---

## 4 · Conclusion

T90 is structurally straightforward: it reuses T89's field, snapshot, step, guard, and re-read, swapping POST for DELETE. The one new requirement — refusing self-ADMIN removal — is the only landmine. The brief's instruction to read `sub` from the access token violates the locked T30 token-claims scan, and there is no other client-side source for the signed-in account UUID.

**Recommended verdict: do not freeze the brief until finding 2.1 is resolved.** Options 2.1(1) (drop the check) or 2.1(2) (call `/accounts/me`) keep the existing test suite intact; option 2.1(3) requires updating a test file not listed in the brief and should be explicitly approved.
