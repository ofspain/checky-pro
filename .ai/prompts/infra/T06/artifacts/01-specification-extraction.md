# infra · T06 · Phase 1 — Specification Extraction

**Task 6:** VPC across three AZs, public subnets only, no NAT gateway, S3 gateway endpoint, the node security
group with intra-group rules only and no internet ingress (L5, R14). Never edit a security-group description.

**Scoped:**
- L5.
- R14 [S].
- R48 [S].
- R39 and R11/L6, inherited.
- R15 [L] is recorded at task 11.

## Acceptance criteria (derived)

- **AC1:** one VPC, with one public subnet in each configured AZ (three). The default route goes to an internet
  gateway. There is no NAT gateway, no private subnet and no interface endpoint.
- **AC2:** instances launched in the subnets get a public IPv4 address, which they need to reach the internet
  without NAT (L5). Cost §4d already counts it.
- **AC3:** the node security group:
  - **Ingress:** only from itself, on all protocols.
  - **Egress:** allowed, with NetworkPolicy and Cilium narrowing it in-cluster.
  - **Description:** pinned, and never edited.
- **AC4:** R14 holds across **every** stack: no ingress from `0.0.0.0/0` or `::/0` in any security group or rule
  resource. The test is written over the harness, so the cluster and ops stacks inherit it.
- **AC5:** an S3 gateway endpoint on the subnets' route tables. Its policy is limited per R48, as resolved in
  phase 4.
- **AC6:** the VPC default security group allows nothing.
- **AC7:**
  - Every new resource type is classified for the replacement guard.
  - cdk-nag is clean, with any acknowledgement carrying a written reason.
  - `exports.<env>.json` shows the values the cluster stack will import.
- **AC8:** every network value (CIDR, flow-log settings if any) comes from the config file. None is typed in
  code (`check_literals` stays at 0).
