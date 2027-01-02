# infra · T14 · Phase 7 — Self-review

| # | Finding | Evidence | Outcome |
|---|---|---|---|
| S1 | `helm install --wait` on the lone first node may wait for Cilium's second operator replica, which the chart's anti-affinity keeps Pending until a second node joins | `cluster.yml`, Cilium chart's operator anti-affinity | **Fixed:** no `--wait`. The next task waits for the node to be Ready, which needs the agent |
| S2 | The CSR approval checks the signer and the requesting node's username, not the SANs inside the CSR. A compromised node could ask for a serving certificate naming another host | `cluster.yml` approve task | **Accepted, FU-T14-1** (an approver that checks SANs against the node's addresses, as OQ-T14-3 (a) recorded) |
| S3 | `no_log` on init hides kubeadm's error as well as the certificate key | `cluster.yml` | **Accepted, documented:** on a failure, rerun the command by hand on node-0 over SSM and read kubelet's journal. The key is valid for 2 hours and gives control-plane join |
| S4 | Server-side apply always prints `serverside-applied`, so `changed_when` on it always reported a change | part 2 draft | **Fixed before commit:** the small files use client-side apply, which prints `unchanged` |
| S5 | The SSM lookup's `on_missing='skip'` result is read as false when absent. What amazon.aws 12.1.0 returns then (None or empty) is not measured | play 1 | **[L]:** the first rehearsal run generates the key. A wrong reading would fail `kubeadm_encryption_key \| length == 44` in the role, never write a bad key |
| S6 | Flux follows `github.branch` (`main`). Until this branch is merged, a cluster built from it would sync main's older tree | config `github.branch` | **Intended:** the rehearsal runs after the merge (task 11 onwards) |
| S7 | The playbook itself runs in no test; only lint and syntax check | C1 | **Disclosed, [L]:** the three-node init and join are task 14's live items |
| S8 | kind's API server takes the role's files through a kubeadm patch in kind's config, not through `kubeadm.yaml.j2` as a whole. A typo in a kubeadm field name outside those arguments would pass kind | kind stage | **Covered by Molecule:** `kubeadm config validate` refuses unknown fields |
| S9 | The part-1 commit left `tools/generated/config-literals.*.json` out, so CI run 28's config job failed at "rendered files match the config" | run 28 annotations; `git show --stat 3eda4d9e` | **Fixed in part 2** (41eee126 carries both files) |

Checks after the fixes:
- ansible-lint production: passed;
- Molecule `kubeadm`: converge, idempotence, verify;
- kind `control-plane` on the laptop: PASS;
- tools 203 passed, 9 skipped; render `--check` and `check_literals` 0; gitleaks, actionlint and shellcheck clean.
