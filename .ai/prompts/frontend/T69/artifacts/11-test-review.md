<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T69 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted client-side |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx` | **25 / 25 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2505 / 2505 passed**, 54 files |
| `python3 -I .ai/prompts/frontend/T69/artifacts/07-mutation-harness.py` | **24 / 24 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite and harness results match the Phase 9 claim exactly.

---

## 1 · What Phase 9 added

Phase 9 added **one regression row** and **revised one explanation**:

| Row | Change | Why |
|---|---|---|
| `TR-T69-25` | MFA files must not reach for `BroadcastChannel`, `SharedWorker`, or `postMessage` | Phase 7 asked whether further keyless surfaces exist; `api/crossTabRenewal.ts` and `api/crossTabSignOut.ts` use `BroadcastChannel`/`postMessage`. The narrow half that belongs to R11 clause 5 is that the MFA files do not use those APIs. |
| `I16` diagnosis | Corrected from "flow sensitivity" to "permitted-hit table / module-name census" | The co-firing suite's failures are accounting scans that move when a mutant changes how many times something is spelled in the tree, not an independent witness of persistence behaviour. |

No tests were added or removed; the new row is covered by an assertion added inside AC9's existing source-scan case.

## 2 · The test manifest

The named suite contains **25 vitest tests** across **15 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| Fixture guard | 1 | Two distinct base64url 43-char fixture sets, uniqueness, confusables |
| AC1 | 4 | No code in `setItem` keys/values, no code sitting in either store, both controls |
| AC2 | 3 | No code passed to `pushState`/`replaceState`, none in `history.state`, control |
| AC3 | 2 | No code in URL path/query/fragment, control |
| AC4 | 2 | No code in `document.cookie`, control |
| AC5 | 3 | No code in `window.name`, no code in `document.title`, control |
| AC6 | 1 | Source scan for `indexedDB`/`openDatabase`/`caches`/`cookieStore` |
| AC7 | 1 | Rendered codes do not survive from a previous enrollment in the same tab |
| AC8 | 1 | T22 allowlist and T26 carve-out unchanged by MFA files |
| AC9 | 2 | MFA files name no storage/cookie/channel API; `stripComments` control |
| AC10 | 1 | Source pin: flow driver asserts every code rendered |
| AC12 | 1 | Header states limits (bundle, `Set-Cookie`, `httpOnly`, jsdom-absent APIs) |
| AC13 | 1 | T22 deferral names this suite, not just a task number |
| AC14 | 1 | Snapshot: no production file calls a clipboard API today |
| AC15 | 1 | Authority pinned to R11 clause 5, with L3 and `package.md:194` recorded |

## 3 · Harness review

### 3.1 All 24 regressions killed

The harness is clean. Key rows:

- `TR-T69-3` — the row the task exists for: value-level storage leak under a permitted key, killed by AC1.
- `TR-T69-4` — `history.state` leak, killed by AC2.
- `TR-T69-5` — URL query-string leak, killed by AC3.
- `TR-T69-7` / `TR-T69-8` — `window.name` / `document.title`, killed by AC5.
- `TR-T69-10` / `TR-T69-11` / `TR-T69-12` — durable-storage APIs, killed by AC6 source scan.
- `TR-T69-13` — clipboard, killed by AC14 snapshot.
- `TR-T69-14` — value sweep reverted to keys-only, killed by AC1's shared `writtenThrough` control.
- `TR-T69-17` / `TR-T69-24` — `stripComments` removed or comment removed, killed by AC9.
- `TR-T69-18` — flow driver stops asserting codes rendered, killed by AC10 source pin.
- `TR-T69-25` — `BroadcastChannel`/`SharedWorker`/`postMessage` in MFA files, killed by AC9.

### 3.2 `TR-T69-9` remains inherited

The module-scope caching row is killed by `auth/signOutClearsMemoryAndEndsSasSession.test.tsx`. The suite honestly records this instead of claiming ownership. AC7's remaining case tests only the rendered outcome: no code from a prior enrollment appears on a fresh mount.

### 3.3 `TR-T69-25` is correctly narrow

The row asserts only that the **MFA production files** do not reach for channel APIs. It does not annex `api/crossTabRenewal.ts` or `api/crossTabSignOut.ts`, whose payloads are T22's concern. The distinction is documented in the suite header as `FU-T69-1`.

### 3.4 The canary is live

`TR-T69-23` confirms the flow-driver's rendered-code assertion is the only thing preventing a vacuous pass. It is killed, so the guard is active.

## 4 · Notable test-design strengths

### 4.1 Negative claims are paired with positive controls

Every runtime sweep (AC1–AC5, AC7) has a control that plants a code and confirms the sweep reports DIRTY. The suite recognises that a leak is invisible by nature and therefore a sweep's value is its ability to report dirty.

### 4.2 Source scans are labelled as text

AC6 and the channel part of AC9 scan production source because jsdom does not provide `indexedDB`, `caches`, `cookieStore`, or `BroadcastChannel`. The cases say so in their titles and comments, avoiding the vacuity trap of a runtime assertion against an undefined API.

### 4.3 The fixture guard is load-bearing

The top-level `it('uses two distinct sets of fixtures shaped like real recovery codes')` asserts length, charset, and distinctness. Several cases and rows depend on these properties.

### 4.4 Authority and limits are pinned

AC15 prevents the suite from silently enforcing L3 instead of R11 clause 5. AC12 prevents a green page from being read as proof against bundle leaks, `Set-Cookie`, `httpOnly`, and the three jsdom-absent APIs.

### 4.5 Predecessor-remainder pin is scoped

AC8 slices only the `PERMITTED_WRITERS` table in T26, not the whole file. This avoids the false positive that scuttled the first draft of the pin.

## 5 · Open questions acknowledged but not resolved

Phase 9 noted three questions that Phase 8 did not engage:

1. **Whether AC7 should exist at all** now that it cites another suite for the module-scope surface. It remains as the narrow rendered-outcome claim it can honestly make.
2. **Whether AC14 is the right instrument** when it is designed to fail on a planned T70 change. The current design records today's absence as a snapshot; T70 will narrow it when it adds copy-to-clipboard behind an acknowledgement gate.
3. **T67 `F6`** (`WWW-Authenticate` not CORS-safelisted) remains carried unexamined across reviews.

None of these are blockers for T69. They are recorded for future tasks.

## 6 · Conclusion

T69's suite is a strong example of how to test a negative claim without decoration. It identifies the surfaces no existing suite covered, builds instruments for them, controls those instruments, and honestly records what it cannot measure. Phase 9 added the cross-tab channel scan for MFA files, corrected the explanation of co-firing attribution, and left the suite green.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 25 / 25 |
| **Whole suite** | 2505 / 2505 |
| **Harness** | 24 / 24 regressions killed, 1 canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
