# infra · T20 · Phase 13 — PR Preparation

**Title:** `infra(T20): Postgres on CloudNativePG: zoned, quorum-synchronous themistra-pg, four databases with owner/app roles, passwords from SSM, WAL and daily backups via IRSA`

**Testing:**
- `tools/kind-base-layer.sh` (four nodes; base and data stages): run 7 PASS, 26 checks. The test's ObjectStore turns off boto3's default checksums for LocalStack only;
- tools and cdk suites;
- render `--check`, `check_literals`, `check_workflow_pins`;
- kubeconform, kube-linter, conftest;
- shellcheck.

**References:** task 20; R8; R9; R18; R19; L7; L12; L13; L14; L17; D01–D11; IR01–IR15; TR01–TR14.

**Fixed in T17 along the way:** webhook allows admit `remote-node` (measured on four nodes).

**Follow-ups:**
- task 22: `_app` grants, egress, the pod label;
- task 23: the alerts and scraping;
- task 26: the PITR drill;
- tasks 11 and 14: run `postgres-passwords.py`.

## Close

**T20 CLOSED PASS** (2026-12-30): kind run 7 PASS; tools 164; cdk 138; lint clean.
