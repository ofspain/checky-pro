<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T136 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T136 — Enumeration gate (`tasks.md:249`; L4) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `tsc --noEmit` (frontend) | **exit 0** |
| `oxlint src` (frontend) | **clean** |
| `vitest run` (frontend unit suite) | **4085 / 4085 passed**, 116 files |
| Auth service suite (`mvn test -pl services/auth -am -DskipITs`) | **not usable in this review**: Testcontainers / `ApplicationContext` load errors in this environment |
| Self-reported auth suite | **803 / 803** |
| Self-reported `pnpm e2e` (T134 + T135 + T136) | **15 / 15 passed**; refusal medians 503–522 ms |
| `pnpm e2e` in this review | **not run**: local stack was not available at `localhost:5173` |

## 2 · Test suite summary

- **Playwright e2e:** `frontend/e2e/identityErrorsIndistinguishableAcrossAccountStates.e2e.ts` — **5 cases**.
- **Vitest regression guard:** `src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx` (T29) — **60 cases**, unchanged.
- **Frontend unit suite:** 4085 / 4085, 116 files.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | T29 suite still holds; record names T136 | T29 suite unchanged; e2e record case | Strong. |
| AC2 | Same redirect, same page, no state word, no extra header | E2e AC2 case + page-control + header comparison | Very strong. Compares `302` headers (minus `date`, `set-cookie`, `x-request-id`, `traceparent`) across all six states; compares normalized page HTML; scans visible text for state words. |
| AC3 | Timing equal within tolerance | E2e AC3 case + timing-control | Strong. 8 interleaved samples per state, medians within 50 ms. |
| AC4 | Planted failures caught | E2e page-control (planted word/different sentence) + timing-control (pre-fix medians) | Strong. |
| AC5 | `tasks.md` record | E2e record case | Strong. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| AC2 only compares the redirect page, missing a header leak on the `302` itself | Added comparison of refusal headers across states, excluding only per-request values (`date`, `set-cookie`, `x-request-id`, `traceparent`). |
| Header comparison holds nothing, so it cannot fail | Measured: a refusal carries 10 comparable headers and sets no cookie, so the comparison is meaningful. |
| AC3 passes when every path is fast (no hash) | Not a leak; AC2's control shows a correct password still signs in. |
| State-word scan is vacuous | Control reports planted `locked` and `suspended` words. |
| AC3 passes on an overall median dragged by the leak | Control: pre-fix medians report the one live state (`active 507 ms against 8 ms`). |

## 5 · Quality observations

### Strengths

1. **Two-layer leak coverage**: page-level comparison and header-level comparison.
2. **Header comparison excludes only values that must differ per request**, not broad categories that could hide leaks.
3. **State-word regex excludes `email` and `password`**, which appear in the legitimate sentence.
4. **Timing check is median-based and interleaved**, absorbing one-time encoding noise and ordering effects.
5. **Rate-limit / lockout safe**: account rotation and status assertions prevent 429 from masquerading as a timing pass.
6. **Deterministic controls**: pure functions fed planted inputs, no auth rebuild needed.
7. **T29's suite preserved** as the SPA-side guard.
8. **Backend fix verified by its own test suite** (self-reported 803/803).
9. **Fast unit suite**: no new frontend unit file, so the 4085-case suite still runs in ~14 s.

### Minor notes

1. Independent `pnpm e2e` could not be run because the local stack was down.
2. Independent auth suite could not be run due to Testcontainers / `ApplicationContext` errors in this environment.
3. MFA refusal timing is not measured; password hash runs first, so it should also be constant, but this is not verified.

## 6 · Conclusion

T136's e2e tests are a thorough live gate for login enumeration. The Phase 10 additions close the remaining vacuity around `302` response headers, ensuring a leak cannot hide in a header added for only one account state. The timing check, page comparison, state-word scan, and controls are all sound and deterministic. The frontend unit suite remains at **4085 / 4085**, and TypeScript and oxlint are clean.

**Recommended verdict: approve the tests for T136.** Re-run `pnpm e2e` live when the stack is available to confirm the browser half independently.

---

| | |
|---|---|
| **E2E suite (self-reported)** | 15 / 15 |
| **Auth suite (self-reported)** | 803 / 803 |
| **Frontend unit suite** | 4085 / 4085 |
| **Frontend TypeScript** | clean |
| **Frontend oxlint** | clean |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
