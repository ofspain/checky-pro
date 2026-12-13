<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T84 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No Activate" over a screen where nothing rendered | Every no-Activate case first asserts Delete **is** there (the probe), or the `DELETED` status word |
| The order case passes because one button is missing | It asserts the exact two-element list; row 3 kills it alone |
| "Opening Activate's step replaces Delete's" passes because Delete's never opened | It asserts Delete's message present first |
| The interleaving case passes because B's step simply never renders | After A settles it **opens** B's step and sends; the final POST list is exactly `[A, B]`. Row 10 kills only this case |
| AC4 passes on a page that was already Active | It asserts "not verified" before activating |
| The busy case's "nothing opens" checks a name that never renders | Each pressed button is asserted present by `press()` |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 25: 1 canary, 23 regressions, 1 predicted survivor |
| Result | **23 / 23 killed**, all own; canary live; 0 broken |
| Per-case | **21 / 22** instances |
| Named / whole | **22 / 22**; **2877 / 2877** |

## 3 · Carried

**OQ-T84-4** (owner, before T85), OQ-T83-4 (backend), OQ-T83-3, OQ-T83-5, OQ-T82-1/2/3, D6.
