<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T137 · Phase 2 — Task Implementation Brief

**Task.** T137: the bundle gate, verifying `bundleContainsNoSecretEnvKeys` (L10, R58) on today's production bundle.

**Purpose.** Confirm that no secret value and no non-public environment key is in the bundle, with an instrument that
knows today's secrets.

**Scope.**
- **In:** derive the real-value list from the repository's configuration instead of reciting it; CONTROLs; the record.
- **Out:** `infra/deploy/secrets/` (never read); any production change, since the bundle is clean (00 §2).

**Business rules.** R58 (both halves); L10.

**Acceptance criteria.**
- **AC1.** The 37 cases still hold on a fresh production build.
- **AC2.** The real-value scan covers every literal value assigned to a secret-named setting in `infra/local`, the four
  services' `src/main/resources` and `frontend/e2e`, plus 64-hex literals there. The values are **derived at test time,
  not recited**.
- **AC3.** A value excluded from that set is excluded by name with a reason, as `KNOWN_ABSOLUTE_URLS` does. Today one is
  expected: `ETHEREUM`, a public chain name.
- **AC4.** A failure names the setting and its file and line, **never the value**, so a leak report does not leak.
- **AC5.** CONTROLs: a planted copy of a derived value is reported; the derivation finds more than a floor of values (an
  empty set fails closed); a changed setting is picked up without a test edit.
- **AC6.** The record: `tasks.md:250` names `bundleContainsNoSecretEnvKeys`.

**Files.** Modify `frontend/src/app/bundleContainsNoSecretEnvKeys.test.ts`. Not touched: production code, `spec/`,
`infra/deploy/secrets/`.

**Mutation harness.** Rows that weaken the derivation (a directory dropped, a name pattern narrowed, the default value of
`${X:default}` ignored), plus the existing scanner rows.

## Open questions

- **OQ-T137-1.** Where the real values come from.
  - **(a) Proposed:** derived at test time from the repository's configuration, as in AC2.
  - (b) Extend the recited list by hand. Rejected: that is how it went stale.
- **OQ-T137-2.** Whether the e2e accounts' generated credentials are in scope.
  - **(a) Proposed:** no. They are made at run time and never committed, so no build can contain them.
  - (b) Generate a bundle during `pnpm e2e` and scan for them.
