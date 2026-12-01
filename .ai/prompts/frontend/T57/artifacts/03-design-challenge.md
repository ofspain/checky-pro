<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T57 · Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Spec section** | Phase 1 — Auth & account: registration and reset |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim from `spec/frontend/tasks.md`, task 57):**
> **No client breach lookup.** The SPA does not consult a breach service; it submits the password only to the server. Verifies `noClientSideBreachLookup`. Cites R17.

---

## Findings

### 1 · `OQ-T57-1` is a real decision, not a default
· **Issue:** The brief states *"Default taken: extend it with `EventSource`, `WebSocket` and `sendBeacon`"*. A design challenge cannot let a shared-lint-config change default through.
· **Severity:** **High**
· **Evidence:**
  - `.oxlintrc.json` currently bans only `fetch` and `XMLHttpRequest` as globals and on seven window objects.
  - `lintRejectsHandWrittenBackendFetch.test.ts:215-233` asserts the ban list is exactly `['XMLHttpRequest', 'fetch']` and the seven window-property pairs.
  - R59's notification stream is the natural `EventSource` consumer (`design.md` L6).
· **Why it matters:** Extending the ban changes a shared config and breaks a test outside this task. If the freeze declines, AC5 survives as a scan only. The brief must present this as a required Phase 4 decision, not a default.
· **Recommended brief amendment:** Replace "Default taken" with "Decision required: extend the lint ban (yes/no)". If yes, list the exact config changes and the `lintRejectsHandWrittenBackendFetch` test update as required modifications.

### 2 · The `Image` channel may be under-defended
· **Issue:** The brief leaves `new Image().src` to the source scan because an image element is ordinary UI. But the threat is the `Image` *constructor*, not the `<img>` element.
· **Severity:** **Medium**
· **Evidence:**
  - AC5 lists `new Image` as an alternative transport.
  - The brief says an image element is ordinary UI and a blanket ban would be false.
· **Why it matters:** A breach lookup could exfiltrate a hashed password prefix via `new Image().src = 'https://pwnedpasswords.com/range/' + prefix`. A source scan for `new Image` can catch this, but the reasoning in the brief conflates the element with the constructor. The lint ban could target `Image` as a global without banning the JSX element.
· **Recommended brief amendment:** Clarify that the scan targets `new Image(`, not `<img`. Optionally extend the lint ban to the `Image` global as well, with a comment distinguishing it from JSX `<img>`.

### 3 · AC6/AC7's generated-client allowlist needs a concrete extraction plan
· **Issue:** The brief recommends deriving the path allowlist from the generated client rather than writing it down, but does not say how.
· **Severity:** **Medium**
· **Evidence:**
  - `libs/ts/api-client/src/generated/auth.ts:6-120` exposes `paths` as a TypeScript interface with string literal keys.
  - The three password endpoints are `/accounts`, `/accounts/password-reset`, and `/accounts/me/password`.
· **Why it matters:** "Derive from the generated client" is a good principle, but without a mechanism it is not actionable. Options: (a) read the generated file as text and parse the path strings, (b) use a TypeScript type query, (c) import a runtime path set that does not exist. Each has trade-offs in fragility and type-safety.
· **Recommended brief amendment:** Choose and document the extraction mechanism. A text scan of `generated/auth.ts` for quoted path literals is the most testable; a type query is the most type-safe but harder to assert in a test.

### 4 · The three chosen password flows may omit a relevant path
· **Issue:** AC6/AC7 name registration, reset confirmation, and change password. The resend-verification flow also accepts input but has no password field.
· **Severity:** **Low**
· **Evidence:**
  - `RegisterScreen.tsx` uses `/accounts`.
  - `PasswordResetScreen.tsx` uses `/accounts/password-reset`.
  - `ChangePasswordScreen.tsx` uses `/accounts/me/password`.
  - `ResendVerificationScreen.tsx` uses `/accounts/resend-verification` but no password.
· **Why it matters:** The task is about ensuring the password reaches only its own endpoint. Since resend-verification has no password, it is out of scope. The brief should state this explicitly so a reader does not wonder why it is missing.
· **Recommended brief amendment:** Add a sentence confirming resend-verification is excluded because it has no password field.

### 5 · TR103 may not compile or may be artificial
· **Issue:** TR103 mutates `pkce.ts` to hand a password to `subtle.digest`. But `pkce.ts` has no password variable in scope.
· **Severity:** **Medium**
· **Evidence:** `frontend/src/auth/pkce.ts:95-102` defines `deriveCodeChallenge(verifier: string)`, which validates the input as a code verifier before hashing.
· **Why it matters:** A mutant that calls `subtle.digest('SHA-256', new TextEncoder().encode('somePassword'))` is artificial — it introduces a string literal that the source scan would catch as a violation, but it does not represent a realistic code path. The row's purpose (proving the scan reads the call shape) is valid, but the mutant itself may be trivial.
· **Recommended brief amendment:** State that TR103 is a source-scan control, not a behavioural row, and that the "password" will be a planted string literal. Ensure the scan asserts the argument expression references the verifier parameter, not just that the function name is `deriveCodeChallenge`.

### 6 · TR104 and TR105 mutate production code for a test-only task
· **Issue:** The brief plans to add breach lookups to `ChangePasswordScreen` (TR104 via `sendBeacon`, TR105 via `new Image`). This temporarily changes production code.
· **Severity:** **Low**
· **Evidence:** The brief explicitly says *"No production code"* and *"If a screen changes, something has gone wrong."* Yet TR104/TR105 are planned mutants that do exactly that.
· **Why it matters:** This is not a contradiction in the design — mutation testing necessarily mutates code temporarily — but the brief should be clearer that these rows are temporary mutants, not proposed production changes. The emphatic "no production code" line could be misread as ruling out such mutants.
· **Recommended brief amendment:** Rephrase: *"No production code changes are committed. Temporary mutants in the harness may touch screens."*

### 7 · AC8's coupling to `lintRejectsHandWrittenBackendFetch` is healthy but brittle
· **Issue:** AC8 requires the T57 suite to cite the owning assertion in `lintRejectsHandWrittenBackendFetch` so a rename breaks this suite.
· **Severity:** **Low**
· **Evidence:** T173's pattern of attribution pins is used elsewhere. The brief wants to reuse it here.
· **Why it matters:** This coupling is good for preventing duplicate instruments, but it means T57's suite fails if the lint test's assertion text changes for unrelated reasons. The brief should note that this is intentional.
· **Recommended brief amendment:** None required; the brief already captures this. Flag it as a positive rather than an issue.

### 8 · The canary is correctly identified as load-bearing
· **Severity:** **Positive**
· **Evidence:** The brief states the canary disables the recorder so AC6/AC7 see nothing, and it must kill every behavioural case.
· **Assessment:** This is the right design. A negative assertion over an empty recorded list is vacuous without this canary.
· **Recommendation:** None.

### 9 · AC1's lower bound (TR101) is necessary and well-placed
· **Severity:** **Positive**
· **Evidence:** A scan that asserts "exactly one caller of `subtle.digest`" would still pass if `pkce.ts` stopped calling it and no other file picked it up — it would report zero callers, not "exactly one". TR101 removes the call and asserts the scan fails.
· **Assessment:** This is the lower-bound instrument that makes AC1 load-bearing.
· **Recommendation:** None.

### 10 · The behavioural recorder must avoid intercepting the generated client itself
· **Issue:** AC6/AC7 plan to stub `fetch` globally and record all requests. The generated client may make internal `fetch` calls that are not the three password flows.
· **Severity:** **Medium**
· **Evidence:** The three flows are driven separately, and the recorder captures everything during each flow.
· **Why it matters:** If a flow triggers multiple requests (e.g., a 401 renewal attempt via the session boundary), those requests will appear in the recording. The allowlist assertion must account for them or the test will fail on legitimate traffic.
· **Recommended brief amendment:** Clarify whether the recorder captures all requests across the whole flow (including renewal) and whether the allowlist accepts any generated-client path, not just the three password endpoints.

---

## Summary

The brief correctly identifies T57 as a test-only, negative-security task and correctly weights AC6/AC7 as the only behavioural claims. Its main weaknesses are:

1. **OQ-T57-1 is presented as a default rather than a required decision** (finding 1, high severity).
2. **The `Image` channel reasoning conflates element and constructor** (finding 2, medium severity).
3. **AC6/AC7's generated-client allowlist lacks a concrete extraction mechanism** (finding 3, medium severity).
4. **TR103's mutant may be artificial** (finding 5, medium severity).
5. **The recorder must handle legitimate multi-request flows** (finding 10, medium severity).

Positive aspects are the canary design (finding 8) and AC1's lower bound (finding 9). Minor clarifications are needed around excluding resend-verification (finding 4) and distinguishing temporary mutants from production changes (finding 6).

**Phase 3 complete.** No production or test code changed.
