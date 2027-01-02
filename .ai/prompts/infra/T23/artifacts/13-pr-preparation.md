# infra · T23 · Phase 13 — PR Preparation

Phase 12 is **PASS**.

**Title:** `infra(T23): observability: VictoriaMetrics, VictoriaLogs (logs and a 90-day audit store), Vector, Grafana, Alertmanager with design 4c's alerts and a runbook each`

**Commit message:**

```
infra(T23): observability with design 4c's alerts, thresholds in config

VictoriaMetrics and vmagent scrape the nodes, the control plane, the
operators and the services. VictoriaLogs keeps pod and node logs for 30
days and the API audit log apart for 90. Vector ships them. vmalert holds
the design 4c alerts with thresholds from config and a runbook each;
Alertmanager reads its webhook URL from a file ESO writes from SSM, in a
layer held until the owner gives Q7. Grafana has a platform dashboard and
one per service. The CNPG exporter reads the outbox and held-payment
figures through grants each service's after-migrate callback gives it.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `gitops/infrastructure/observability{,-agents,-rules,-routing}/`;
- `gitops/infrastructure/postgres/monitoring.yaml`, T21's Kafka CR (`kafkaExporter`);
- `gitops/apps/{auth,payment,crypto}/after-migrate.sql` (the exporter's grants);
- `runbooks/` (29);
- `config/*.yaml` (`observability:`);
- `tools/render.py` (routing), `tools/platform-passwords.py` (Grafana);
- `tools/kind-base-layer.sh` (the `observability` stage), `.github/workflows/infra.yml`;
- `tools/tests/test_t23_observability.py`;
- `spec/infra/design.md` §4e, `package.md` 0.3.10.

**Testing performed:**
- CI run 21: all 12 jobs green, with 78 `ok:` and 18 `measure:` lines from the stage.
- tools 200 passed, 9 skipped; cdk 138;
- render `--check`, `check_literals`;
- kubeconform, kube-linter, conftest; vmalert `-dryRun`; shellcheck, actionlint; gitleaks.

**Owner items:**
- Q7's webhook: its SSM parameter and host.
- OQ-T23-1: the probe's provider.
- OQ-T23-2: the audit store's size, if the task-14 policy audits lease renewals.
- FU-T23-2: a `helm template` check in CI.
- The thinner two-node margin (0.6 GiB, §4e) is recorded, not a decision yet; T27 measures.

**Specification references:** task 23; R18, R19, R23, R35, R36; L17; D01–D12; IR01–IR03; K1–K6; TR01–TR06.
