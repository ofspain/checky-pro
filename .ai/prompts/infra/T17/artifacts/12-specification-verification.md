# infra · T17 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

Built to the owner's lean direction (2026-12-30).

| Gap | Verdict | Reason / change |
|---|---|---|
| TR01 no static IMDS test | **Accept** | `test_t17_gitops`: exactly one cluster-wide policy; it selects every endpoint, denies only 169.254.169.254/32, and leaves default-deny off. A cheap guard; the kind run proves the behaviour |
| TR02 static webhook asserts | **Reject** | The kind run checks injection and real refusal behaviour. Asserting the file's own values again is breach-style scaffolding |
| TR03 more namespaces | **Reject** (IR04) | No spec fixes those names. The test scans every namespace in the tree |
| TR04 the kube-system/flux-system exception is undocumented | **False** | `gitops/README.md`, in 53491f4d, as open for the owner |
| TR05 IMDS from an operator namespace | **Reject** | The policy selects every endpoint (`{}`). `default` (no other policy) and `auth` already show that |
| TR06 the EBS controller's host network | **Reject; [L]** | A server dry-run of a HelmRelease does not render the chart's post-renderer; only the live run can show it |
| TR07 IMDSv2's PUT | **Reject** | The policy is CIDR-level; it refuses the connection before any HTTP method. The test checks the connection |
| TR08 a must-fail fixture for the digest check | **Reject** | Scaffolding (owner) |
| TR09 storage fields | **Accept** | The kind script asserts the substituted class: provisioner, Retain, WaitForFirstConsumer, expansion, gp3, encrypted, and the key ARN built from the dummy outputs |
| TR10 layer order | **Reject** | Flux enforces `dependsOn`; a layer cannot apply before its dependency is Ready. The wait order exercises it |
| TR11 a non-numeric account | **Already covered** | The ARN regex needs 12 digits; the "a short account" case refuses it |
| TR12 README | **False** | Expanded in 53491f4d |

## Traceability

| Requirement | Evidence | Tests |
|---|---|---|
| AC1 L14 layers | `infrastructure/layers/layers.yaml` | kind: four layers Ready in order; storage dry-run |
| AC2 storage | `storage/` | kind: the dry-run and the substituted class. **[L]:** a real volume |
| AC3 metrics-server | `base/metrics-server.yaml` | kind: Ready. **[L]:** signed kubelet certificates |
| AC4 cert-manager | `base/cert-manager.yaml` | kind: Ready; the webhook's certificate is issued and served |
| AC5 ESO and store | `secrets/`, `secret-store/` | kind: Ready; role injected. **[L]:** SSM |
| AC6 webhook | `identity/` | kind: role, token and region injected |
| AC7 R18, R19 | `base/namespaces/` | kind: Pod Security refuses; deny with a control. `test_t17_gitops`. **Open:** kube-system and flux-system (owner) |
| R17 | `base/imds-deny.yaml` | kind: refused from `default` and `auth`; the control and the host network reach it. `test_t17_gitops` |
| AC8 config | config, render | `test_t17_gitops` (variables), `check_literals`, `render --check`, `test_t17_render` |

**Remaining risks:**
- every [L] item, on the first rehearsal (task 14 onwards);
- R18's two system namespaces, for the owner;
- task 14's prerequisites, listed in `gitops/README.md`.
