<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T137 · Phase 10 — Test Generation

## 1 · Vacuity and brittleness hunted

| Suspicion | Verdict |
|---|---|
| The floor of 20 sits on exactly 20 derived values | **brittle.** Deleting one dev setting would fail a gate that nothing leaked through. **Lowered to 15.** Nothing measured is lost: per 07 §1, every row the floor kills (3-9) is also killed by the named-locations case |
| "Every derived value is scanned" holds only when the derivation is non-empty | the floor and the named locations come first; row 1 (nothing scanned) and row 12 (one scanned) are both killed |
| The planted tree passes if the derivation over-collects | it is an exact `toEqual`: `OTHER: not-a-secret-at-all`, the bare `${Y_PASSWORD}` and the short `SHORT_TOKEN=abc` must all be absent |
| `git ls-files` failing would leave an empty derivation | `run` rejects on a non-zero exit, so `beforeAll` throws |
| `SECRET_NAME.test` in a loop, the stateful-regex trap | `SECRET_NAME` has no `g` flag; `HEX_64` and `QUOTED_ASSIGNMENT` do, and are used only through `matchAll` |
| The never-prints control checked a helper | fixed in Phase 7 (9e027aca) |

## 2 · Totals

| | |
|---|---|
| Named suite | **45/45** |
| `tsc`, `oxlint` | clean |
