# infra · T21 · Phase 9 — Review Resolution

Kimi's phase-8 file is `08-independent-review.md`, the last Kimi artifact. From here the owner ended the Kimi gates
(2026-12-30); phase 11 is self-produced.

| ID | Sev | Decision | Reason / change |
|---|---|---|---|
| IR01 brokers' PriorityClass | — | **Reject** (frozen D03) | Data pods take none, as T20's instances. `data-operators` protects the reconcilers |
| IR02 cluster `IdempotentWrite` | — | **Reject, measured twice** | KIP-679. kind run 2 shows crypto (idempotent, `acks=all`) and payment (3000 records, then 547 380 more) producing with topic ACLs only. AclTest enforces it: only `topic`/`group` resources, only Write/Read/Describe |
| IR03 the image helper | — | **Already verified** | `helm template` with the substituted values (phase 5), and the kind digest check on the running pods in `strimzi-system` and `kafka` |
| IR04 CA rotation | — | **Accept, documented** | README: services read `ca.crt` at start, so roll them in Strimzi's 30-day window; task 23 alerts on expiry. A shorter refresh helps nothing for an env var |
| IR05 password rotation | — | **Accept, corrected** | The User Operator changes the SCRAM credential in Kafka; brokers need no restart. Services do. README procedure |
| IR06 the loss check | — | **Reject** | The producer's values are unique integers across all partitions, and the check compares the acknowledged set with the read set, value by value. Partition layout cannot hide a loss. The topic holds no other records then (fresh cluster; payment's other write was refused at `chain.tx.seen`) |
| IR07, IR14 laptop sizing, the fixed heap | — | **Accept, as T27 notes** | README and the drill record |
| IR08 CPU limit | — | **Accept, documented** | Request-only: L17 fixes memory; `agents.md` says nothing on CPU |
| IR09 the operator by namespace | — | **Accept** | Broker ingress from `strimzi-system` now also needs `name: strimzi-cluster-operator` (the chart's pod label; the kind run selected the operator by it) |
| IR10 services by namespace | — | **Defer to task 22** | README, as T20-IR02 |
| IR11 a static operator-values test | — | **Reject** | Restates the file; the behaviour is measured (above) |
| IR12 Kafka users in the password test | — | **Wrong** | `test_platform_passwords.py:28` asserts the four `/themistra/prod/kafka/<svc>` names. `write()` is name-independent and tested |
| IR13 a must-fail digest fixture | — | **Reject** | Scaffolding (owner 2026-12-30), as T20 |
| IR15 a cluster per stage | — | **Accept the trade-off** | Memory forces it (D09) |

## The kind runs

Run 3 covers IR09, the entity operator at 384 MiB and the 60 s consumer timeout, plus a Postgres-stage run of the
same tree (the T20 checks since `KIND_STAGES`). Both are run from a worktree at this commit, so the main checkout
stays free. Results are in phase 10.
