<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T78 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T78 — API-key list never shows a secret (R25) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` | **26 / 26 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2759 / 2759 passed**, 62 files |
| `python3 -I .ai/prompts/frontend/T78/artifacts/07-mutation-harness.py` | **15 / 15 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

Phase 10 made **one suite change**: AC6 now spies **every function-valued member of `console`**, not a fixed list of six names. Two new harness rows (TR-T78-15 and TR-T78-16) were added to kill the gap.

### 2.1 The gap

| Row | Before fix | After fix |
|---|---|---|
| TR-T78-15 (`console.table`) | Killed/own, but only because Node routes `table` through `log` | Still killed/own |
| TR-T78-16 (`console.dir`) | **Killed/inherited only** — T78's AC6 missed it; only the tree-wide console ban caught it | **Killed/own** — the suite now spies `dir` directly |

The fix also adds two probes: the method count must be greater than 15, and `dir` must be among the spied methods. This prevents the set from silently shrinking.

### 2.2 Other vacuity checks

Phase 10 confirmed:
- Every negative follows a positive that the relevant surface rendered.
- The fixture pin proves the handle does not contain the secret half.
- `window.history.state` is inert under the memory router; the router's `location.state` is the live surface.

No other suite changes were needed.

## 3 · The test manifest

The shared suite now contains **26 vitest tests** across the T77 and T78 describes:

| Task | AC | Tests | Coverage quality |
|---|---|---|---|
| T77 | Fixture shape | 1 | Pins measured contract shape |
| T77 | AC1 | 3 | Labelled list, seven fields in order, byte-for-byte name/prefix |
| T77 | AC2 | 3 | Exact `<time dateTime>`, formatted text, three null words, unparseable survival |
| T77 | AC3 | 1 | Scopes in order; empty renders `noScopes` |
| T77 | AC4 | 2 | No `keyUuid`/secrets in text/attributes; source scan bans spread/iteration |
| T77 | AC5 | 3 | Loading announced; empty list; 500/unparseable/non-array/transport failure |
| T77 | AC6 | 1 | Revoked key stays listed |
| T77 | AC7 | 3 | Refresh on dismiss; no GET while key shown; latest-wins success/failure |
| T78 | Fixture pin | 1 | Handle is listed prefix; secret half is separate and long |
| T78 | AC1 | 1 | After dismiss, new key listed by handle; secret half absent |
| T78 | AC2 | 1 | While key shown, secret half occurs exactly once (key view), not in list/attributes |
| T78 | AC3 | 1 | Eight extras (named, nested, array) not rendered |
| T78 | AC4 | 1 | Malformed `prefix: handle.secret` renders `handle` only |
| T78 | AC5 | 1 | Create-shaped body returned to list read → `listFailure`, no leak |
| T78 | AC6 | 1 | No secret half or extras in storage, URL, history state or any console call |
| Shared | AC8 | 2 | Catalogue keys rendered; T77/T78 citation in `tasks.md` |

## 4 · Harness review

### 4.1 15 of 15 regressions killed

Phase 10's run is clean. Row families:

- **Guard bypasses (TR-T78-2 to -5):** raw prefix, wrong cut point, blank well-formed prefix, second unguarded render.
- **Created key secret half (TR-T78-6, -7):** shown beside the key, kept after dismiss.
- **Extras (TR-T78-8, -9):** nested object, named `token`.
- **Create response mis-routed (TR-T78-10):** failure arm puts plaintext into the name field.
- **Persistence surfaces (TR-T78-11 to -16):** log, store, history state, URL query string, `console.table`, `console.dir`.

### 4.2 The Phase 10 fix closes the `console.dir` gap

TR-T78-16 was the only row that escaped T78's own suite before the fix. After the fix, it is killed by AC6. The count probe (`> 15`) and the `dir` inclusion probe make the regression impossible to reintroduce silently.

### 4.3 The canary is live

TR-T78-1 makes the key view never render. AC1 and AC2 both fail, proving the instrument is not inert.

### 4.4 No survivors and no broken rows

The harness reports 0 survivors and 0 broken. All disagreements are none.

## 5 · Notable test-design strengths

### 5.1 Positives before negatives

Every AC that asserts absence first proves the relevant surface was rendered: the list is on screen, the key view is on screen, the failure line is shown.

### 5.2 The secret needle is the half, not the whole plaintext

The fixture pin proves the handle (listed prefix) does not contain the secret half. This prevents a whole-plaintext search from passing when only the secret half leaks.

### 5.3 AC6 covers every console method dynamically

Reflecting over `console` and filtering for functions means the test adapts to the runtime's console API. Probes on count and on `dir` prevent regressions where the set is reduced.

### 5.4 AC5 targets the real distinct failure

Rather than duplicating T77's generic 500 case, AC5 uses a create-shaped 200 body — the routing regression that is distinct to T78.

## 6 · Limitations honestly recorded

- **`window.history.state` is inert under the memory router.** The test covers the router's `location.state` instead, which is the real surface the SPA can write.
- **The uncaptured flake.** Eight consecutive capture runs were green; the first run after a harness run occasionally fails (1 test in T77, 2 here). The cause is unknown; every whole-suite run is now saved.
- **Not guarded:** a credential in `name` or a timestamp field (frozen D4).

## 7 · Conclusion

T78's suite is rigorous and now fully kills every regression that targets it. The Phase 10 fix was necessary and sufficient: `console.dir` is now caught by AC6, and the dynamic spy set cannot silently shrink. The canary is live, there are no survivors, and there are no broken rows.

**Recommended verdict: accept the suite as it stands. No further test changes are required.**

---

| | |
|---|---|
| **Named suite** | 26 / 26 |
| **Whole suite** | 2759 / 2759 |
| **Harness (independent run)** | 15 / 15 killed, canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None (the Phase 10 fix was already applied before this review) |
