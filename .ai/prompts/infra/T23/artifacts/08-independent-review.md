# infra · T23 · Phase 8 — Independent review

Self-produced. The owner ended the Kimi gates on 2026-12-30. This is an adversarial pass over what the build feeds
into the charts, not over my own values. Every chart was rendered with `helm template` from its substituted
HelmRelease, and each rendered pod was checked (`$S/psa-check.py`).

| # | Finding | Evidence | Fix |
|---|---|---|---|
| IR01 | **Pod Security `restricted` would refuse five pods**, so the `observability` layer could never become Ready: VictoriaMetrics, vmagent, vmalert (none had `runAsNonRoot`, seccomp, `allowPrivilegeEscalation: false` or `drop: [ALL]`) and both VictoriaLogs (no seccomp). The charts' defaults are not restricted, and nothing in CI renders the charts: kubeconform, kube-linter and conftest read the HelmRelease, not what it creates. | the rendered StatefulSets and Deployments | `podSecurityContext` (uid 1000, fsGroup 2000, RuntimeDefault) and `securityContext` (read-only root, no escalation, drop ALL) on all five. Rendered again: every container passes. Each write path is a mounted volume (`/storage`, `/tmpData`). |
| IR02 | **Two containers had no memory limit:** Alertmanager's config reloader and Grafana's dashboard sidecar | the same render | `observability.memory_mib.config_reloader` 32 and `grafana_sidecar` 128 in config (schema updated), as request = limit |
| IR03 | **The kubelet and cAdvisor scrapes verify against the cluster CA.** That holds only once kubelets serve signed certificates (task 14: `serverTLSBootstrap`). kind's are self-signed, so `up` would be 0 there, and the stage requires 1. | `scrape.yaml`; T17's metrics-server needs `--kubelet-insecure-tls` in kind for the same reason | kind stand-in only: those two jobs skip verification in the staged copy. Production keeps `ca_file`. Handoff to task 14: signed kubelet certificates are what these scrapes need. |

**Checked and kept:**
- **Alertmanager:**
  - the rendered config routes to `ops`, whose `url_file` is `/etc/alertmanager/webhook/url`;
  - the Secret is mounted optional and as a directory, without `subPath`, so a URL that ESO delivers later reaches the running pod;
  - the kind stage applies the routing layer after Alertmanager is up, which is production's order.
- **vmagent's ClusterRole** has `nodes/metrics` (the kubelet scrape) and endpointslices.
- **Each service's port is named `http`**, as the scrape job keeps. The numbers (8080, 8080, 8083, 8082) are the ones vmagent's egress lists.
- **`/actuator/prometheus` is public** in auth's and payment's `PublicEndpoints`; the CNP restricts callers.
- **vmalert:**
  - its datasource, remote read and write, and notifier are the in-cluster services;
  - the VictoriaMetrics CNP admits it, and the Alertmanager CNP admits it.

**Disclosed gap.** CI does not render the charts, so a chart default that breaks Pod Security, or a container without a limit, reaches CI only as a kind failure, and a missing limit not even then. A helm-template check in CI would close it, but it needs the chart repositories at CI time. It is not built here, under the owner's lean rule. The kind stage covers Pod Security, because a refused pod leaves its layer not Ready.

**After the fixes:**

| Check | Result |
|---|---|
| tools suite | 190 passed, 9 skipped |
| render `--check` | 0 |
| check_literals | 0 |
| kubeconform | 224 resources, 0 invalid, 0 errors |
| kube-linter | clean |
| conftest | 1458/1458 |
| shellcheck | clean |
