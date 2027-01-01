# infra · T23 · Phase 9 — Review Resolution

Self-produced (owner, 2026-12-30). This resolves phase 8's findings and the defects CI's kind runs found after it.
The `observability` stage (stage apps plus T23's four layers) is reaped for memory on this 8 GiB machine, so it
ran on GitHub's runners; the defects below are from CI runs 13–19. Run 20 (0e89274b) was green in all 12 jobs.

## Phase 8's findings

| ID | Decision | Reason / change |
|---|---|---|
| IR01 Pod Security `restricted` refuses five pods | **Accept, fixed in phase 8** | Security contexts on VictoriaMetrics, vmagent, vmalert and both VictoriaLogs. The kind runs confirm it: every observability layer became Ready (runs 14–20) |
| IR02 two containers without a memory limit | **Accept, fixed in phase 8** | `config_reloader` 32, `grafana_sidecar` 128 |
| IR03 kubelet and cAdvisor scrapes need signed kubelet certificates | **Accept; kind stand-in, handoff to task 14** | `up{job="kubelet"}` and `up{job="cadvisor"}` are 1 in the runs |
| Disclosed gap: CI renders no chart | **Proven real; follow-up FU-T23-2** | K2 below is a chart render that only a running cluster caught; a `helm template` check in CI would catch it before kind. Not built (owner's lean rule); put to the owner |

## Defects the kind runs found (CI)

| ID | Sev | Decision | Reason / change |
|---|---|---|---|
| K1 Grafana OOMKilled at 192 MiB | High | **Accept, fixed** (07e1fc5e) | CrashLoopBackOff. Measured on the pinned image: under 192 MiB it is OOMKilled (exit 137) in its startup migrations, even with no provisioning; unlimited, it settles at 326–333 MiB (60 samples over 3 min). Now 384 in both configs |
| K2 Vector never created | High | **Accept, fixed** (f8dafc72) | The chart copies `image.tag` into `app.kubernetes.io/version`, and `0.64.0-debian@sha256:…` is not a valid label, so the API server refused the DaemonSet and both Services. The digest moved to the chart's `image.sha`; the image is still pinned. Reproduced and confirmed on a one-node kind cluster |
| K3 Vector exits 78 | High | **Accept, fixed** (b025ea38) | `current_boot_only: false` is refused with journalctl from systemd 250–257, and the debian image has 257. `vector validate` passed it; only a running pod finds it. Reproduced on a two-node Cilium kind cluster with the agents' policies. Now this boot only (the default): journal lines a reboot cut off before shipping are not sent; pod logs and the audit file are unaffected. Both pods then ran 2.5 min with 0 restarts |
| K4 `kubelet_volume_stats_*` absent | — | **Accept, kind limitation** (c2e118e9) | Measured: a bound PVC written with 5 MiB gives 0 series in kind (local-path volumes are hostPath). EBS CSI reports them on the real cluster, where `VolumeUsage` reads them; the rule itself evaluates without error in the stage |
| K5 the custom queries return nothing | High | **Accept, fixed** (c53dd4e3) | CNPG 1.31 runs them as `cnpg_metrics_exporter` (`pg_monitor` only, read-only), which could not CONNECT. Each service's afterMigrate callback grants it CONNECT, the schema's USAGE, and SELECT on exactly the tables `monitoring.yaml` reads. Measured on Postgres 18 with all 11 payment migrations: before, refused; after, both queries answer; writes and other tables still refused. OutboxBacklogAge and HeldPaymentsOpen would otherwise have had no data in production |
| K6 `datname` empty | High | **Accept, fixed** (0e89274b) | The claim that CNPG adds `datname` to a `target_databases` query was wrong. Its docs' examples select `pg_catalog.current_database() AS datname` as a LABEL; the three outbox queries now do. OutboxBacklogAge groups and names by it |

Diagnostics added on the way: restarting containers' last exit and previous log (`crashing()`), and non-Ready
HelmReleases' messages, both inside the failure annotation.

## The §4e figures

Grafana's 384 (K1) takes the §4e row "VictoriaMetrics, VictoriaLogs, Grafana, Alertmanager" past its 1100. The
measured peaks come from the next green run's notices (phase 10), and the row is corrected in phase 12.

## Checks after the fixes

tools suite 200 passed, 9 skipped; render `--check` clean; check_literals 0; kubeconform 0 invalid; kube-linter
clean; conftest 1872/1872; shellcheck and actionlint clean. CI run 20: all 12 jobs green.
