<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T137 · Phase 4 — Frozen Brief

**Frozen on the default:** OQ-T137-1 → **(a)**, derived at test time. OQ-T137-2 → **(a)**, the e2e run-time credentials are
out of scope.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1, 2.2, 2.4, 2.7, 2.9 | **agreed** |
| 2.3 file patterns `*.properties, *.yaml, *.yml, *.sh, *.ts` | **amended.** The stack's `bin/` scripts have no extension, and four of five are Python (`dev-account`, `smoke`, `totp` …), so that list would skip the files holding most of today's values. It also skips the HTML that the 00 §2 measure found. The derivation reads **every git-tracked text file** under the six roots. Untracked build output (`chain/out/MockUSDC.json`, bytecode full of 64-hex runs) is excluded by that rule |
| 2.3 step 4, assignments only at line start | **amended.** The e2e password sits inside an object literal (`{ email: …, password: '…' }`). Two shapes: a **quoted** value after a secret name anywhere on a line, and an **unquoted** `KEY=value` / `key: value` at line start. The `${X:default}` default is taken |
| 2.3 step 6, keep values of 12 or more characters, or with a non-alphanumeric | **rejected.** A filter drops values silently, and a short alphanumeric secret is still a secret. The floor is **8 characters**, and anything public is excluded **by name** (2.4) |
| 2.3 step 3, the name list (`PASS`, …) | **amended.** `PASS` alone matches `passes` and `bypass`; the list is `secret, password, passwd, private, token, api-key, key-id, pepper, signing, credential, mnemonic, recovery, kek` |
| 2.5 a failure never prints the value | **accepted, and wider than Kimi saw.** Today's hit message is `real platform value ${value}` (`bundleContainsNoSecretEnvKeys.test.ts:175`): it prints the value. It now names the setting and its `file:line` |
| 2.6 the changed-setting CONTROL | **accepted, as a pure function.** `deriveRealValues(entries)` takes `{ path, text }` entries and is fed a planted tree; the live call reads `git ls-files` |
| 2.8 the record | **amended.** The suite has no record case. One is added for `tasks.md:250` |

## 2 · Decisions

- **D1** `deriveRealValues(entries)` is pure. `repositoryRealValues()` feeds it the git-tracked text files under
  `infra/local`, the four services' `src/main/resources` and `frontend/e2e`. It never reads `infra/deploy/`.
- **D2** Named values are 8 or more characters, excluding `${…}` references without a default. Hex values are 64-hex runs,
  with or without `0x`. Each value keeps every place it was found.
- **D3** `KNOWN_PUBLIC_VALUES`, each with a reason; today only `ETHEREUM`. Every entry must still be derived.
- **D4** A hit names the setting and `file:line`, never the value; `checky-local-only` stays covered because it is derived.
- **D5** CONTROLs: a planted derived value is reported by setting; the derived set has a floor of 20; a planted tree picks
  up a new setting, a quoted one, a `${X:default}` default and a 64-hex key, and skips a reference without a default.
