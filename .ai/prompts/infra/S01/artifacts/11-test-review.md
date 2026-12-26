# infra · S01 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | S1 — Gateway capability proof |
| **Reviewed** | `.ai/prompts/infra/S01/artifacts/10-test-generation.md`, `infra/platform/spikes/s1-gateway/check.py`, `infra/platform/spikes/s1-gateway/run.sh` |
| **Date** | 2026-12-26 |

This review checks whether the tests in `check.py`/`run.sh` actually verify the frozen acceptance criteria and the relevant requirements (R26, R27). No code changes are proposed.

---

## Gaps

### S1-T01 — `wait_programmed` treats missing status conditions as success (High)

- **Why it matters**: `run.sh:22-31` polls until every HTTPRoute reports `Accepted=True` and every policy reports `Programmed=True`. The check greps the jsonpath output for lines that are not `=True`. If a resource's status is not yet populated, the jsonpath produces no output, `grep -v '=True$'` fails with no input, and the function returns success immediately. The script may then run `check.py` before NGF has actually programmed the routes/policies, causing flaky 404s or missing limits.
- **Suggested test/fix**: Count the number of resources and the number of `Accepted=True`/`Programmed=True` conditions; require them to be equal and non-zero. Treat a missing condition as `not programmed`.

### S1-T02 — Rate-limit scope by HTTP method is not tested (Medium)

- **Why it matters**: R25 says limit `POST /api/v1/verifications`, but the S1 `RateLimitPolicy` attaches to the `ver-post` HTTPRoute, which matches the path for all methods. The tests only POST. If GET or DELETE to the same path are also limited, the production behavior differs from the spec wording.
- **Suggested test**: Add assertions for `GET /api/v1/verifications` and `DELETE /api/v1/verifications` (or whichever methods the route allows), recording whether they are limited. Use the result to align R25 with the route-level policy.

### S1-T03 — Trailing slash on `/api/v1/verifications/` bypasses the limit (Medium)

- **Why it matters**: `ver-post` is an `Exact` match on `/api/v1/verifications`; `ver-api` is a `PathPrefix` match on `/api/v1/verifications/`. A POST to `/api/v1/verifications/` reaches payment via the prefix route but is not covered by the rate-limit or body-size policies. The spec's public verification page may not use the trailing slash, but any client that does will bypass the limit.
- **Suggested test**: POST to `/api/v1/verifications/` and assert it returns 429 (and 413 for a 512 KiB body), or fix the route/policy to cover both paths.

### S1-T04 — Idle timeout / read-timeout test is not per gateway copy (Medium)

- **Why it matters**: AC5's event-arrival test now runs per copy (`check.py:191-196`), but the idle-timeout test (`check.py:199-201`) still uses the gateway Service. If one copy had `proxy_read_timeout` misconfigured, the Service could route the idle connection to the good copy and the defect would be hidden.
- **Suggested test**: Run the idle-timeout stream against each gateway pod IP and record the close time per copy.

### S1-T05 — Buffering test may not reliably detect buffering (Medium)

- **Why it matters**: AC5 sends five events 1 second apart and checks that inter-arrival gaps are within 300 ms. NGINX with `proxy_buffering on` still flushes partial buffers on upstream pauses, so a small number of widely spaced events may pass even when buffering is enabled. The test passed, but it is a weak guard against a misconfigured policy.
- **Suggested test**: Use a larger burst of events with shorter gaps (e.g., 20 events at 100 ms) so that buffering would bunch them visibly, or measure that the first client byte arrives before the backend has finished sending all events.

### S1-T06 — No IPv6 test for variant b, the chosen production mechanism (Medium)

- **Why it matters**: Variant a tests IPv6 `CF-Connecting-IP` values, but variant b (X-Forwarded-For rewrite from trusted cloudflared addresses) is the mechanism handed off to T19. Cloudflare can send IPv6 client addresses in `X-Forwarded-For`. A rewrite/keying bug for IPv6 would not be caught.
- **Suggested test**: In variant b, send requests with IPv6 values in `X-Forwarded-For` and verify separate buckets and correct 429 behavior.

### S1-T07 — Missing-XFF behavior in variant b is not recorded (Low)

- **Why it matters**: In production, cloudflared should always send `X-Forwarded-For`, but a misconfiguration or a direct internal request may omit it. The current test does not show how NGF keys such a request in variant b.
- **Suggested test**: Send a variant b request with no `X-Forwarded-For` header and record the resulting status/bucket behavior.

### S1-T08 — Cross-host 404 coverage is incomplete (Low)

- **Why it matters**: AC1 tests some paths on both hosts, but it does not verify that host-scoped routes do not leak. For example, `/notifications/*` and `/app*` should 404 on `verify.example.test`, and `/api/v1/verifications` should 404 on `app.example.test` only if the spec intends it.
- **Suggested test**: Add a few cross-host negative cases: `verify.example.test/notifications/foo`, `verify.example.test/app/`, `app.example.test/api/v1/verifications` (if expected 404), and document the expected behavior per `design.md` §4c.

### S1-T09 — `wait_programmed` only inspects the first parent/ancestor (Low)

- **Why it matters**: The current jsonpath only checks `status.parents[0]` for HTTPRoutes and `status.ancestors[0]` for policies. In this spike every resource has exactly one parent/ancestor, so it is safe today, but the helper is fragile if a future route/policy attaches to multiple parents.
- **Suggested test/fix**: Update the jsonpath to enumerate all parents/ancestors and fail if any of them lacks the expected condition.

### S1-T10 — No check for non-`[emerg]` errors in controller/data-plane logs (Low)

- **Why it matters**: `run.sh:77-79` greps data-plane logs for `[emerg]` and fails if any are found, but it does not look for `[error]` or other error-level messages. A refused reload is the failure mode S1 discovered, but other errors (e.g., policy syntax warnings) could indicate problems that do not surface as test failures.
- **Suggested test**: Add an INFO line (or a soft FAIL) counting `[error]` entries in the controller and data-plane logs; require a written reason if any are non-zero.

### S1-T11 — Per-copy rate-limit sample is small and observational only (Low)

- **Why it matters**: AC2b sends 10 requests and logs how many were accepted. With only 10 samples, kube-proxy may by chance route most connections to one pod, giving an ambiguous result. The check is INFO by design, but the handoff decision ("limits are per copy") depends on this measurement.
- **Suggested test**: Increase to at least 50 sequential new connections, or send parallel connections, and report the distribution across pods. Alternatively, add an assertion that the number of accepted requests equals the number of gateway copies (with a small tolerance) once the mechanism is known to be per-copy.

### S1-T12 — Test manifest overstates X-Real-IP coverage (Low)

- **Why it matters**: `10-test-generation.md` lists "AC3 a / b / untrusted / X-Real-IP", but `check.py:133-147` only tests `X-Real-IP` for variant b and only in the `main` role. Variant a does not cover it, and the untrusted role does not run the X-Real-IP assertions.
- **Suggested test/fix**: Update the manifest to match the actual checks, or add an `X-Real-IP` assertion to variant a if the comparison between variants is useful.

### S1-T13 — No test that a missing `CF-Connecting-IP` in variant a is handled safely (Low)

- **Why it matters**: `check.py:113-116` records that variant a requests without `CF-Connecting-IP` are not limited (empty key). This is why variant a was rejected, but the test is only INFO. If the production decision ever reverted to variant a, this behavior would be a security issue.
- **Suggested test/fix**: Keep the INFO line, but add a comment in the test manifest that the empty-key behavior makes variant a unsuitable for production unless a fallback key is configured.

### S1-T14 — No check that `/login` body is accepted only because the policy is route-scoped (Low)

- **Why it matters**: AC4 now POSTs 512 KiB to `/login` and expects 200, proving the body limit does not apply globally. However, `/login` has its own `ClientSettingsPolicy` in neither variant, so the test is correct. The test could be misread as proving the limit is route-scoped when `/login` simply has no limit.
- **Suggested test**: Also POST 512 KiB to a route that has no policy at all (e.g., `/app/home`) and expect 200, making the contrast explicit.

---

## False positives / flakiness summary

| Risk | Location | Mitigation needed |
|---|---|---|
| `wait_programmed` returns early on empty status | `run.sh:22-31` | Count items vs True conditions |
| Backend readiness without probe race | fixed in review resolution | Already resolved |
| AC5 delay measured with client monotonic clock | `check.py:184` | Resolved |
| Small sample in AC2b | `check.py:102-105` | Increase sample or document reliance on INFO |
| Idle timeout not per copy | `check.py:199-201` | Run per pod |

---

## Coverage against acceptance criteria

| AC | Covered? | Notes |
|---|---|---|
| AC1 / R27 routes | Yes | 21 routed, 11 unrouted; cross-host negatives could be broader |
| AC2 / R26 per-client buckets | Yes | IPv4 and IPv6 (variant a); variant b needs IPv6 |
| AC2b per-copy behavior | INFO only | Small sample; not a hard gate |
| AC2c per-route buckets | Yes | `/login` independent |
| AC3 / R26 header trust | Mostly | X-Real-IP only in variant b main; missing-XFF in variant b not recorded |
| AC4 / R26 body limit | Yes | Boundary and route-scope tested |
| AC5 streaming | Mostly | Per-copy event test added; idle timeout still via Service |
| AC6 memory | Yes | Captured after tests |
| AC7 versions/digests | Yes | Recorded in drill folder |

---

## Open Questions

None of the gaps above violate a LOCKED decision or `agents.md`. The most consequential issue is **T01** (flaky `wait_programmed`), which could cause the spike to report false negatives on slower machines.
