<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T137 · Phase 0 — Repository Understanding

## 1 · What exists

- **`frontend/src/app/bundleContainsNoSecretEnvKeys.test.ts`** (T13, 2c9ed6f4, 2026-10-24), 618 lines, **37 cases**.
  - It runs the real `vite build` CLI in a clean environment (no `NODE_ENV`, no `VITE_*`) into a temp directory, then
    scans every emitted file through one `scanBundle`.
  - Its primary instrument is closing the inlining routes: `envPrefix` pinned to `VITE_`, no `define` block, no `.env`
    file, no surviving `import.meta.env.` access, no sourcemap.
  - Second net: environment-key shapes, secret shapes (private key block, `client_secret`, bearer token, JWT, AWS key
    id), absolute URLs by set equality, platform hosts, and **real platform values**.
  - Negative controls feed planted files to the same function, and an empty tree is refused.
- **Today, 2026-12-24:** **37/37** against a fresh production build (518,936 bytes).

## 2 · Measured: the real-value list has gone stale

`REAL_PLATFORM_VALUES` is one recited entry, `['checky-local-only']`. Measured today by a scratch script that collects
every literal value assigned to a secret-named setting in `infra/local`, `services/*/src/main/resources` and
`frontend/e2e` (default values of `${X:default}` included):

| Set | Count | In the bundle |
|---|---|---|
| Literal values of secret-named settings | 21 | **1, `ETHEREUM`**: a public chain name the payment screens show; the setting name `…TOKENS_0_CHAIN` matched on `TOKENS`. Not a secret |
| 64-hex literals (anvil keys, the blocked key, bytecode fragments) | 6 | none |
| The e2e registration password; `checky-local-only` | 2 | none |

**The bundle is clean.** The instrument is what has drifted: the real-value scan would miss any of about 27 values the
repository now holds, including the client secret, the database passwords and the anvil private keys. This is the
recited-list failure this pipeline has met four times before.

## 3 · Not in scope, and not read

`infra/deploy/secrets/` (including `origin.key`) is never read, by this task or by any check it adds. The deployed build
takes its four `VITE_*` values from the deploy, and all four are public by §4c.
