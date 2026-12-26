# infra · T01 · Phase 0 — Repository Understanding

## 1. What this task touches

- **`spec/infra/design.md` §4d** — the cost table, marked PRELIMINARY; only the m7g.large rate came from a source
  (two third-party aggregators); the rest are "published AWS rates as last known".
- **`docs/adr/`** — four ADRs (0001 record decisions, 0002 Maven, 0003/0004 narrow KMS exceptions). Format: `# ADR-NNNN:
  title`, a Status line (`accepted · date · …`), then `## Decision` and reasoning sections.
- **`ARCHITECTURE.md`** — §3.1 Edge, §5 Data Layer, §8 AWS Infrastructure carry "Superseded for production" banners
  (7603ac1a). §2 High-Level Topology's diagram also names "CloudFront + WAF + ALB, ingress-nginx on EKS" and
  "Kafka / MSK" and has **no** banner. §9 "Phase 2+ Extension Points (already provisioned)" not yet read for
  infra claims.
- **`infra/README.md`** — banner at the top; body still lists the EKS/MSK/RDS stacks; its database-layout section
  (one database per service, citext, migrating-role grants) is still true and must be kept.

## 2. Established patterns

- Docs claims must be measured before they are committed (agents.md "Measure before you write it down").
- Commit with `git commit -F -` and a quoted heredoc; push after each commit.

## 3. Price sources available, measured 2026-12-26

- **No AWS credentials on this machine** (`~/.aws` absent; the `aws` CLI is only inside the `checky-ansible`
  image). The Price List *query* API (`pricing:GetProducts`) needs credentials, so it is not usable here.
- **The Price List Bulk API's public offer files need none:** e.g.
  `https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/eu-west-1/index.json` answers 200,
  `Content-Length: 448381702` (448 MB). Other services have their own offer files (S3, KMS, VPC for public IPv4,
  data transfer), discoverable from each service's `region_index.json`.

## 4. Testing conventions

- A docs task's evidence is the measurement itself: the script that reads the offer files, its output, and each
  table row citing the SKU/price dimension it came from.

## 5. Known gaps / unknowns

- I do not know which offer file carries public IPv4 address charges (EC2 or VPC) or inter-AZ data transfer
  (EC2 or AWSDataTransfer): to be found from the files, not assumed.
- I do not know the 1-year Compute Savings Plan rate for m7g.large without the Savings Plans offer file; it has its
  own bulk file (`savingsPlan` offers) to be checked.
- The storage growth model (R51) needs data the platform does not have yet (no production traffic); T01 can only
  state the model's shape and today's measured sizes from the local stack.
