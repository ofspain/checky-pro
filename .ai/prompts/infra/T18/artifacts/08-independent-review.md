# infra · T18 · Phase 8 — Independent Review

Self-produced, disclosed: the owner ended the Kimi gates on 2026-12-30. An adversarial pass over the diff, as a
reviewer who did not write it.

| ID | Finding | Severity |
|---|---|---|
| IR01 | **The tunnel token is rewritten only when `tunnel-id` differs.** If someone deletes only `tunnel-token` in SSM, `tunnel-id` still matches, no write is planned, and ESO finds nothing | Medium |
| IR02 | **Ordering in `apply`.** The steps run in plan order: tunnel, then each zone's deletions, settings, records, rules, email. The Email Routing enable comes after the SPF deletion in the same zone, as it must. But a failure midway leaves a partial state | Low |
| IR03 | **`plan` needs AWS (SSM) even to read.** An owner without an AWS profile cannot see a plan. L4 puts the token in SSM, so this follows the spec | Info |
| IR04 | **Rehearsal's CNAMEs for `verify-rehearsal` and `rehearsal`** rely on Universal SSL's `*.checkychain.com`. Correct, one level (spec v0.3.9) | None |
| IR05 | **`delete:` matches content exactly.** If Cloudflare returns the SPF with quotes, the match fails and the record stays; with two SPF records, mail authentication breaks | Medium |
| IR06 | **The redirect zones' DMARC is `p=reject;` with no `rua`.** Q6 asks for reject only, so no reports are expected | None |
| IR07 | **`--ses-dkim` tokens are free text.** A typo creates a wrong CNAME | Low |
