<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T81 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T81 — Admin area hidden from other roles (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminAreaHiddenFromOtherRoles.test.tsx` | **15 / 15 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2801 / 2801 passed**, 65 files |
| `python3 -I .ai/prompts/frontend/T81/artifacts/07-mutation-harness.py` | **22 / 22 regressions killed**, 1 canary killed, **2 predicted survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It re-ran the harness, hunted for vacuity, and recorded six observations.

### 2.1 Items recorded

| Item | Verdict |
|---|---|
| `expectNoTrace`'s link/href checks run over an empty set on home for refused visitors | True, but the text check (`/admin/i`) bites on its own; AC1 is the probe that makes `adminLinks` non-empty for allowed roles |
| "Never mounts" passing because observer saw nothing | Covered — AC2 asserts the observer recorded the home heading first; TR-T81-17 kills it |
| AC3 malformed table unreadable for unrelated reason | Covered — CONTROL shows readable twins decode; TR-T81-6 kills it |
| AC3 encoding fixture not exercising `-`, `_`, padding | It asserts all three; TR-T81-8 kills it; padding survives by design (TR-T81-10) |
| AC4 passing because navigation never happened | Covered — asserts new pathname before absence; TR-T81-13 kills it |
| Console spy too narrow | Spies every console function (>15); caught React act warning |

### 2.2 Why no suite change was needed

None of the observations expose a falsifiable gap. The existing cases already prevent the only dangerous behaviours.

## 3 · The test manifest

The named suite contains **15 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | ADMIN/COMPLIANCE see one banner link to `/app/admin`; following it renders `AdminScreen` with focused heading; direct arrival works |
| AC2 | 2 | Refused roles see no link and no "admin" text/href; `/app/admin` redirects home with `REPLACE`; admin screen never mounts |
| AC3 | 4 | Malformed tokens decode to `[]` without throwing; control shows readable twins; UTF-8/base64url fixture exercises `-`, `_`, no padding |
| AC4 | 2 | Area withdrawn after ADMIN → USER; area offered after USER → COMPLIANCE |
| AC5 | 3 | Source scan for no module-scope mutable state, storage, console, cookie/postMessage; runtime spy over all arrivals; exact role matching |
| AC6 | 2 | Catalogue keys rendered through `t()`; no literal copy in source; task recorded in `tasks.md` |

## 4 · Harness review

### 4.1 22 of 22 regressions killed

Phase 10's run is clean. Row families:

- **Gate (TR-T81-2 to -6):** wrong roles admitted, right roles refused, malformed token throws or mis-decodes.
- **Banner link (TR-T81-1, -3, -20, -21, -23):** link missing, link outside banner, wrong word, explanation missing.
- **Route redirect (TR-T81-14, -15, -17, -18):** relative redirect, push instead of replace, screen mounts then redirects, route admits everyone.
- **Link/route consistency (TR-T81-19):** link offered to everyone while route guards.
- **Subscription (TR-T81-13):** hook does not subscribe to location.
- **Screen (TR-T81-22):** focus not moved to admin heading.
- **Persistence (TR-T81-24, -25):** decoded roles logged or stored.
- **UTF-8 step (TR-T81-8, -9):** no UTF-8 decode; predicted inherited, killed by source pins.

### 4.2 Two predicted survivors

| Row | What it tests | Verdict |
|---|---|---|
| TR-T81-10 | Padding before `atob` | `atob` tolerates well-formed unpadded input; padding line is defensive. Survives as expected. |
| TR-T81-16 | Relative link `to={ADMIN_PATH}` | Resolves correctly only because the layout route is pathless. The freeze chose the absolute `` `/${ADMIN_PATH}` `` as tree convention. Survives as expected. |

Both are documented design choices, not hidden holes.

### 4.3 The canary is live

TR-T81-1 makes the admin area invisible to everyone. AC1 fails, proving the instrument is not inert.

### 4.4 No broken rows and no disagreements

The harness reports 0 broken and 0 disagreements. Every row's outcome matches its prediction.

## 5 · Notable test-design strengths

### 5.1 `expectNoTrace` is honest about its probes

The helper comments that the link/href checks are empty on home for refused visitors, so the text check is the real guard. AC1 simultaneously validates that the same selector finds exactly one link for allowed roles.

### 5.2 MutationObserver proves "never mounts"

AC2 records every `<h1>` added to the document. A screen rendered and then swapped for a redirect would leave a record; TR-T81-17 is killed only by this case.

### 5.3 AC3 has a CONTROL

The malformed-token case is paired with a control that shows the hand-built payload decodes when complete and that strings beside non-strings are kept. This prevents the case from being vacuous.

### 5.4 AC4 asserts the navigation before the absence

The test checks the new pathname is `/app/account/sessions` before asserting no admin trace. This ensures the navigation actually happened.

### 5.5 AC5 spies every console function

The spy set is asserted to have more than 15 members, so narrowing the set would fail.

## 6 · Limitations honestly recorded

- **TR-T81-10 and TR-T81-16 are predicted survivors.** They document defensive code and a path convention, respectively.
- **Token can be stale between navigations.** `useCanSeeAdminArea` re-reads on route change; a renewal without navigation could leave the banner stale. The frozen brief records this as D6.
- **OQ-T78-2 is closed.** The login-challenge flake that affected earlier harness runs was fixed in `aebcbf46`; pending more whole-suite runs without a sighting.

## 7 · Conclusion

T81's suite is rigorous and fully audited. Every killable regression is killed, the predicted survivors are documented conventions, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 15 / 15 |
| **Whole suite** | 2801 / 2801 |
| **Harness (independent run)** | 22 / 22 regressions killed, canary killed, 2 predicted survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
