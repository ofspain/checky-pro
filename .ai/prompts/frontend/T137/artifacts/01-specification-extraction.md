<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T137 · Phase 1 — Specification Extraction

| Source | Text |
|---|---|
| `tasks.md:250` | **T137.** Bundle gate. No secret or non-public key is in the production bundle. Verifies `bundleContainsNoSecretEnvKeys`. Cites L10 |
| `design.md:46` **L10** | Secrets stay out of the bundle. Only the public configuration keys listed in §4c are baked in (R58) |
| `requirements.md:206` **R58** | WHEN the production bundle is built, THEN it SHALL contain no secret value and no environment key outside the public configuration list in `design.md` §4c |
| `package.md:161` | `bundleContainsNoSecretEnvKeys` → R58 |
| `tasks.md:22` **T13** | built the suite; T137 is its release gate |

**Derived:** R58 has two halves. The key half is decidable from the §4c list, and the suite decides it. The secret-value
half can only be scanned for values that are known. "Known" should mean the values the repository holds today, not a list
written in October.
