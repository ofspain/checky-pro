# infra · T14 · Phase 9 — Review resolution

| # | Verdict | Action |
|---|---|---|
| K1 | **Accept, no change.** The policy has no verb list on the Secrets rule or the final catch-all, so every verb other than the read-only ones is at Metadata. The kind stage's ConfigMap create shows the catch-all works | none |
| K2 | **Accept, [L].** The value comes from the same inventory variable as the issuer (`kubeadm.yaml.j2`), so the two cannot drift. STS accepting a projected token is already a task-14 [L] item | none |
| K3 | **Accept, verified.** The encryption-config template task is `no_log: true`; play 1's lookup, generation and store are `no_log` too. Ansible does not log role parameters without `-vvv`, and the template task's `no_log` stops its diff and result | none |
| K4 | **Accept, already met.** `infra-cni` has `prune: false`, so a Kustomization never deletes the HelmRelease it stops listing. Deleting the HelmRelease by hand is an operator action that would uninstall Cilium; that is the runbook's concern (task 24) | none |
| K5 | **Accept, [L].** Flux's v2.10.2 Deployments set `runAsNonRoot`, drop all capabilities and use `RuntimeDefault` seccomp (read from `install.yaml`). Whether any warning appears is seen at the first rehearsal reconcile | none |
