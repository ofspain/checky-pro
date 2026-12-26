# Cloudflare

`cf.py plan|apply` owns the Cloudflare settings through its API: tunnel, DNS records, the R25 rate-limiting rule
(spec/infra L4, T18). Its API token lives in SSM, never here. CI gains the plan check (a dry-run that must parse)
when T18 writes the tool. Until then there is nothing for it to check.
