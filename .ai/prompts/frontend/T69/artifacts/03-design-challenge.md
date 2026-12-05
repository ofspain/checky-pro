<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T69 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted client-side |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: proving a negative without decoration

T69's subject — that recovery codes must not persist client-side — is already true in the current implementation. The risk is not that production code leaks codes; it is that a test suite called `recoveryCodesNeverPersistedClientSide` re-asserts what T22 and T26 already assert and therefore passes forever without protecting anything new.

The challenge is to find the surfaces T68's flow-level AC8 did not sweep and to build instruments that fail if any of them ever carries a recovery code.

## 2 · Is there really no production change?

### 2.1 Phase 2's conclusion

`MfaEnrollmentScreen.tsx` and `RecoveryCodeList.tsx` already use no storage API. The codes live in one `useState` and are rendered. The server persists only SHA-256 hashes. No production code change is needed.

### 2.2 Challenge: verify it before freezing it

The conclusion must be checked by the suite itself, not assumed. Phase 3 accepts the conclusion as the working hypothesis but requires the suite to include a source scan that fails if any persistence API appears in the MFA files. If the scan finds a call, the hypothesis is wrong and the freeze must change.

### 2.3 Verdict

Accept the no-production-change conclusion, contingent on the source scan confirming it.

## 3 · Where the suite lives

### 3.1 Option A — `frontend/src/features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx`

**Pros:** Sits beside the other MFA suites, easy to find.

**Cons:** The task is a package sweep, not a screen test. Putting it in `features/mfa/` implies it is about the MFA screen, which understates its scope.

### 3.2 Option B — `frontend/src/auth/recoveryCodesNeverPersistedClientSide.test.tsx`

**Pros:** Mirrors `tokensAreNeverWrittenToAnyStorage.test.tsx`, which is already a package sweep for tokens. The subject — what secrets may not be written where — is an auth concern.

**Cons:** Recovery codes are MFA-specific; a reader might not look in `auth/` for them.

### 3.3 Verdict

**Option B is preferred.** The task is a package-wide persistence rule, and `auth/` is where the existing cross-cutting persistence sweep lives. The suite header will say it is the sweep that T68's AC8 did not do.

## 4 · The value-level sweep: the right instrument

### 4.1 What exists today

T26's `expectNoKeyOutsideInventory` filters `writtenKeys()` and `removedKeys()`. T22's allowlist governs which file may call which method. Neither checks the *value* written under a permitted key.

### 4.2 The gap

A permitted key such as a return target could carry a recovery code in its value. T26 would pass because the key is allowed; T22 would pass because the writer is sanctioned; T68 would pass because the write happens outside its flow. T69 must sweep the values.

### 4.3 How to sweep

During the MFA enrollment flow:

1. Spy on `Storage.prototype.setItem` and `Storage.prototype.removeItem`.
2. For every `setItem` call, check that neither the key nor the value contains any recovery code.
3. After the flow completes, read the full contents of `localStorage` and `sessionStorage` and check them too.
4. Plant a sentinel: write a recovery code to storage from the test and assert the sweep would have caught it.

This belongs in T69 because the *secret* is T69's subject. T26 owns the store's key inventory; T69 owns whether any value in the store is a recovery code.

## 5 · Surfaces to cover

### 5.1 Runtime-spied surfaces

These APIs exist in jsdom and can be checked behaviourally:

- `localStorage.setItem` / `localStorage.getItem` / full `localStorage` contents
- `sessionStorage.setItem` / `sessionStorage.getItem` / full `sessionStorage` contents
- `document.cookie`
- `console.*` (recovery codes must not be logged)
- `history.pushState` / `history.replaceState` (D4)
- `window.name`
- `document.title`
- router location state

### 5.2 Source-scanned surfaces

These APIs do not exist in jsdom, so a runtime assertion would pass for the wrong reason:

- `indexedDB` (any open call)
- `caches` (any Cache Storage access)
- `cookieStore` (Cookie Store API)
- `navigator.clipboard.writeText` (D8)

The source scan asserts no production file under `frontend/src` names these APIs in the context of recovery codes. The scan should be written as text, labelled as such, and not disguised as a runtime check.

### 5.3 The URL

The router location must be swept. T24 owns the post-login destination, but T69 owns what secret material may travel. A recovery code in `history.state` or router state is a persistence leak that uses a routing API. The sweep should include `history.state` and `routerNavigateState`, with a control that proves the sweep reads them.

## 6 · Driving the flow

### 6.1 Reuse T68's helpers

The test should mount the real route table at `account/mfa`, confirm the enrollment with a 200 carrying recovery codes, and then sweep. Using the real route table ensures the flow is exercised as a visitor would experience it.

### 6.2 Begin call behaviour

T68's suite already handles the begin call. T69 can use a similar transport helper that always answers begin with the provisioning URI and confirm with the recovery codes.

### 6.3 Multiple fixtures

Use at least two recovery-code fixtures, distinct from each other, so a sweep that hard-codes one constant does not pass.

## 7 · The clipboard boundary

### 7.1 Deferral to T70

`FU-T68-1` defers copy-to-clipboard to T70. The clipboard is a persistence surface outside the page, so T69 forbidding it would annex T70's decision space.

### 7.2 Pinned boundary

T69 should assert that no production file today calls `navigator.clipboard.writeText` or `clipboard.write`. This is not a ban; it is a snapshot that T70 will narrow when it decides whether to add copy-to-clipboard. The assertion is labelled as a boundary, not a requirement.

## 8 · Design decisions

| # | Decision | Rationale |
|---|---|---|
| D1 | No production code change | Current implementation already uses no persistence API |
| D2 | Suite lives in `auth/` | Package-wide sweep, mirrors `tokensAreNeverWrittenToAnyStorage` |
| D3 | Value-level sweep is primary | Existing sweeps check keys/writers, not values |
| D4 | `history.state` belongs to T69 | It is a persistence surface for secrets, not a routing decision |
| D5 | `indexedDB`, `caches`, `cookieStore` are source-scanned only | They do not exist in jsdom; runtime assertions would be vacuous |
| D6 | Every sweep has a control | Proves the instrument reads the surface |
| D7 | Clipboard is pinned, not forbidden | Defers the decision to T70 |
| D8 | Reuse T68's fixture shape | 43-character base64url with confusables |

## 9 · Files

### Create

| Path | What |
|---|---|
| `frontend/src/auth/recoveryCodesNeverPersistedClientSide.test.tsx` | The named suite. Package-wide sweep with runtime and source instruments. |

### Modify

| Path | Change |
|---|---|
| `frontend/src/auth/tokensAreNeverWrittenToAnyStorage.test.tsx` | Update the prose deferral of recovery codes from "(69)" prose to an asserted cross-reference, if the suite can do so without duplicating T69. |

### Do not modify

- `frontend/src/features/mfa/MfaEnrollmentScreen.tsx`
- `frontend/src/app/ui/RecoveryCodeList.tsx`
- `frontend/src/i18n/catalogue.ts`
- `spec/**`

## 10 · Acceptance criteria shape

1. Mount the real route table at `account/mfa` and complete enrollment; no recovery code appears in any `Storage.prototype.setItem` argument or store contents.
2. Plant a recovery code via `setItem`; assert the sweep would fail.
3. No recovery code in `document.cookie`, `window.name`, `document.title`, `history.state`, router state, or `console.*` output.
4. Source scan: no `localStorage`, `sessionStorage`, `indexedDB`, `caches`, `cookieStore`, `document.cookie`, `navigator.clipboard` in the MFA production files.
5. Source scan: no persistence-API name anywhere in `frontend/src` that is added by this task.
6. `history.pushState`/`replaceState` are spied during the flow.
7. The suite header states the deferral to T70 for clipboard.
8. The suite header states the no-production-change conclusion and the surfaces it cannot cover (bundle, `Set-Cookie`, `httpOnly`).

## 11 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Suite passes vacuously because no flow runs | Use real route table and assert codes rendered |
| Value sweep misses a permitted-key leak | Check both keys and values; use multiple fixtures |
| jsdom absence makes a surface pass for wrong reason | Source-scan that surface and label it as text |
| Clipboard assertion annexes T70 | Frame as snapshot, not ban |
| Source scan false-positives on comments | Strip comments before scanning |

## 12 · Open questions revisited

1. **Value-level sweep location?** In T69; the secret is T69's subject, the store key inventory is T26's.
2. **`history.state` ownership?** T69; it is secret persistence using a routing API.
3. **`caches`/`cookieStore` scan ownership?** T69 adds the first source scan; task 116 owns the runtime.
4. **No-production-change in Phase 2?** Acceptable, but the source scan must confirm it.
5. **Clipboard boundary?** T69 asserts current absence; T70 decides whether to add it.

## 13 · Recommended implementation plan

1. Create `frontend/src/auth/recoveryCodesNeverPersistedClientSide.test.tsx`.
2. Implement the MFA flow helper (begin + confirm with recovery codes).
3. Implement runtime sweeps with controls.
4. Implement source scans with comments stripped.
5. Run the suite, then the whole suite, then the harness.
6. Update T22's deferral prose only if it improves cross-referencing without duplication.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
