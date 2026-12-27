# Infrastructure

Production is specified in [`spec/infra/`](../spec/infra/package.md) (INFRA-PROD1) and recorded in
[ADR-0005](../docs/adr/0005-production-on-self-managed-kubernetes.md):
- three EC2 nodes (m7g.large, one per AZ in eu-west-1) running self-managed Kubernetes (kubeadm);
- Postgres (CloudNativePG) and Kafka (Strimzi) in the cluster;
- Cloudflare → Cloudflare Tunnel → NGINX Gateway Fabric at the edge;
- one AWS account.

| Directory | What it is |
|---|---|
| `platform/` | the production platform, built task by task from `spec/infra/tasks.md`: CDK (Python) for AWS resources, Ansible for the hosts, Flux for the cluster, the Cloudflare tool, policy, drills and runbooks (layout in `spec/infra/design.md` §6) |
| `platform/drills/` | recorded measurements: spikes S1 (gateway) and S2 (data), the T01 rate card and cost model, later the R40–R47 drills |
| `deploy/` | the single-instance demo stack (CDK + Ansible), kept rebuildable until production has run 14 days, then removed (T30) |
| `local/` | the whole platform in Docker for local work (`local/bin/smoke`) |

There are no `dev`/`staging` accounts. The rehearsal environment is production's code with
`platform/config/rehearsal.yaml`, built for a drill or an upgrade rehearsal and destroyed after.

## Database layout (requirement for every Postgres the services run on)

One Postgres cluster (the services need Postgres 13 or later; production runs the image pinned in `platform/config/<env>.yaml`, PostgreSQL 18 on CloudNativePG, spec/infra T20), with **one database per service**: auth,
crypto, payment and notification each get their own database and their own `DB_URL`. No service
reads another service's schema; they share data only through Kafka.

This is required, not a preference. auth-service and notification-service both use the `citext`
extension, and Postgres allows one copy of an extension per database, in one schema. Each service's
migrations need it in their own schema. Both services' Flyway callbacks (`db/migration/beforeMigrate.sql`)
refuse a shared database with a clear message (open-issues sweep, 2026-10-20).

Each service's migrating role needs CREATE on its own database, and CREATEROLE for the runtime-role
migrations. It does not need superuser: `citext` is a trusted extension from Postgres 13.

