<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T57 · Phase 6 — Implementation

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Consumes** | `artifacts/05-implementation-plan.md` |
| **Produces** | `artifacts/06-implementation.md` |

## Result

`2265 / 2265` (47 files), `tsc` exit 0, `oxlint src` exit 0. The named suite is **27 cases**.
Three files changed, exactly the three Phase 5 predicted — **and the one it predicted would *not* change
did not change.**

---

## 1 · `sendBeacon` is not a global, and the first ban was wrong in BOTH directions

The plan said "extend the ban with `EventSource`, `WebSocket` and `sendBeacon`". Two of those are globals;
**`sendBeacon` is a property of `navigator`**, so `no-restricted-globals` cannot see it.

The first attempt handled that by banning `<window object>.navigator` wholesale. `oxlint` immediately
failed on four files, including `pwa/registerServiceWorker.ts:83`, which needs `globalThis.navigator` for
`navigator.serviceWorker`.

**That is T36's lesson verbatim — "the mask was wrong in BOTH directions."** It forbade legitimate code
while still not naming the method it was aimed at. The correct entry is `{object: 'navigator', property:
'sendBeacon'}`, one pair, and the tree-wide scan owns the rest.

**It was caught by running the linter, not by reasoning about it.**

Final shape: **4 globals** (`fetch`, `XMLHttpRequest`, `EventSource`, `WebSocket`) and **29 property
pairs** — 7 window objects × 4 transports, plus `navigator.sendBeacon`. `new Image` and `new Audio` are
deliberately **not** banned: both are ordinary UI, so a blanket ban would be false.

## 2 · The path extraction found ZERO, and only its own lower bound caught it

`declaredPaths()` matched **single**-quoted path literals. The generator emits **double** quotes
(`"/accounts": {`). So the extraction returned an empty array.

**An empty allowlist makes every AC6 assertion pass.** `expect(allowed).toContain(url.pathname)` over
`[]` fails, so in this instance it failed loudly — but the shape of the bug is the T42 failure mode, and
the thing that named it precisely was the lower bound written *for* `TR108`:

> `expect(paths.length, 'the path extraction found nothing, so the allowlist is empty').toBeGreaterThan(10)`

**The instrument designed to prove the extraction can't go blind caught the extraction going blind, on its
first run.** That is the clearest return this project has had on writing a lower bound before it was known
to be needed.

## 3 · The suite cannot name the global its own task banned

The AC6/AC7 control drove the recorder through `globalThis.fetch(...)` — which the ban now forbids, so
`oxlint` failed on the new file. A suite that proves a ban works cannot violate it; the same bind
`lintRejectsHandWrittenBackendFetch` solves by building its needles *"from parts so this file doesn't
match its own scan"*.

`installRecorder` now returns its mock alongside the list, and the control drives the mock directly.
Nothing is lost: the three flow cases still exercise the installed stub for real, through the generated
client.

## 4 · D-T57-1 applied — AC5's vocabulary is the union

Ten needles, where the frozen brief had seven: `sendBeacon`, `EventSource`, `WebSocket`, `new Image`,
**`new Audio`**, **`performance.mark`**, **`innerHTML`**, **`document.write`**, `<script`, and a dynamic
`import(` of a non-literal. The four in bold came from T36's measured list.

The dynamic-import control needed correcting too: `import('./a-real-module')` is ordinary code and must
**not** match, so the violation sample has to use a **variable** (`void import(endpoint)`) or the control
tests the opposite of the pattern's intent.

## 5 · Phase 5's file-list measurement held

| File | Predicted | Actual |
|---|---|---|
| `.oxlintrc.json` | changes | changed |
| `api/lintRejectsHandWrittenBackendFetch.test.ts` | **fails by design**, changes | failed, changed |
| `features/account/noClientSideBreachLookup.test.tsx` | new | new |
| `profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx` | **measured NOT to change** | **did not change** |

The last row is the one worth recording. It reads `.oxlintrc.json` and names both rules, so topic-based
reasoning would have listed it; reading its *assertions* showed `.some(…)` (additive-safe) and a
route-absence loop my bans add nothing to. **T55's freeze made both errors; here both were avoided, and
the second only by reading the assertion rather than the import.**

One other small correction: the repo-root path used three `dirname` calls where two were right, and read
`/Users/macbookpro/personal`. It `ENOENT`'d — the right direction for a scan to fail in.

**Phase 6 complete.**
