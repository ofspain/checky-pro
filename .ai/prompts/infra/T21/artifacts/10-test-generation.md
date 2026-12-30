# infra · T21 · Phase 10 — Test Manifest

Lean (D11): the kind stage, one static test, lint, and the suites.

| AC | Test |
|---|---|
| AC1 operator | kind: `data-kafka-operator` Ready; every image in `strimzi-system` and `kafka` has a digest. `helm template` checked the chart writes `@digest` |
| AC2 cluster | kind: three nodes on three zones; Ready. `test_t21_kafka` ClusterTest: RF 3 / ISR 2 including internal topics, auto-create off |
| AC3 TLS + SCRAM only | kind: TLS without SCRAM gets no metadata, while the same call with SCRAM lists the topics. Static: one listener, 9093, TLS, SCRAM |
| AC4 topics | `test_t21_kafka` TopicsTest: topics = `EventTopics` values (parsed from Java), every consumed topic declared, with a probe against an empty derivation |
| AC5 ACLs | `test_t21_kafka` AclTest: Write/Read/Describe/group = the code's produce/consume/groups, literal only. kind: payment refused at `chain.tx.seen` (write) and as `t21-other` (group) |
| AC6 credentials and CA | kind: crypto → `chain.tx.seen` → payment as `payment-service`, each with ESO's `kafka-<svc>` and `kafka-ca` in its own namespace. Static: SSM paths, JAAS user, the CA reader's one-Secret Role |
| AC7 network, PSA | kind: everything above passes through the allows, in restricted namespaces; a pod in `default` cannot reach 9093 |
| R5 | kind: 3000 `acks=all` records, one node deleted mid-stream, all acknowledged records read back. **[L]:** the p99 stall and resume times |
| AC8 memory | kind: peaks recorded (`drills/2026-12-30-t21-kafka-memory.md`); config and §4e set from them |
| D06 tool | `test_platform_passwords`: the names now include `/themistra/prod/kafka/<svc>` |

## Added in phase 9

- **IR09:** broker ingress from Strimzi needs the operator's pod label. kind run 3 checks the operator still
  reconciles through it (Ready, the loss test's rejoin).

**Status:** run 2 PASS (kafka). Run 3 (kafka, then postgres, this tree) is running; results in 12.
