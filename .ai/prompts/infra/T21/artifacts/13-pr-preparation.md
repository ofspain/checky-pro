# infra · T21 · Phase 13 — PR Preparation

Phase 12 is **PASS**.

**Title:** `infra(T21): Kafka on Strimzi: three dual-role KRaft nodes across zones, RF 3 / ISR 2, TLS + SCRAM users with ACLs derived from the services' code`

**Commit message:**

```
infra(T21): Kafka on Strimzi, with topics and ACLs derived from the code

Strimzi 1.4.0 runs three dual-role KRaft nodes, one per zone, with RF 3 and
min.insync.replicas 2 on every topic. The one listener is TLS with
SCRAM-SHA-512. Each service's KafkaUser has literal ACLs: Write on the topics
its EventTopics declares, Read on the topics its listeners consume, and its
consumer group. Passwords are generated into SSM, and ESO delivers them and the
cluster CA into each service's namespace.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `gitops/infrastructure/kafka-operator/`, `gitops/infrastructure/kafka/`;
- `gitops/clusters/*/` (the layers);
- `config/*.yaml` (`data.kafka`, the pins);
- `tools/platform-passwords.py` (renamed from `postgres-passwords.py`);
- `tools/kind-base-layer.sh` (the `kafka` stage, anon sampling);
- `.github/workflows/infra.yml`;
- `tools/tests/test_t21_kafka.py`, `test_platform_passwords.py`;
- `drills/2026-12-30-t21-kafka-memory.md`;
- `spec/infra/design.md` §4e, `package.md` 0.3.10.

**Testing performed:**
- CI runs 21 and 23: all 12 jobs green, including the `kafka` stage at the full 2000/s load;
- tools 203 passed, 9 skipped; cdk 138;
- render `--check`, `check_literals`;
- kubeconform, kube-linter, conftest; shellcheck, actionlint; gitleaks.

**Owner items:** none new.

**Specification references:** task 21; R5, R18, R19, R20, R21, R35; L7, L17, L19; D01–D11; IR01–IR15; TR01–TR07.
