<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T74 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA shows fixed copy (R24) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx` | **19 / 19 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2697 / 2697 passed**, 59 files |
| `git diff --stat HEAD -- frontend/src ':!*.test.tsx'` | Shows `app/routes.tsx`, `app/ui/TextField.tsx`, `app/ui/index.ts`, `features/api-keys/ApiKeysScreen.tsx`, `i18n/catalogue.ts` — all expected production changes |
| `python3 -I .ai/prompts/frontend/T74/artifacts/07-mutation-harness.py` | **28 / 28 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

---

## 2 · Executive verdict

**The implementation and suite are sound.** T74 adds the first API-key screen, a new `TextField` primitive, and a route, all while respecting the constraint that the SPA cannot know why the server refused. The 403 copy states a requirement rather than a cause, the 201 body is streamed rather than parsed, and every failure arm is honest about what it can and cannot fix. The harness is clean.

I have two minor observations, both about coverage that other suites should own rather than defects in T74.

---

## 3 · What the implementation gets right

### 3.1 The 403 copy is a requirement, not a cause

The measured server answer is the same 403 for three different account states (USER with MFA, USER without, MERCHANT without MFA). The screen branches on status alone and renders fixed copy that says what API keys require. AC4's `CLAIMED_CAUSE` regex is sentinel-probed with six shapes and then applied to the rendered text and every `apiKeys.*` catalogue value.

### 3.2 The 201 body is not read

The `POST /api-keys` call uses `parseAs: 'stream'`. AC6 source-pins that the screen never names `plaintextKey` and never destructures `data` or `error` from the response. The behavioural half searches the DOM, attributes, storage, URL and console for the fixture key. Both halves are needed: TR-T74-16 writes the body to `sessionStorage` without naming `plaintextKey` in source, so only the behavioural search catches it.

### 3.3 Length is counted the way the server counts it

The local refusal uses `name.length > 100` (UTF-16 units) and the test verifies with 100 `a`s, 101 `a`s and sixty two-unit emoji. The name is sent as typed, including padding, because the server keeps it.

### 3.4 Double-submit is guarded by a ref

A second `POST /api-keys` while one is in flight would create a second key. The guard is a ref, not the `status` render value, for the reason T71/T72 established.

### 3.5 The new primitive follows the layer's rules

`TextField` is a separate file with `type="text"` set inside, matching `EmailField` and `PasswordField`. A `type` prop would have violated rule 2. The suite's AC1 asserts the label is associated with the control via `htmlFor`/`id`.

### 3.6 Cross-cutting updates are in place

- `API_KEYS_PATH` is a constant and is in `AUTHENTICATED_ROUTE_PATHS` at index 4.
- The screen is attached behind the session gate.
- `TextField` is exported from `app/ui`.
- T75–T77 are cited by verification name and checked against `tasks.md`.

---

## 4 · Observations the self-review did not surface

### 4.1 AC1 does not assert `TextField` is the only field primitive used

The primitives-only scan checks for lowercase JSX tags, which is the established instrument. It does not specifically assert that the name field is rendered by the new `TextField` primitive. A mutant that replaced `TextField` with a raw `<input>` would be caught by the lowercase-tag scan, so this is not a hole — but a more specific pin (`from '../../app/ui'` plus `TextField` usage) would make the intent explicit. Not a required change.

### 4.2 The primitives census does not own `htmlFor`/`id` association

Phase 7 notes `FU-T74-2`: no shared suite checks that a field's label is associated with its control. T74's AC1 checks it for `TextField`, and the MFA suites check it for their fields, but the ownership is scattered. This is correctly recorded as a follow-up for the primitives suite, not a T74 defect.

### 4.3 AC7's key-usage scan depends on `t('apiKeys.x')` literal shape

The regex `/t\('apiKeys\.([A-Za-z]+)'\)/g` extracts keys used in the screen. It will miss a key chosen with `t(cond ? 'apiKeys.a' : 'apiKeys.b')`, but AC7 separately asserts the code does not use conditional `t()` arguments. The two together are sound.

---

## 5 · Per-acceptance-criteria assessment

| AC | Assessment |
|---|---|
| AC1 — screen and route | Strong. Heading, labelled field, submit; route constant; session gate; primitives only. |
| AC2 — request shape | Strong. Name as typed; blank/whitespace refused locally; 100-unit limit; double-submit blocked. |
| AC3 — 403 copy | Strong. Announced in live region; link to MFA; byte-identical across title variants; no body still works. |
| AC4 — no cause claimed | Strong. Sentinel-probed cause scan; applied to rendered text and catalogue. |
| AC5 — other failures | Strong. 400/409/500/transport show generic line; no enrollment link; no "try again"; no server string or UUID. |
| AC6 — 201 hides key | Strong. Form gone; key absent from DOM, attributes, storage, URL, console; source scan for `plaintextKey`; streamed parse. |
| AC7 — catalogue and citations | Strong. Bidirectional key scan; T75/T76/T77 and T74 cited in `tasks.md`. |

---

## 6 · Conclusion

T74's implementation satisfies R24 and the frozen brief. The suite is thorough, the harness is clean, and the cross-cutting changes are consistent with the project's conventions. The two follow-ups (`FU-T74-1`, `FU-T74-2`) belong to other suites and do not block this task. No production or test code was modified during this review.

**Recommended next step: proceed to Phase 9 review resolution if any, or close the task.**

---

| | |
|---|---|
| **Named suite** | 19 / 19 |
| **Whole suite** | 2697 / 2697 |
| **Harness (Phase 7 reported)** | 28 / 28 killed, canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Test code changed by this review** | None |
