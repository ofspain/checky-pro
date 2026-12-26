# infra · S01 · Phase 12 — Specification Verification

Consumes 00–11 and the run record. Phase 11's 14 gaps: **13 fixed in code and measured** (T01 counts + every
parent/ancestor; T02 GET recorded; T03 trailing slash limited; T04 idle per copy; T05 control proves detection;
T06 IPv6 in b; T07 no-XFF in b; T08 cross-host 404s; T09 all parents; T10 unexpected-error count; T11 50 requests,
now asserted; T13 empty-key note; T14 unpoliced route); **T12 fixed in the manifest** (it overstated X-Real-IP).
T01 was partly mistaken: a resource without status prints `name=`, which the old check caught; the real hole was an
empty list, now closed.

| Requirement / AC | Verdict | Evidence (`infra/platform/drills/2026-12-26-s1-gateway/`) |
|---|---|---|
| R27 routes, 404s, keys path to crypto | **PASS** | variant-a/b: 22 routes, 15 unrouted |
| R26 (amended 95042c95) XFF from trusted peers, keyed on the address, `X-Real-IP` to backends | **PASS** | variant-b: buckets IPv4/IPv6, untrusted peer, X-Real-IP replaced and inert, no-XFF keyed on the peer |
| R26 per-copy limits | **PASS** | AC2b: 2 accepted of 50 with 2 copies |
| R26 body limits and timeouts per route | **PASS** | AC4 incl. prefix route and unpoliced route; AC5 read timeout on each copy |
| design §4c streaming route | **PASS** | AC5 per copy, and the control that fails without the policy |
| §4e gateway memory | **PASS** | 34–37 MB per data-plane copy |
| L9 (NGF, no fallback) | **PASS** | the drill verdict |
| agents.md (pin, measure, record, no secrets) | **PASS** | digests in `pins.txt`/manifests; no credential in the spike |

**Not verified here, by design:** NetworkPolicy, Cilium, real cloudflared and Cloudflare headers, and streaming
against the real notification service — each assigned to T19 in the drill record's handoff.

**Verdict: PASS.**
