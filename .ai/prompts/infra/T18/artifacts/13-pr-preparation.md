# infra · T18 · Phase 13 — PR Preparation

Phase 12 is **PASS**.

**Title:** `infra(T18): cloudflare/cf.py plan|apply: the tunnel, host records, R24 settings, the rate and WAF rules, Q6's redirect zones and mail records, from config`

**Commit message:**

```
infra(T18): Cloudflare as code, plan and apply from config

Each environment declares its remote-managed tunnel, whose token goes to SSM
for cloudflared, and its two host records. Production, the zone owner, also
declares R24's SSL/TLS settings, R25's rate rule within the Free plan's
limits, a WAF rule for the never-routed paths, the zone's DMARC and Email
Routing for ops@, and the 301 redirect zones with no mail. plan diffs the
live account; apply makes it match and leaves what it does not declare alone.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `infra/platform/cloudflare/{cf.py,desired.py,README.md}`;
- `config/{prod,rehearsal}.yaml`, `config/schema.json`;
- the generated platform-values;
- `tools/tests/test_t18_cloudflare.py`;
- `.github/workflows/infra.yml`.

**Testing performed:**
- `test_t18_cloudflare` against an in-process fake API (3 passed);
- the probe (`delete:` dropped fails);
- tools 203 passed, 9 skipped;
- render `--check`, `check_literals`; actionlint; gitleaks.

**Owner items:**
- **OQ-T18-5:** decided (owner, 2027-01-02): the Free rule, with R25 amended (spec v0.3.11).
- **OQ-T18-1:** create the API token and store it in SSM, once the AWS account is ready.
- **The zones:** `checkychain.com` is Pending on the nameserver change; `.org` and `.ng` still to be added.
- **The forwarding inbox** for `ops@`, in SSM.
- **FU-T18-1:** decided and built: `www.checkychain.com` 301s to the apex.

**Specification references:** task 18; R15, R21, R24, R25, R35; L4, L5, L9; Q6, Q7; D01–D12; C1–C12; S1–S10;
IR01–IR07; TR01–TR06.
