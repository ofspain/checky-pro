# infra · T17 · Phase 9 — Review Resolution

Kimi's phase-8 file is `08-independent-review.md`. Each finding was checked against the source. Fixes: 53491f4d. The kind
test passes with the new checks.

| ID | Sev | Decision | Reason / change |
|---|---|---|---|
| IR01 kube-system and flux-system not denied | High | **Deferred to task 14 / owner** | Their components (CoreDNS, Cilium, the EBS node plugin, metrics-server, Flux) need per-component allows. A wrong one stops the cluster, and task 14 installs them. Flux's install brings its own policies. Recorded in `gitops/README.md` as **open for the owner**: does R18's "every namespace" include these two? |
| IR02 no IMDS policy | High | **Accept** (Kimi's address was wrong) | R17 names **169.254.169.254**; Kimi's 169.254.169.123 is the Time Sync endpoint (config `hosts.time_server`). `base/imds-deny.yaml` is a `CiliumClusterwideNetworkPolicy`: `egressDeny` to 169.254.169.254/32 for every endpoint, with `enableDefaultDeny` off so it denies nothing else. The two L8 exceptions are on the host network, so they are not endpoints |
| IR03 the EBS controller on the host network | Medium | **Reject** (L8) | L8 locks it: the node role holds the EBS actions and reaches the controller through IMDS, and an IRSA role would contradict it. Rationale, cost and the anti-affinity are recorded in the README |
| IR04 more application namespaces | Medium | **Reject** | `frontend`, `edge`, `observability` and `data` are names no spec or config fixes yet. Each task creates its own. `test_t17_gitops` scans every namespace under `gitops/infrastructure/`, so a later one is held to restricted plus default-deny automatically |
| IR05 AdmissionReview v1beta1 | Low | **Accept** | The v0.6.20 handler decodes `admission/v1` (`pkg/handler/handler.go:34`); now `[v1]` |
| IR06 `tag@digest` | Low | **Accept, as a check** | Measured: each chart's template prints `repository:tag`. The kind test now asserts every running operator container's image carries `@sha256:` |
| IR07 no IMDS test | Medium | **Accept** | kind has no IMDS. A container on kind's network answers on 169.254.169.254 and on 169.254.169.253, and the node routes both to it. Asserts: a pod reaches .253 (the control); pods in `default` and `auth` are refused at .254; the host network reaches .254. A first attempt put the address on the node itself. Cilium counts that as the host entity, which a CIDR rule never selects, so it "failed" for a reason EC2 does not have; corrected |
| IR08 metrics-server override by `printf` | Low | **Accept** | YAML load-edit-dump in the stage copy |
| IR09 `platform-outputs` before any layer | Low | **Accept** | README: no layer reconciles until task 14 applies it (every layer reads it) |
| IR10 infrastructure README | Low | **Accept** | Expanded |
