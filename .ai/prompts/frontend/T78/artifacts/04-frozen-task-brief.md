<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T78 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-12).

| | |
|---|---|
| **Task** | T78 — List never shows a secret (R25) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 1 · Phase 3 (Kimi), item by item

| # | Kimi | Decision | Reason |
|---|---|---|---|
| 1 | Shared suite, a T78 `describe` | ACCEPTED | — |
| 2 | `prefixForDisplay`: truncate at the first `.` | **ACCEPTED** | Measured prefixes are `ck_live_` + 24 alphanumerics (T77 fixture pin), so no well-formed prefix holds a `.` and T77's byte-for-byte cases are unaffected |
| 3 | AC1, AC2, AC3, AC4, AC6 as designed | ACCEPTED | — |
| 4 | **AC5: a 500 carrying a key-shaped value** | **REFINED** | T77's failure case already proves no server text reaches the screen for a 500 (QXJZ needle), by the same mechanism; a second 500 would duplicate it. The **distinct** case is a `200` whose body is a single **`ApiKeyCreated`-shaped object** (a routing regression that returns a create response to a list read): it is not an array, so it must be `listFailure`, and its `plaintextKey` must appear nowhere |
| 5 | **Risk row 4: "Source scan limits reads to `key.prefix`; the guard is the only consumer"** | **REJECTED, factually wrong** | The scan **de-duplicates** field names (`…filter((f, i, a) => a.indexOf(f) === i)`, suite `:320`), so a second, unguarded `{key.prefix}` passes it. The guard's only enforcement is **behavioural** (AC4). The harness will carry that row |
| 6 | AC6 checks `location.href` | ACCEPTED, **widened** | The URL *and* the router's history entries' state; and every console method, not four |

## 2 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `prefixForDisplay(prefix)`: `prefix.slice(0, prefix.indexOf('.'))` when a `.` exists, else `prefix`. Module-scope pure function; the only render of `key.prefix` goes through it |
| **D2** | The needle for every secret check is the **secret half** (text after the `.`), and every negative is preceded by a positive that the relevant surface rendered (outcome reached) |
| **D3** | No state, no primitive, no catalogue word |
| **D4** | **Not guarded, recorded:** a credential in `name` (user-chosen text, cannot be told from a name), or in a timestamp field (shown as given if unparseable, by T77 D2) |

## 3 · Frozen acceptance criteria

| AC | Criterion |
|---|---|
| **AC1** | Create `<handle>.<secret>` → acknowledge → Done → refreshed list holds the new key: `<handle>` is listed; `<secret>` is in no text or attribute |
| **AC2** | While the key is shown: `<secret>` occurs **exactly once** in the screen text, inside the key view; the list (`ul[aria-label]`) is on screen and contains neither `<secret>` nor the whole plaintext; no attribute holds `<secret>` |
| **AC3** | Extras under `plaintextKey`, `secret`, `key`, `token`, `apiKey`, `secretHash`, a nested object and an array, all carrying one sentinel: in no text or attribute |
| **AC4** | `prefix: '<handle>.<secret>'` renders exactly `<handle>`; `<secret>` in no text or attribute; a prefix with no `.` renders unchanged (T77 AC1, cited) |
| **AC5** | A `200` whose body is an `ApiKeyCreated` object: `listFailure`, and its `plaintextKey` (both halves) in no text or attribute |
| **AC6** | After create → dismiss → refresh with extras: no `<secret>` and no sentinel in storage, URL, history state or any console call |

## 4 · Files

**Modify:** `ApiKeysScreen.tsx` (D1), the shared suite (a T78 `describe`). **Not:** T77's cases, `spec/**`,
`contracts/**`, `services/**`, the T74-T76 suites.
