# infra · S02 · Phase 0 — Repository Understanding

## 1. Architecture summary

- **Postgres today:** one container (`infra/local/postgres`, the demo's `postgres:16-alpine`), one database per
  service (auth, crypto, payment, notification; `infra/README.md` makes this a requirement because of `citext`).
  Each service connects with `DB_URL`/`DB_USER`/`DB_PASSWORD`; Flyway runs as a separate container per service
  (`migrate-<svc>`) as the owner role, the app runs as `<svc>_app` with table-level grants.
- **Kafka today:** one KRaft broker, PLAINTEXT, `KAFKA_BOOTSTRAP_SERVERS`. Topics used (read from each
  `EventTopics.java`): `auth.email.requested`, `auth.security.audit`, `auth.user.lifecycle`,
  `chain.provider.degraded`, `chain.tx.{seen,confirmed,finalized,reorged}`, `payments.invoice.created`,
  `payments.payment.{seen,finalized}`, `payments.receipt.issued`.
- **Production target:** CloudNativePG (L7: three instances, quorum sync `any 1`, `dataDurability: preferred`,
  isolation check, Barman Cloud plugin per L12) and Strimzi KRaft (three dual-role nodes, RF 3, min ISR 2,
  SCRAM-SHA-512 over TLS, one user and ACL set per service; R5, R20).

## 2. Existing code this task touches

- Nothing under `infra/platform/`. S2 creates `infra/platform/spikes/s2-data/` and
  `infra/platform/drills/2026-12-26-s2-data.md`, and writes the measured pins into
  `infra/platform/config/versions.yaml` (the config file proper is T02's; S2 records pins only).

## 3. Established patterns

- Service client settings (measured): all four set `spring.kafka.bootstrap-servers=${KAFKA_BOOTSTRAP_SERVERS:…}`
  and nothing else for security — **no `security.protocol`, no SASL, no truststore, no explicit `acks`**. Producer
  `acks` and idempotence are therefore the Kafka client defaults. Postgres: `DB_URL` default has no `sslmode`;
  Hikari pool 10, connection timeout 5000 ms in each service.
- L19 forbids service changes beyond its list, so production Kafka and Postgres TLS must be reachable through
  environment variables alone (Spring relaxed binding of `spring.kafka.*` and `spring.kafka.properties.*`).

## 4. Testing conventions

- Spike evidence is a recorded live run with versions, commands and observed results.

## 5. Facts, measured 2026-12-26 from release announcements

| Item | State |
|---|---|
| CloudNativePG | 1.31.0 released 2026-12-10 (with 1.30.3). 1.31 is the **last** minor with native Barman Cloud; 1.32 removes it. 1.30 added a Lease serialising promotion; 1.31 holds promotion until a replica has all the data (postgresql.org announcement) |
| Barman Cloud plugin | needs CNPG ≥ 1.26 and cert-manager |
| Strimzi | 1.2.0 newest (GitHub releases, Red Hat digest Aug 2026); Strimzi 1.0 dropped the v1beta2/v1beta1/v1alpha1 APIs (only `v1`); KRaft only; images for Kafka 4.2.x and 4.3.x. Kafka 4.4.0 exists upstream, Strimzi support for it unconfirmed |
| kind, helm | not installed |

## 6. Known gaps / unknowns

- I do not know whether a real service image connects to Kafka over SASL_SSL/SCRAM-SHA-512 with environment
  variables only (the JAAS config and truststore through relaxed binding). This decides whether L19 holds.
- I do not know Kafka's client-default `acks` in the version the services ship; R5 assumes `acks=all`. To be read
  from the running producer's logged config.
- I do not know the memory of a dual-role Strimzi node and a CNPG instance at idle on this footprint (design §4e
  placeholders 1280 and 768 MiB).
- `dataDurability: preferred` behaviour with one standby down, and the isolation check firing, can only be shown
  with three instances; kind on this machine can host three small instances on one node (topology spread relaxed
  for the spike).
