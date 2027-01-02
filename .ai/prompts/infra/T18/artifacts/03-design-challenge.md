# infra · T18 · Phase 3 — Design Challenge

Self-produced: the owner ended the Kimi gates on 2026-12-30. An adversarial pass over the brief.

| # | Challenge | Verdict |
|---|---|---|
| C1 | **`.com.ng` is the demo's zone.** package §10 keeps `infra/deploy/` rebuildable until production has run 14 days, and REBUILD.md serves the demo on `checkychain.com.ng`. A redirect there would break a rebuild | **Accept.** Each redirect zone has `redirect: true/false` in config. `.com.ng` is `false` until cut-over (task 29), and the tool leaves a `false` zone untouched |
| C2 | **Two environments, one zone.** If both `plan`s declared the zone settings, each `apply` would fight the other | **Accept** (OQ-T18-3 (a)): `edge.cloudflare.zone_owner: true` in prod only. The test checks rehearsal's desired state has no zone-wide object |
| C3 | **"Unmanaged records left alone" leaves Squarespace's SPF `-all` and DMARC `p=reject; sp=reject`.** `sp=reject` would reject `notify`'s mail once SES sends, and two SPF records at the apex are invalid | **Accept.** A declared record replaces an existing record of the same name and type. So the tool's apex SPF and DMARC replace Squarespace's; `plan` shows them as updates. `_domainkey` (`v=DKIM1; p=`) is in config's `delete:` list |
| C4 | **A record at the apex for a redirect zone uses a documentation IP.** Is `192.0.2.1` right? | **Accept.** Corrected after reading the docs: they require the redirected hostname to be proxied but name no address. `192.0.2.1` (RFC 5737's documentation range) is this brief's choice. Proxied, so it is never reached |
| C5 | **The tunnel token written only when absent:** a recreated tunnel (deleted by hand) would leave a stale token | **Accept.** The tool stores the tunnel id in the parameter's description. If the live tunnel's id differs, `apply` overwrites it and says so |
| C6 | **Email Routing needs the destination verified by a click.** `apply` cannot finish that | **Accept.** `apply` creates the address; Cloudflare emails it. `plan` reports "destination not verified" until it is. The rule is created anyway: Cloudflare holds it inactive until then |
| C7 | **Pagination:** a zone with more than 100 records | **Accept.** Every list call follows `result_info.total_pages` |
| C8 | **The token in a process listing** | **Accept.** Read from SSM in-process; passed only as a header |
| C9 | **DKIM before task 8:** without SES's tokens the plan can never be empty | **Accept.** The records are declared only when `--ses-dkim` tokens are given (from task 8's outputs later), so `plan` is empty without them. A pending note is printed |
| C10 | **Pending zone.** Can records be written before the nameservers change? | **Accept.** The API accepts DNS and settings on a pending zone. `plan` prints the zone's status first, so a Pending zone is visible |
| C11 | **R25 on Free** (OQ-T18-5) | **Owner.** Built with (a); values in config |
| C12 | **WAF rule count.** 5 on Free, and the redirect and rate rules are separate phases | **Accept.** `--offline` checks 1 rate rule, ≤ 5 custom rules and ≤ 10 redirects per zone |
