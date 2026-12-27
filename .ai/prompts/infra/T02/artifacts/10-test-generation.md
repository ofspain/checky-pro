# infra · T02 · Phase 10 — Test Manifest

Suites: `pytest infra/platform/tools/tests` (43 T02 tests), `pytest infra/platform/cdk/tests` (7), `conftest verify`
(10 rego tests), and the CI jobs' must-fail fixtures. All pass locally with the pinned tools.

| Test(s) | Verifies |
|---|---|
| `SchemaTest`: both files validate; missing / extra / wrong-type key; spec floors; webhook name pattern; email format; blank owner string; production forbids Spot, rehearsal allows it; file names its own environment; unknown `.yaml` refused; kind minor = production minor; AZs in region; owner keys nullable with `x-required-by` | AC1, AC6, D05, D08, D09, D10, D15, R01, R10, R12 |
| `RenderTest`: every target path declared; one value per section in each target's shape; do-not-edit header; null and blank owner values refused by an emitting target; a given value renders; per-copy rate derived; deriving leaves config alone; literal registry | AC2, D01, D07, R04, R05, R11 |
| `DriftTest`: committed = fresh render; edited generated file; orphan generated file | AC2 (OQ-T02-2) |
| `LiteralsTest`: version in source found; comment not; generated exempt; longer version / AZ name not a match; real tree clean | AC3, D02, R05 |
| `WorkflowPinsTest`: infra.yml fully pinned; every unpinned kind in the fixture; comment not matched | AC8, D04 |
| `ReplacementGuardTest` (real `cdk diff --template` output): both replacements found, tag change not; blocked without `Allow-Replace`; every resource must be named; property-line form; unguarded type passes | §8 replacement guard |
| `ExpectFailTest`: right reason passes; a passing command and a wrong reason are errors | AC7 (all negatives) |
| CDK `StubTest`, `ContextCoverageTest`, `NagCanFailTest` | AC9, D11, R14; cdk-nag can fail |
| rego: good passes; memory limit, request ≠ limit, CPU request, probes, non-root, UID 0 (container, pod, override), non-workloads ignored | D13, R30, R06, R07 |
| CI must-fail fixtures: unpinned workflow, ansible-lint, Molecule at idempotence, kubeconform, kube-linter, conftest, API-server dry run, `nginx -t`, secret canary (3 rules) | AC7 |

**Each guard removed once:** phase 6, 13 rows, all killed (three rows were invalid on the first try, then rerun with
file-derived anchors). Phase 9, five rows (format, copy, blank, unknown env, exact literals), all killed. Clean
control before and after each set.
