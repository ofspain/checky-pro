# infra · T02 · Phase 9 — Review Resolution

Frozen on the defaults (owner practice, 2026-12-27). OQ-T02-3 → **(a)**: T19's brief proposes the per-route limits
from measured traffic and the owner freezes them there. Every finding was checked against the source.

## Independent review (08)

| ID | Verdict | Reason / change |
|---|---|---|
| R01 `format` not enforced | **Accepted (verified: `"not-an-email"` passed)** | validator built with `FORMAT_CHECKER`; test |
| R02 owner value may be forgotten in TARGETS | **Rejected** | its fix (derive TARGETS from `x-required-by`, or require every owner key in a target) fails every render today, because no target reads an owner value yet. The consumer is where the value is needed, and `config/README.md` says a task adds the path when it reads it |
| R03 JSON-encoded ConfigMap values | **Accepted** | convention in the ConfigMap's header and `config/README.md` |
| R04 `subset` shares objects | **Accepted (verified)** | deep copies; test that deriving for Flux leaves the loaded config unchanged |
| R05 only versions guarded | **Accepted, narrowly** | `nodes.instance_type` and `aws.region` added (distinctive strings; numbers would collide). It found a real duplicate at once: a CDK test typed `"eu-west-1"`, and it now reads the context. A region inside an AZ name is not a match (test) |
| R06 no CPU request rule | **Accepted (R30 requires it)** | rego rule + test; the bad fixture now fails 5 rules |
| R07 `runAsUser: 0` passes | **Accepted** | rule on container UID, falling back to the pod's; tests for container 0, pod 0, and a container overriding a pod's 0 |
| R08 paths filter | **Rejected** | the reviewer agrees the glob matches; naming the file adds nothing |
| R09 kind cluster left behind | **Accepted** | final step `if: always()` deletes it |
| R10 empty strings | **Accepted** | schema `minLength: 1` on owner strings; the renderer refuses blank strings in anything it emits; tests |
| R11 floor division | **Accepted (documented)** | rounding down is deliberate: the copies never allow more than intended in total; stated in `derive` and the README |
| R12 any `.yaml` is an env | **Accepted** | a file whose name is not in the schema's `environment.name` enum is refused (loudly, not skipped); test |
| R13 digest allowlist | **Accepted** | residual risk stated in `gitleaks.toml` |
| R14 CDK keys vs TARGETS | **Accepted** | `REQUIRED` covers `data` and `observability`; a test checks it covers every path the renderer emits for CDK |

## Self-review (07)

SR1 remains (first GitHub run on a PR). SR4 → R03. SR6 → T01 R05 (done). The other SR items are unchanged and no
reviewer objected.
