# infra · T17 · Phase 10 — Test Manifest

Lean (D11; owner, 2026-12-30): one behavioural test that runs the real thing, plus lint and the suites. No mutation
rows.

| AC | Test |
|---|---|
| AC1 layers | kind: each of the four layers reaches Ready in order; storage gets a server dry-run |
| AC2 storage | the storage server dry-run; `test_t17_gitops` (variables); **[L]** a real volume |
| AC3 metrics-server | kind: Ready inside `infra-base` (the kind-only `--kubelet-insecure-tls`) |
| AC4 cert-manager | kind: Ready; it issues the webhook's certificate, which the webhook serves |
| AC5 ESO | kind: Ready; the store is admitted; the controller has its role (**[L]**: SSM) |
| AC6 webhook | kind: a probe pod gets `AWS_ROLE_ARN`, the token file and `AWS_REGION` |
| AC7 R18, R19 | kind: a privileged pod is refused by Pod Security; auth→crypto is refused, then allowed by a policy (the positive control); `test_t17_gitops`: every namespace is restricted with a deny |
| AC8 config | `test_t17_gitops`: every `${var}` exists; `check_literals`; `render --check`; `test_t17_render` (typed) |
| D07 | `test_t17_outputs` (tools: the ConfigMap and 5 refusals; cdk: the output, and role names equal to `naming.role_name`) |

## Added in phase 9

- **R17 (IR02, IR07):** in kind, against an off-node 169.254.169.254: pods in `default` and `auth` are refused; a
  pod reaches the control address 169.254.169.253; the host network reaches 169.254.169.254.
- **IR06:** every running operator container's image has a digest.
