# infra · T21 · Phase 12 — Specification Verification

Evidence:
- CI runs 21 (53147012371) and 23 (53300168908, 7c9ad328), both with all 12 jobs green, and their `kafka` notices;
- `tools/tests/test_t21_kafka.py`;
- `infra/platform/drills/2026-12-30-t21-kafka-memory.md`, with its 2027-01-02 addendum.

All paths are under `infra/platform/gitops/infrastructure/`.

| Requirement | Implemented? | Evidence | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| Strimzi operator (AC1) | Yes | `kafka-operator/` (chart 1.4.0, `watchNamespaces: [kafka]`, restricted PSA provider) | kind: `data-kafka-operator` Ready; "every operator image has a digest" | — | — |
| Three dual-role KRaft nodes, one per zone (AC2) | Yes | `kafka/cluster.yaml` (`KafkaNodePool` `dual`, rack by zone) | kind: "three nodes, three zones"; `ClusterTest` | — | — |
| RF 3, `min.insync.replicas` 2 (AC2) | Yes | `kafka/cluster.yaml`, `kafka/topics.yaml` | `ClusterTest` (internal topics too), `TopicsTest` | — | — |
| R20: TLS listener, SCRAM-SHA-512 (AC3) | Yes | one listener, 9093, TLS, SCRAM | kind: TLS without SCRAM gets no metadata, while SCRAM lists the topics (TR01: the failure is authentication, not TLS) | — | — |
| R20: ACLs per service (AC5) | Yes | `kafka/users.yaml`: literal Write/Read/Describe and groups, derived from the code | `AclTest`; kind: "payment may not write chain.tx.seen", "may not read as another group" | — | — |
| `KafkaTopic`s from each service's `EventTopics` (AC4) | Yes | `kafka/topics.yaml` | `TopicsTest` (parsed from the Java, with a probe) | — | — |
| Credentials and CA (AC6, R21) | Yes | `kafka/credentials.yaml` (ESO from SSM; the CA through a one-Secret Role) | kind: crypto → `chain.tx.seen` → payment as `payment-service`, idempotent `acks=all`, TLS + SCRAM | — | — |
| R18, R19 (AC7) | Yes | `kafka/network.yaml`, restricted namespaces | kind: every flow above passes the allows; "a pod in default cannot reach 9093" | — | — |
| R5: no acknowledged record lost when a broker goes | Yes | RF 3, ISR 2, `acks=all` in the producers (L19) | kind: "3000 acknowledged records with themistra-dual-0 deleted mid-stream; none lost" | [L] the p99 stall and resume | — |
| Design §4e: Kafka's memory under load (AC8) | Yes | `config` `data.kafka.memory_mib` 1280, `heap_mib` 640 | kind run 23 at the full 2000/s: anon peak 842 MiB, the limit never hit, no OOM; the drill record | T27 on AWS | D10 named `memory.peak`, which counts the page cache and reads the limit (run 21); the figure is now `memory.stat` anon (see below) |
| R35 | Yes | `config/*.yaml` `data.kafka` | `check_literals` 0 | — | — |

## The measurement, corrected

- D10 measured `memory.peak`. On the laptop (run 2) it read 776–864 MiB, under the limit.
- On GitHub's runner the load reached its full rate, and `memory.peak` read 1279–1280 on all three brokers (runs 21
  and 23), with no OOM kill and the limit hit 0 times.
- `memory.peak` counts the page cache, which a broker writing 600 MB fills. So the stage now samples
  `memory.stat` (7c9ad328). anon, what the broker cannot give back, peaks at 842 MiB.
- D10's rule still gives 1280, since the heap must be at most half.
- **Unchanged:** the config and the §4e total.
- **Changed:** the §4e row's text, the config comment and the drill record now cite the anon figure (spec v0.3.10).

## The approving engineer's answers

1. **Complete?** Yes.
2. **Every acceptance criterion?** Yes, measured in kind on CI. R5's live stall times are [L].
3. **Any LOCKED decision violated?**
   - No.
   - L7: three nodes.
   - L17: memory = limit.
   - L19: the producers' `acks=all` and idempotence, in code.
4. **Remaining risks:**
   - **The broker figures are from kind on a CI runner.** T27 measures on gp3 with real clients.
   - **The services read the CA at start** (IR04), so a Strimzi CA renewal needs a roll within its 30-day window.
     Task 23's `CertificateExpiry` watches it.
   - **The page cache is capped by the limit**, about 440 MiB per broker beside the JVM. That is enough for this
     load; a read-heavy replay would go to disk.

**PASS**: every criterion is implemented and measured; the memory figure is corrected to one that measures the broker.
