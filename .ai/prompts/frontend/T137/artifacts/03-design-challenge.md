<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T137 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T137 — Bundle gate (`tasks.md:250`; L10, R58) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md`, `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: deriving the real-value scan from the repository so the instrument cannot go stale

T13 already built a 37-case bundle gate that closes Vite's inlining routes and scans for secret shapes, absolute URLs, platform hosts, and one recited real platform value (`checky-local-only`). Since October the repository has accumulated about 27 additional local-only secret values (client secrets, database passwords, anvil private keys, 64-hex literals). A recited list will drift again. The challenge is to replace the recited list with a derivation that reads the repository's own configuration files at test time, while keeping the 37 existing cases intact and avoiding false positives from common placeholder words like `test`.

---

## 2 · Findings

### 2.1 · OQ-T137-1 must be locked to option (a): derive values at test time

**Issue:** Option (b) extends a recited list by hand; it has already gone stale once and will do so again.

**Severity:** High — the instrument's correctness depends on staying in sync with the repository.

**Evidence:**
- 00 §2: the recited `REAL_PLATFORM_VALUES` contains only `checky-local-only`; a scratch derivation found 21 secret-named literals, 6 64-hex literals, and 2 e2e values the current scanner would miss.
- 02 §AC2: values must be derived from `infra/local`, the four services' `src/main/resources`, and `frontend/e2e`.

**Recommended brief amendment:**
> Lock option (a). Replace `REAL_PLATFORM_VALUES` in `frontend/src/app/bundleContainsNoSecretEnvKeys.test.ts` with a function `deriveRealValues()` that walks the configured directories at test time and returns the set of values to scan for. The test file is the only file modified; `infra/deploy/secrets/` is never read.

---

### 2.2 · OQ-T137-2 must be locked to option (a): e2e runtime credentials are out of scope

**Issue:** `pnpm e2e` creates fresh accounts each run; those credentials are not committed and cannot appear in a production build.

**Severity:** Medium — scope boundary.

**Evidence:**
- 02 §OQ-T137-2: (a) proposed, (b) would require generating and scanning a bundle during e2e.
- `frontend/e2e/run.sh` creates accounts via `dev-account` and passes them only through the environment to the Playwright container.

**Recommended brief amendment:**
> Lock option (a). The gate scans the production bundle built from committed sources. Runtime-generated e2e credentials are not in scope.

---

### 2.3 · AC2: what to derive and from where

**Issue:** Need a precise, maintainable definition of "secret-named setting" and the files that hold them.

**Severity:** High — core coverage.

**Evidence:**
- 02 §AC2: derive values from `infra/local`, `services/*/src/main/resources`, and `frontend/e2e`.
- 00 §2: the current bundle is clean; the scanner would miss ~27 values.

**Recommended brief amendment:**
> Implement `deriveRealValues()` as follows:
> 1. **Directories:**
>    - `infra/local/`
>    - `services/auth/src/main/resources/`
>    - `services/payment/src/main/resources/`
>    - `services/notification/src/main/resources/`
>    - `services/crypto/src/main/resources/`
>    - `frontend/e2e/`
> 2. **File patterns:** `*.properties`, `*.yaml`, `*.yml`, `compose.yaml`, `*.sh`, `*.ts`.
> 3. **Secret name patterns (case-insensitive):** the key or variable name contains any of `SECRET`, `PASSWORD`, `PASS`, `PRIVATE_KEY`, `PRIVATEKEY`, `TOKEN`, `API_KEY`, `APIKEY`, `CLIENT_SECRET`, `CLIENTSECRET`, `KMS_KEY`, `SEED_KEK`, `PROVIDER_KEY`, `JWT_KEY`, `SIGNING_KEY`, `RECOVERY_CODE`, `MNEMONIC`.
> 4. **Value extraction rules:**
>    - In `.properties` and shell files: `key=value` or `export KEY=value`.
>    - In YAML: scalar values under a matching key.
>    - In `${X:default}` Spring placeholders: capture the `default` part (it is the literal that would be inlined if the env var is missing).
>    - In TypeScript e2e files: string literals assigned to variables/properties whose name matches a secret pattern (e.g., `const password = '...'`, `password: '...'`).
> 5. **64-hex literals:** any contiguous 64-character hex string found in the same directories, to catch anvil private keys, blocked keys, and bytecode-like fragments.
> 6. **Distinctiveness filter:** include only values that are at least 12 characters long or contain a non-alphanumeric character. Exclude the common placeholder `test` and pure localhost URLs. This avoids false positives from `AWS_ACCESS_KEY_ID=test` while still catching `checky-local-only`, `payment-local-only`, etc.

---

### 2.4 · AC3: known public exclusions

**Issue:** Some derived values are intentionally public and must not fail the scan. They must be excluded by name with a reason.

**Severity:** High — strictness and auditability.

**Evidence:**
- 00 §2: `ETHEREUM` is a public chain name matched because the setting name contains `TOKENS`. It is not a secret.
- 02 §AC3: one known public value is expected today.

**Recommended brief amendment:**
> Add a `KNOWN_PUBLIC_VALUES` array of `{ value, reason }` objects, analogous to `KNOWN_ABSOLUTE_URLS`. Today it contains:
> ```ts
> { value: 'ETHEREUM', reason: 'public chain name shown by payment screens; matched by TOKENS setting name' }
> ```
> Any derived value in this set is removed from the scan list. The test asserts that every entry in `KNOWN_PUBLIC_VALUES` is actually present in the derived set, so an exclusion cannot be used to hide a missing derivation.

---

### 2.5 · AC4: a failure names the setting and its file/line, never the value

**Issue:** The error report must not leak the value it found.

**Severity:** High — the failure message is itself an output.

**Recommended brief amendment:**
> When `scanBundle` reports a hit for a derived real value, the message must include:
> - the emitted bundle file path,
> - the source configuration file and line number where the value was derived,
> - the setting/key name,
> - **not** the value itself.
>
> Store the provenance during derivation so the reporter can name the setting without printing it.

---

### 2.6 · AC5: controls

**Issue:** The scanner must be shown to catch leaks and to stay current.

**Severity:** High — validity.

**Recommended brief amendment:**
> Add three controls:
> 1. **Planted-value control:** write a temp bundle file containing a copy of one derived value and assert `scanBundle` reports it, naming the correct setting/file.
> 2. **Non-empty derivation control:** assert `deriveRealValues()` returns more than a floor (e.g., at least 20 values). An empty derivation would make the scan trivially pass.
> 3. **Changed-setting control:** temporarily append a new secret-named setting to a config file (in a temp copy, or by editing and reverting in the mutation harness), run `deriveRealValues()`, and assert the new value is included without editing the test.

---

### 2.7 · AC1: keep the 37 existing cases

**Issue:** The existing mechanism-closure cases are the real defence; they must not be broken by the new derivation.

**Severity:** High — regression guard.

**Recommended brief amendment:**
> Leave the 37 existing cases unchanged except for replacing the recited `REAL_PLATFORM_VALUES` array with the derived set. The closure cases (`envPrefix`, no `define`, no `.env`, no `import.meta.env.`, no sourcemap, no platform hosts, allowlisted absolute URLs) remain exactly as T13 built them.

---

### 2.8 · AC6: the record

**Issue:** Standard.

**Severity:** Low.

**Recommended brief amendment:**
> Add or keep a case that reads `spec/frontend/tasks.md` and asserts line 250 names `bundleContainsNoSecretEnvKeys`.

---

### 2.9 · Mutation harness

**Issue:** The harness should verify that weakening the derivation is caught.

**Severity:** Medium — coverage of the instrument itself.

**Recommended brief amendment:**
> Add rows that:
> - drop one directory from `deriveRealValues()`,
> - narrow a secret-name pattern so it misses a current value,
> - ignore the default value of `${X:default}` placeholders,
> - remove a value from `KNOWN_PUBLIC_VALUES` so a public value causes a false positive.
>
> Keep the existing scanner rows from T13.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T137-1 | Where real values come from | Owner decision; option (a) is recommended. |
| OQ-T137-2 | E2e runtime credentials in scope | Owner decision; option (a) is recommended. |

---

## 4 · Conclusion

T137 should replace the stale `REAL_PLATFORM_VALUES` recited list with a derivation that reads the repository's own configuration at test time. The main design work is locking both open questions to option (a), defining the secret-name patterns and file scope precisely, adding a distinctiveness filter to avoid `test`-like false positives, and maintaining the existing 37 mechanism-closure cases. The `KNOWN_PUBLIC_VALUES` set gives an auditable way to exclude values such as `ETHEREUM`.

**Recommended verdict:** lock OQ-T137-1 and OQ-T137-2 to option (a); modify only `frontend/src/app/bundleContainsNoSecretEnvKeys.test.ts`; derive values from `infra/local`, `services/*/src/main/resources`, and `frontend/e2e`; include 64-hex literals; filter for distinctiveness; exclude `ETHEREUM` by name with reason; and keep all existing closure cases. Findings 2.3–2.5 are the priority. Findings 2.6–2.9 are mechanical and should be folded in.
