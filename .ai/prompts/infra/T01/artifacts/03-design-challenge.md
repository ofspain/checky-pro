# infra · T01 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T01 — Re-measure and record |
| **Target** | `.ai/prompts/infra/T01/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-26 |

Adversarial review of the T01 implementation brief before it is frozen. No code is written and no live resource is touched. Findings are for the human owner to fold into the brief at Phase 4.

---

## Findings

### T1-D01 — Most of the §4d table is quantities, not prices; T01 can only measure rates (High)

- **Evidence**: `spec/infra/design.md:244-267` labels the whole table as **PRELIMINARY**; lines 248-250 say only the `m7g.large` rate is partly measured and the rest are "published AWS rates as last known"; the table rows include guessed quantities (`230 GB`, `~250 GB`, `~100 GB`, `small`). The TIB says "Pull current prices from the AWS Price List API for every row".
- **Issue**: The brief treats the table as a price-fetching task, but the majority of the uncertainty is in usage quantities, not unit rates. Fetching prices will not make the `$246` total reliable if the quantities are still guesses. Removing the PRELIMINARY banner just because rates are refreshed would be misleading.
- **Recommended brief amendment**: Split the deliverable into (a) a **measured rate card** (unit rates with AWS offer-file URL, version and SKU) and (b) a **cost model** that applies assumed quantities to those rates. Keep the PRELIMINARY banner on the total until quantities are measured in T27. Record every assumption (e.g., 250 GB cross-AZ) in the drill record.
- **Confidence**: High.

### T1-D02 — The largest line item uses a third-party aggregator, not the AWS Price List API (High)

- **Evidence**: `spec/infra/design.md:248-249` states the `m7g.large` rate is "from two third-party price aggregators (DoiT, DevZero, 2026-12-26), not from AWS". `spec/infra/agents.md` says "Measure before you write it down... run it or read the primary source, and say which."
- **Issue**: The most expensive row is not sourced from the primary source the TIB names. Aggregators can lag, include reserved rates, or reflect a different region. This directly violates the standing rule.
- **Recommended brief amendment**: Add an explicit AC: `prices.py` must fetch the on-demand Linux/Shared tenancy SKU for `m7g.large` in `eu-west-1` from the AWS EC2 offer file and record the offer version, SKU and rate. Third-party sites may be used only as a sanity cross-check, not as the cited source.
- **Confidence**: High.

### T1-D03 — The Compute Savings Plan row is not in the standard EC2 offer file (Medium)

- **Evidence**: `spec/infra/design.md:263` shows a "with 1-year Compute Savings Plan" total using `m7g.large ~0.066/h`. The AWS Price List API keeps Savings Plans rates in a separate offer family (`savingsPlan/v1.0/aws/AWSComputeSavingsPlan/...`) and the rate depends on term, payment option and instance family.
- **Issue**: If `prices.py` only downloads the EC2 offer file, the savings-plan row will remain an estimate or be silently omitted, yet it is presented as part of the corrected table. The owner may think the `$192` figure is measured when it is not.
- **Recommended brief amendment**: Either add an explicit AC to fetch the Savings Plans offer file for the `m7g` family in `eu-west-1` (1-year, no-upfront, Compute Savings Plan) and record the rate, or drop the savings-plan row from the measured table and move it to the growth-model appendix as a forecast.
- **Confidence**: High.

### T1-D04 — EBS gp3 IOPS and throughput are not priced (Medium)

- **Evidence**: `spec/infra/design.md:255` prices gp3 as `230 GB × 0.088` with no mention of provisioned IOPS or throughput. gp3 pricing has three components: storage, IOPS above 3,000 and throughput above 125 MB/s.
- **Issue**: If Postgres or Kafka volumes are provisioned with extra IOPS/throughput, the EBS line will be wrong. Even if baseline is used, the unit rate `0.088` should be the storage-only rate, and the table should say so.
- **Recommended brief amendment**: Split EBS into "gp3 storage" (measured rate per GB-month), "gp3 extra IOPS" and "gp3 extra throughput" (estimate or measure if provisioned). Include these in the growth model so volume resizing in T27 updates the forecast automatically.
- **Confidence**: Medium.

### T1-D05 — S3 request, lifecycle and retrieval costs are missing (Medium)

- **Evidence**: `spec/infra/design.md:258` shows S3 as `~100 GB × 0.023 + requests` with no row for request tiers, lifecycle transitions, Glacier Instant Retrieval storage/retrieval, or data-transfer-out. `spec/infra/requirements.md:150-151` (R51) requires Object Lock objects move to Glacier Instant Retrieval after 90 days.
- **Issue**: The `$4` S3 line is dominated by storage and ignores the request/retrieval economics that R51 introduces. At launch volume this may be small, but the growth model cannot be correct without them.
- **Recommended brief amendment**: Add measured rows for S3 Standard storage, S3 Glacier Instant Retrieval storage, PUT/GET request tiers, lifecycle transition cost and Glacier retrieval cost. The growth model should apply these to monthly object counts.
- **Confidence**: Medium.

### T1-D06 — KMS API request volume is not modeled (Medium)

- **Evidence**: `spec/infra/design.md:259` shows KMS as `3 keys × 1.00 + requests` with no estimate of request volume. `spec/infra/design.md:238-242` and `spec/infra/requirements.md:43-45` (R13, R16) mean S3 default encryption, EBS encryption and SSM External Secrets Operator all call KMS.
- **Issue**: KMS request costs scale with object writes and parameter reads. A busy payment service could generate enough requests to make this line non-trivial, yet the table gives it no quantity.
- **Recommended brief amendment**: In the growth model, estimate monthly KMS requests by source (S3 PUTs, SSM parameter reads, EBS volume operations) and apply the measured per-10,000-request rate. Document it as an estimate until T27 provides real request counts.
- **Confidence**: Medium.

### T1-D07 — The "ECR, SES, CloudWatch, SSM" row is a guess that could consume the headroom (Medium)

- **Evidence**: `spec/infra/design.md:260` shows this combined row as `small | 3.0`. `spec/infra/design.md:217-230` lists many paged alerts; `spec/infra/design.md:115` (notification) uses email; images will live in ECR; SSM is the secrets store.
- **Issue**: `$3` is not a measurement. SES alone could exceed that at moderate email volume; CloudWatch status-check alarms are per-alarm-month; ECR storage grows with image count. The `$54` headroom is fragile if these lines are undercounted.
- **Recommended brief amendment**: Break the row into measured unit rates for ECR storage (per GB-month), SES email delivery (per 1,000 emails), CloudWatch alarms/status checks (per alarm-month) and SSM API calls (per 10,000). Estimate quantities separately and show the arithmetic.
- **Confidence**: Medium.

### T1-D08 — The storage growth model lacks a defined schema and update mechanism (High)

- **Evidence**: `spec/infra/requirements.md:150-151` (R51) requires a storage growth model per bucket and volume, re-measured monthly. The TIB says output includes "the growth model's first version" but does not define its inputs, formula or how it is updated.
- **Issue**: Without a schema, the model will be an ad-hoc note and will not be re-measurable monthly. It will also not feed the budget forecast required by R51.
- **Recommended brief amendment**: Define the model as a small script (e.g., `infra/platform/tools/growth-model.py`) with named inputs: receipts/month and average size, observations/month and average size, retention period, Glacier transition days, backup volume; and outputs: monthly storage by class, request cost, forecast for 12 months. Add an ADR note that the model is rerun monthly and the result is committed to `infra/platform/drills/`.
- **Confidence**: High.

### T1-D09 — ADR-0005 should record operational burden and risks, not only cost (Medium)

- **Evidence**: `spec/infra/design.md:5-10` (L1) justifies self-managed Kubernetes mainly by avoiding the EKS control-plane fee. The same spec then adds L8–L15 (self-built OIDC, pod identity, etcd backups, Flux, observability, certificate rotation, runbooks). `infra/platform/drills/2026-12-26-s2-data.md` (S2 run 4) shows a starved CNPG operator can prevent failover.
- **Issue**: An ADR that only repeats the cost argument hides the real trade-off: USD ~73/month saved in exchange for owning control-plane HA, etcd restore, operator sizing and node replacement. If the owner later asks why managed services were rejected, the reasoning will be incomplete.
- **Recommended brief amendment**: Structure ADR-0005 with sections for Context (EKS/k3s considered), Decision (kubeadm on three m7g.large), Consequences (cost, ops burden, required drills), Risks (operator starvation, 30-minute node replacement, upgrade complexity) and a Revisit trigger (ceiling breach, failed drills, T27 memory shortfall).
- **Confidence**: High.

### T1-D10 — The ARCHITECTURE.md rewrite should include the build order and high-level diagram (Medium)

- **Evidence**: `spec/infra/tasks.md:20-22` says T01 rewrites `ARCHITECTURE.md` §3.1, §5, §8 "to match this spec". The TIB adds §2 per OQ-T01-1 (recommendation (a)). Neither mentions §10 "Build Order". `ARCHITECTURE.md:282-290` still lists EKS, RDS, MSK and a 12-week build order that does not match `spec/infra/tasks.md`.
- **Issue**: If §2–§8 point to self-managed Kubernetes but §10 still describes the old EKS build, the document contradicts itself. Readers will not know the actual foundation tasks.
- **Recommended brief amendment**: Add §10 to the rewrite scope. Replace the old build order with a short pointer to `spec/infra/tasks.md` and note that the detailed task plan lives there. If OQ-T01-1(a) is "fully update the diagram", also update the surrounding paragraph.
- **Confidence**: Medium.

### T1-D11 — Measured rates should feed the config file, not only a static table (Medium)

- **Evidence**: The TIB outputs `prices.py` and the corrected §4d table. `spec/infra/requirements.md:120-122` (R35) says every configurable value lives in `infra/platform/config/<env>.yaml`. `spec/infra/tasks.md:51` (T10) creates AWS Budgets alerts at 80/100% of USD 300.
- **Issue**: If unit rates live only in a Markdown table, the budget alerts and any cost checks in CDK will drift from the measured rates. The same value will be typed twice.
- **Recommended brief amendment**: Have `prices.py` write a machine-readable `infra/platform/config/rates.yaml` (rate, SKU, offer version, region) in addition to the drill record. T02's config schema should include a `rates` section, and T10's budget alerts should read from it.
- **Confidence**: Medium.

### T1-D12 — No AC requires the drill record to cite source metadata for every row (Medium)

- **Evidence**: The TIB lists AC1–AC5 but does not show them. Its required test only says "`prices.py` rerun reproduces the record's numbers for the named offer versions."
- **Issue**: Reproducibility is necessary but not sufficient for `agents.md`'s "say which source". A reader of `design.md` needs to see, per row, the offer file URL, offer version and SKU without re-running the script.
- **Recommended brief amendment**: Add an AC that every corrected table row includes the AWS offer-file URL, offer version and SKU (or rate code) in the drill record. The human-readable table in `design.md` can show only the rate, but the drill record must show the source.
- **Confidence**: Medium.

### T1-D13 — Cross-AZ data transfer quantity is an undocumented guess (Medium)

- **Evidence**: `spec/infra/design.md:257` prices "Data between AZs" at `~250 GB × 0.02`. There is no source or calculation for the 250 GB figure.
- **Issue**: Kafka RF 3 across three AZs, Postgres replication, and service calls all generate cross-AZ traffic, but the total depends on payload sizes and replication patterns. A 250 GB guess could be off by an order of magnitude.
- **Recommended brief amendment**: Document the derivation (e.g., 100 GB Kafka replication + 100 GB Postgres WAL/replication + 50 GB service traffic) or mark the quantity as a placeholder. Add the formula to the growth model so it updates with message volume and WAL size.
- **Confidence**: Medium.

### T1-D14 — Public IPv4 cost may depend on whether Elastic IPs are used (Low)

- **Evidence**: `spec/infra/design.md:11-18` (L2) says instances have fixed private addresses and sit in public subnets; the table counts `3 × 0.005/h × 730 = 11.0` for public IPv4. `spec/infra/design.md:31-35` (L5) says nodes have no inbound internet path; Cloudflare Tunnel dials out.
- **Issue**: Auto-assigned public IPv4 addresses are charged at `$0.005/h`, but Elastic IPs attached to running instances are free. If the design later adds Elastic IPs for stable tunnel egress, the cost line changes.
- **Recommended brief amendment**: State in the drill record that the cost assumes auto-assigned public IPv4, and record the EC2 SKU used. If T05/T06 chooses Elastic IPs, update the row.
- **Confidence**: Low.

### T1-D15 — The TIB does not say what happens if the measured total exceeds USD 300 (Medium)

- **Evidence**: `spec/infra/requirements.md:127-128` (R38) sets a USD 300 ceiling. The TIB measures prices but has no escalation rule. The current table shows `$246` on-demand, leaving `$54` headroom.
- **Issue**: If measured rates push the total above `$300` before any growth, T01 must stop and escalate rather than silently adjust quantities or assumptions to fit.
- **Recommended brief amendment**: Add an AC: if the measured on-demand cost at the assumed quantities exceeds `$300`, the task ends with a blocker for the owner; it does not reduce quantities or change the design to make the table fit.
- **Confidence**: Medium.

---

## Open Questions

No finding conflicts with a LOCKED decision or `agents.md`. The central tension is that T01 is framed as "re-measure prices" but the real uncertainty is usage quantities. The brief should be explicit about which numbers are measured (rates) and which are still estimated (quantities), and it should hand off the measured rates to T02 (config), T10 (budgets), T27 (capacity) and the monthly growth-model rerun.

---

## Sources

- `.ai/prompts/infra/T01/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T01/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T01/artifacts/02-task-implementation-brief.md`
- `spec/infra/design.md`
- `spec/infra/requirements.md`
- `spec/infra/agents.md`
- `spec/infra/tasks.md`
- `ARCHITECTURE.md`
- `infra/README.md`
- `docs/adr/0001-record-architecture-decisions.md`
