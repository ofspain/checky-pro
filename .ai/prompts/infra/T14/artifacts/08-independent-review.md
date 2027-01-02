# infra · T14 · Phase 8 — Independent review (self-produced, disclosed)

Owner 2026-12-30: no Kimi. This is an adversarial pass by the same author, read against the spec, not the code's
own comments.

| # | Finding | Severity |
|---|---|---|
| K1 | R23 asks for an audit trail of who did what. A `delete` of a Secret is a write and is at Metadata, but the kind stage checks only create and get. A policy that listed verbs per rule could drop deletes unseen | Low |
| K2 | L8: the discovery document's `jwks_uri` must be the bucket's URL, or STS fetches keys from the API server, which it cannot reach. `service-account-jwks-uri` is set, but nothing checks that the uploaded document carries it | Medium |
| K3 | The encryption key is read on the operator's machine and passed to every node as a role parameter. It transits SSM's session channel as task arguments, so `-vvv` would print it unless `no_log` covers the template task | Medium |
| K4 | Removing `cni/` from git, or renaming the path, must never uninstall the network | Medium |
| K5 | Pod Security warns and audits at restricted on every namespace that is not exempt, Flux's included. If Flux's controllers did not meet restricted, every reconcile would log warnings | Low |
