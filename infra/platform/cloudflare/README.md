# Cloudflare

`cf.py plan|apply <env>` owns the Cloudflare settings through its API (spec/infra L4, T18). `desired.py` builds
what config declares; `cf.py` compares it with the account, and `apply` makes the account match.

```
AWS_PROFILE=<profile> python3 -I infra/platform/cloudflare/cf.py plan  prod   # exit 2: there are changes
AWS_PROFILE=<profile> python3 -I infra/platform/cloudflare/cf.py apply prod
                      python3 -I infra/platform/cloudflare/cf.py plan  prod --offline   # CI: validates only
```

## What each environment owns (T18 D02)

- **Every environment:**
  - its tunnel, `themistra-<env>` (remote-managed), with ingress for its two hosts to the gateway and a final 404;
  - the token of that tunnel, written to SSM `/themistra/<env>/cloudflare/tunnel-token` for cloudflared (T19);
  - the two proxied CNAMEs of its hosts.
- **The zone owner (`edge.cloudflare.zone_owner`, prod only):**
  - R24's SSL/TLS settings;
  - R25's rate-limiting rule;
  - the WAF rule;
  - `checkychain.com`'s DMARC and Email Routing (`ops@` to the inbox in SSM);
  - the redirect zones of Q6.

Records it does not declare are listed as unmanaged and left alone. Config's `delete:` list removes named records.

If `apply` stops partway, for example on a 403, run it again. Each run builds its plan from the live account,
so it continues from where the last one stopped (T18 IR02).

## What the owner sets up once

1. **The zones.** Each zone is added in Cloudflare, and its registrar is pointed at Cloudflare's nameservers. This
   is the registrar bootstrap; the tool reports a zone that is missing or still Pending.
2. **An API token**, stored with the AWS CLI as a SecureString at `/themistra/<env>/cloudflare/api-token`, under
   the platform key. Its permissions:
   - Account:
     - Cloudflare Tunnel: Edit;
     - Email Routing Addresses: Edit.
   - Zone, on the four `checkychain` zones:
     - Zone: Read;
     - DNS: Edit;
     - Zone Settings: Edit;
     - Zone WAF: Edit (the custom rules);
     - Single Redirect: Edit;
     - Email Routing Rules: Edit;
     - the rate-limiting rules' permission.

   Cloudflare's docs name Tunnel Edit, DNS Edit and Single Redirect Edit. The others are my reading of its
   permission list, unverified; the first live `plan` confirms them all (a 403 is printed with its path).
3. **The forwarding inbox** for `ops@`, at `/themistra/prod/cloudflare/ops-forward-to`. It is never printed and
   never in git. Cloudflare emails it a link; click it once.
4. **After task 8:** pass SES's three DKIM tokens with `--ses-dkim a,b,c` to add `notify`'s DKIM and MAIL FROM
   records.

## The Free plan's limits

`--offline` checks them (Cloudflare's availability tables, read 2027-01-02):
- one rate-limiting rule, with a 10 s period and a 10 s block, matching the path only;
- five custom rules;
- ten redirects per zone.

R25's 10-a-minute rule is approximated, and the gateway holds the exact limit (OQ-T18-5).
