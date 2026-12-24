<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T137 · Phase 6 — Implementation Notes

## 1 · The one file: `frontend/src/app/bundleContainsNoSecretEnvKeys.test.ts`, 37 → 45 cases

- **`deriveRealValues(entries)`**, pure. Two shapes of named value: quoted anywhere on a line after a secret name, or
  unquoted at line start; the `${X:default}` default taken, a bare `${X}` skipped; 8 characters or more. Plus 64-hex runs.
  Each value keeps every `setting at file:line` where it was found.
- **`repositoryRealValues()`** reads `git ls-files` under `infra/local`, the four services' `src/main/resources` and
  `frontend/e2e`, skipping binary files. Nothing under `infra/deploy/`.
- **`KNOWN_PUBLIC_VALUES`:** `ETHEREUM`, with its reason.
- **`scanBundle`'s hit:** `the real value of <setting at file:line, …>`. Before, it was `real platform value <value>`.
- **Eight new cases:**
  - a floor of 20;
  - named locations that must be derived (T13's value, the client secret, a datasource password, the e2e password, a
    chain key);
  - the exclusion is by name and still derived;
  - nothing under `infra/deploy/`;
  - a planted-tree CONTROL over every shape;
  - every derived value is scanned and reported once;
  - a hit never prints its value;
  - the record.
- **No production file changed.**

## 2 · The derived set, cross-checked against the Phase 0 measure

**20 values.** Each difference from the scratch measure is explained:

| Scratch counted | Derivation | Why |
|---|---|---|
| 6 "named" lines in `bin/smoke`, `bin/dev-account` | skipped | expressions (`tokens = sign_in(…)`), not literals; the scratch regex took any right-hand side |
| `landing/index.html:326 UNKNOWN_TOKEN` | skipped | an object key holding an object, not a value |
| 6 64-hex runs | 2 | both anvil keys are derived (one also seen in `deploy.sh`). Two are bytecode in **untracked** `chain/out/`, excluded by design. One is the ERC-20 `Transfer` topic, a public constant in Java source outside the roots |
| none | 2 `kms.key-id` values | found by the wider name list (`key-id`) |

## 3 · Checks

| | |
|---|---|
| Named suite | **45/45** on a fresh production build |
| Whole frontend suite | **4093/4093** (1882 + 2211) |
| `tsc`, `oxlint` | clean |
