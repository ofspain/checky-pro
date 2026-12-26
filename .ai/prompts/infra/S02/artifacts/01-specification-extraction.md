# infra · S02 · Phase 1 — Specification Extraction

## Business Rules

- **R4.** Primary failure: promotion, writes failing ≤ 60 s, no committed transaction lost while a standby was
  synchronous; alert when no standby is synchronous.
- **R5.** One broker lost: no acknowledged message lost (RF 3, min ISR 2, `acks=all`); producer p99 stall ≤ 10 s,
  consumers resume ≤ 30 s.
- **R8 / R9.** WAL archived within 5 min (`archive_timeout` 60 s); daily base backup (proved in T20, not S2).
- **R20.** Kafka clients authenticate with SCRAM-SHA-512 over TLS, one user per service, ACLs limited to its topics;
  Postgres over TLS, one role per service.
- **R47** (context). Isolation check stops an isolated primary.

## Locked Decisions

- **L7.** CNPG ≥ 1.27, three instances, `synchronous: {method: any, number: 1, dataDurability: preferred}`,
  isolation check on with an explicit liveness timeout; Strimzi KRaft, three dual-role nodes.
- **L12.** Barman Cloud plugin, not in-tree `barmanObjectStore` (now doubly required: 1.32 removes in-tree).
- **L19.** No service code change; production TLS/SCRAM settings arrive as environment variables.
- agents.md: pin versions; measure; record.

## Files involved

- New: `infra/platform/spikes/s2-data/` (kind config, manifests, `run.sh`), `infra/platform/config/versions.yaml`
  (pins), `infra/platform/drills/2026-12-26-s2-data.md`.

## Dependencies

- kind, helm; CNPG operator 1.31.x; cert-manager (for the plugin's presence check only); Strimzi 1.2.x with a Kafka
  4.3.x image; one real service image built from this repo (payment: it produces and consumes).

## Acceptance Criteria

- **AC1 (L7, R4):** a three-instance CNPG cluster reports one synchronous standby (`pg_stat_replication.sync_state`
  `quorum`); with both standbys stopped, writes still succeed (preferred) and the cluster reports none synchronous.
- **AC2 (R4):** deleting the primary pod promotes a standby; a writer committing in a loop loses no committed row;
  the write gap is recorded.
- **AC3 (L7, R47):** the isolation check is enabled in the rendered instance spec (live partition is R47's drill,
  not S2).
- **AC4 (R20):** Postgres connections from a client require TLS (`hostssl`) and a role per service works.
- **AC5 (R5, R20):** Strimzi KRaft three dual-role nodes; a topic at RF 3 / min ISR 2; SCRAM-SHA-512 users over TLS;
  a user's ACL refuses a topic it does not own.
- **AC6 (L19):** the payment image, given only environment variables, connects to that Kafka over SASL_SSL and to
  Postgres over TLS; its producer logs `acks = all` (or the actual value is recorded as a finding).
- **AC7 (R5):** one broker deleted during a produce loop: no acknowledged message lost; stall recorded.
- **AC8 (§4e):** idle memory of each CNPG instance and Kafka node recorded.
- **AC9:** versions pinned in `versions.yaml`.

## Tests required

- The recorded run (package.md §8 "Live").

## Open Questions

- If AC6 needs a code change (e.g. a property Spring cannot bind from the environment), that is an L19 amendment for
  the owner.
