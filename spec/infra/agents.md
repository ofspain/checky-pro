# agents.md — Infrastructure (`infra/`)

Standing rules for everything under `infra/`. Authoritative; a spec references these and does not restate them.
Each rule below cost something real in this project before it was written down.

## Never

- **Never edit an AWS security group's description.** `GroupDescription` is immutable: changing it replaces the
  group, repoints the instance and can replace the instance and its disk (2026-11-26). Change rules only; write
  the truth in a code comment.
- **Never deploy without reading `cdk diff`** for `replace` / `may be replaced` on instances, volumes, buckets,
  keys and security groups. CI's replacement guard enforces it; a human reads it anyway.
- **Never put a stateful resource in a stack that gets destroyed.** `cdk destroy` deleted the ECR repositories
  (2026-11-26). Keys, buckets, registries and data volumes are `RETAIN` in their own stacks.
- **Never commit a secret**: no passwords, tokens, private keys, kubeconfigs, Cloudflare tokens or tunnel
  credentials. They live in SSM Parameter Store. Never read or touch `infra/deploy/secrets/`.
- **Never use the account owner's personal email address** in any config, certificate request, alert route or
  external service. Let's Encrypt needs no contact address; alert routes use an ops address the owner supplies.
- **Never change anything by hand in a console or with `kubectl edit`.** Flux reverts in-cluster drift; AWS drift
  is found by `cdk diff`. An emergency change is written into the runbook and brought into code the same day.
- **Never apply Object Lock compliance mode to anything that must be destroyable.** It cannot be undone by anyone.
  The rehearsal environment uses governance mode.

## Always

- **Measure before you write it down.** Prices, memory, timings, limits of a free plan, what a tool supports at
  the pinned version: run it or read the primary source, and say which. Three claims in this project's deploy
  docs were wrong when written from memory.
- **arm64 everywhere.** Images, nodes, tools.
- **Pin versions** in the config file (Kubernetes, every chart and image), and upgrade them by commit, rehearsed
  on the rehearsal environment first.
- **Idempotent or it is not done**: a second Ansible run reports `changed=0`; a second Flux reconcile changes
  nothing; a second `cdk deploy` reports no changes.
- **Clocks matter.** Token validation broke locally on clock skew; every node runs chrony against the Amazon Time
  Sync Service and is alerted on drift.
- **State files truncate on unclean shutdown.** Anything stateful is on a replicated volume with backups, never on
  a single node's root disk.
- **Commit, then push**, after every task's change; commit messages with `git commit -F -` and a quoted heredoc.
- **Live checks prove it.** A static check is necessary, not sufficient: every requirement marked [L] needs a
  recorded result in `infra/platform/drills/` before the task is done.

## Platform facts (true for every service)

- Five workloads: auth (8080), crypto (8080), payment (8083), notification (8082), frontend (static). One
  Postgres database per service; Flyway owns schema; the runtime roles hold only the grants their migrations give.
- Spring config is flat `application.properties`; the platform supplies values as environment variables.
- notification runs one copy until FU-INFRA-1 is fixed (its live SSE stream is per-copy memory).
