# Themistra — Phase 1 System Architecture

**Status:** Approved baseline · **Date:** 2026-07-11
**Scope:** Phase 1 (Blockchain Payment Verification) with explicit extension points for Phases 2–5.

---

## 1. Design Principles

1. **Non-custodial by design.** Themistra never holds user funds and never manages user private keys. The only cryptographic keys we own are platform attestation keys. This is our biggest security advantage — protect it.
2. **The product is the attestation.** The core threat is not "attacker steals funds" (there are none) but **"attacker makes Themistra attest to something false"** or **"someone credibly claims our records were altered."** Every architectural decision below is weighed against those two failures.
3. **Deliberately over-built where it can't be retrofitted.** We are not building a throwaway MVP. Multi-provider verification, KMS-based signing, and tamper-evident records are day-one investments because they are nearly impossible to add credibly later.
4. **Lean where it can be retrofitted.** Chain count, notification channels, and feature breadth start small. Launch with 2 chains done rigorously, not 6 done shallowly.
5. **Boundaries drawn for Phase 2+.** The intelligence engine, dispute resolution, and reputation systems arrive as *new consumers of existing events*, not rewrites.

---

## 2. High-Level Topology

Production runs on self-managed Kubernetes across three EC2 nodes, one per Availability Zone in eu-west-1. Postgres
and Kafka run in the cluster. The full design is [`spec/infra/`](spec/infra/package.md), and the decision is
[ADR-0005](docs/adr/0005-production-on-self-managed-kubernetes.md).

```mermaid
flowchart LR
    subgraph Clients
        RN[React Web App<br/>mobile-first]
    end

    subgraph Edge
        CF[Cloudflare<br/>DNS, TLS, free plan]
        TUN[Cloudflare Tunnel<br/>2 × cloudflared, dials out]
        GW[NGINX Gateway Fabric<br/>Gateway API: routes, rate limits]
    end

    subgraph Cluster["Kubernetes (kubeadm), 3 × m7g.large, one per AZ"]
        AUTH[Auth Service<br/>Spring Boot + Spring Security]
        PAY[Payment & Verification Service<br/>Spring Boot — core domain]
        CRYPTO[Crypto Service<br/>chain adapters + watchers]
        NOTIF[Notification Service]
        PG[(PostgreSQL<br/>CloudNativePG, 3 members<br/>database per service)]
        KAFKA{{Kafka<br/>Strimzi KRaft, 3 members}}
    end

    subgraph AWS
        S3[(S3 Object Lock<br/>WORM receipts/evidence<br/>+ backups)]
        KMS[AWS KMS<br/>attestation keys]
    end

    RN --> CF --> TUN --> GW
    GW --> AUTH
    GW --> PAY
    PAY <-->|REST: watch requests| CRYPTO
    CRYPTO -->|chain events| KAFKA
    PAY -->|domain events| KAFKA
    KAFKA --> NOTIF
    KAFKA --> PAY
    AUTH --> PG
    PAY --> PG
    CRYPTO --> PG
    NOTIF --> PG
    PAY --> S3
    PG -->|WAL + base backups| S3
    CRYPTO --> KMS
```

Four backend services (the agreed minimum layout) plus the **Payment & Verification Service**, which owns the actual product domain, and a **lean edge layer** (Cloudflare, a tunnel and a Gateway API gateway — configuration, not a service) so the frontend talks to one origin. No instance accepts a connection from the internet: the tunnel dials out.

---

## 3. Services

### 3.1 Edge / API Gateway — lean start

- **Decision (2026-07-11, edge amended 2026-12-26):** start lean. No gateway *service*; the edge is configuration: **Cloudflare (free plan) → Cloudflare Tunnel → NGINX Gateway Fabric (Gateway API) → services** ([`spec/infra/`](spec/infra/package.md) L9). The community ingress-nginx controller is retired upstream; NGINX stays as the data plane through Gateway Fabric. CloudFront, WAF and an ALB are not used.
- **Gateway duties:** path-based routing to services (`HTTPRoute`), per-route rate limits, request size limits, header sanitization — all declarative, proved in spike S1 (`infra/platform/drills/2026-12-26-s1-gateway.md`). Routes and limits are in `spec/infra/design.md` §4c.
- **JWT validation lives in each service** (Spring Security OAuth2 resource server against the Auth Service's JWKS endpoint). This is required regardless of gateway choice — zero trust: no service assumes the edge authenticated the caller. Edge-level JWT rejection is a later optimization, not a security boundary.
- **Graduation triggers** for a dedicated gateway (Spring Cloud Gateway or similar): merchant API-key management, the Phase 5 partner-facing API plane, or real BFF response-aggregation needs. Until one arrives, a gateway service is ceremony. The migration is clean because no domain logic ever lives at the edge.

### 3.2 Auth Service (Java Spring Boot)

- **Role:** Registration, login, MFA, session/token issuance, user profile, API keys for merchant integrations.
- **Tech:** Spring Boot + Spring Security + Spring Authorization Server (OAuth2/OIDC issuer). Tokens are short-lived JWTs + rotating refresh tokens.
- **Data owned:** `auth` schema — users, credentials, MFA enrollment, API keys (hashed), sessions.
- **Notes:**
  - MFA (TOTP) from day one for any account that can create invoices — account takeover on a trust platform is reputational damage.
  - Publishes `user.registered`, `user.suspended` events to Kafka.
  - Web2 security posture (Spring Security, OWASP ASVS practices) is considered sufficient here, per team decision.

### 3.3 Payment & Verification Service (Java Spring Boot) — **core domain**

- **Role:** Owns everything Phase 1 actually sells:
  - Invoice creation and lifecycle
  - Payment records and the verification state machine
  - Tamper-proof receipt issuance
  - Tax-ready transaction history and exports
- **Verification state machine (per payment):**

  `CREATED → WATCHING → SEEN → CONFIRMING → FINALIZED → ATTESTED`
  with explicit reversal transitions: `CONFIRMING → SEEN` and `SEEN → WATCHING` on chain reorg. **A receipt is only issued from `FINALIZED`, never earlier.**
- **Data owned:** `payments` schema — invoices, payments, verification records, receipt metadata, hash-chain ledger (§6.5).
- **Consumes:** `chain.tx.seen`, `chain.tx.confirmed`, `chain.tx.finalized`, `chain.tx.reorged` (from Crypto Service).
- **Publishes:** `invoice.created`, `payment.seen`, `payment.finalized`, `receipt.issued`.
- **Calls:** Crypto Service via REST to register/unregister watches; KMS-backed signing is requested through the Crypto Service attestation endpoint (§6.4).

### 3.4 Crypto Service (chain adapters + watchers)

- **Role:** The only component that talks to blockchains. Two internal halves:
  1. **Adapter layer** — one adapter per chain (launch: **Tron + Ethereum**; next: Base, BSC, Solana) behind a common interface: `getTx`, `getTokenInfo`, `subscribeAddress`, `getFinalityStatus`.
  2. **Watcher layer** — long-running processes holding websocket subscriptions / polling loops per watched address or tx hash. This service is a *daemon with an API*, not a request handler.
- **Tech:** Spring Boot + web3j for EVM chains; Tron via TronGrid/java-tron gRPC. If a chain's Java tooling is weak (e.g., Solana later), a thin sidecar in TypeScript is acceptable — the Kafka contract is the boundary, not the language.
- **Quorum read layer (§6.1) lives here.** No single-provider answer ever leaves this service as fact.
- **Data owned:** `chain` schema — watch registrations, provider health, per-chain cursor/checkpoint state, raw observation log (what each provider said, kept for audit).
- **Publishes:** `chain.tx.seen`, `chain.tx.confirmed` (with confirmation count), `chain.tx.finalized`, `chain.tx.reorged`, `chain.provider.degraded`.
- **Idempotency:** every emitted event carries a deterministic key (`chain:txhash:eventtype`); consumers must dedupe. The same tx **will** be observed multiple times.

### 3.5 Notification Service

- **Role:** Fan-out of user-facing updates. Consumes domain events, resolves user channel preferences, delivers.
- **Channels (launch):** email + in-app (websocket/SSE routed through the edge/ingress). **Next:** merchant webhooks (HMAC-signed payloads), then mobile push.
- **Data owned:** `notifications` schema — templates, preferences, delivery log (needed for "did the merchant get notified?" disputes later).
- **Consumes:** `invoice.created`, `payment.seen`, `payment.finalized`, `receipt.issued`, `user.registered`.
- **Idempotent by event key** — duplicate Kafka delivery must not double-email a user.

---

## 4. Communication

| Path | Mechanism | Why |
|---|---|---|
| Frontend → backend | REST via the edge (Cloudflare Tunnel → NGINX Gateway Fabric) | Request/response flows (create invoice, fetch history) |
| Payment ↔ Crypto | REST (watch registration) + Kafka (observations back) | Registration is synchronous intent; observations are inherently async |
| All domain events | Kafka (Strimzi, in the cluster) | Fan-out, replay, and the Phase 2+ consumers plug in here |
| Service → own DB | Direct | Schema-per-service, no cross-schema queries — ever |

**Rules:**

1. **Outbox pattern everywhere.** A service writes its DB row and its outgoing event in one transaction (outbox table), a relay publishes to Kafka. No dual-write bugs; this is non-negotiable for a platform whose product is a consistent record.
2. **Kafka topics are versioned contracts.** Avro/JSON-Schema in a schema registry, backward-compatible evolution only. Topic naming: `<domain>.<entity>.<event>` (e.g., `payments.receipt.issued`).
3. **Consumers are idempotent.** Kafka is at-least-once; every consumer dedupes on event key.
4. **No synchronous chains longer than 2 hops.** If a flow needs three services synchronously, the domain boundaries are wrong — fix the boundary, don't add the call.

---

## 5. Data Layer

- **PostgreSQL (CloudNativePG in the cluster):** three members, one per AZ, quorum synchronous replication, WAL archived to S3 within a minute and a daily base backup kept 30 days (spec/infra L7, L12). **One database per service** (auth, crypto, payment, notification), each with its own owner role and `DB_URL`; no service reads another's database — they share data only through Kafka. See `infra/README.md` for why this is required.
- **Kafka (Strimzi, KRaft, in the cluster):** three dual-role members, one per AZ, replication factor 3, TLS with SCRAM and per-service ACLs (spike S2).
- **S3 with Object Lock:** issued receipts (PDF/JSON), raw provider observation snapshots, and later Phase 2 evidence uploads. WORM: written once, provably never altered. Locked objects move to Glacier Instant Retrieval after 90 days (spec/infra R51).
- **No cache tier.** No service uses Redis; rate limits are at the gateway and token state is in Postgres.
- **Retention:** raw chain observations ≥ 7 years (tax-ready history is a headline feature; align with the strictest target-market requirement).

---

## 6. Security Architecture (Web3)

Web2 is covered by Spring Security + gateway/WAF; AWS account hardening (IAM least-privilege, VPC isolation, GuardDuty, CloudTrail) is handled at the infra level. This section covers the part with no off-the-shelf framework: **making false attestation practically impossible.**

### 6.1 Multi-provider quorum reads

- Every fact used in a verification (tx existence, amount, token contract, confirmations) is fetched from **N independent RPC providers** (launch: 3 — e.g., Alchemy + QuickNode + self-hosted node per top chain) and compared.
- **2-of-3 agreement** required to treat a fact as true. Disagreement → verification is `HELD`, ops alerted, never auto-resolved in the user's favor.
- Provider responses are logged verbatim to the observation log (S3 + `chain` schema) so any past attestation can be re-derived and defended.
- Self-hosted nodes for Tron and Ethereum are on the roadmap for month 1–3; until then, three *commercially independent* providers.

### 6.2 Per-chain finality policy (reorg safety)

Confirmation thresholds are **per-chain policy objects**, not a global constant:

| Chain | Finality rule |
|---|---|
| Ethereum | Beacon-chain `finalized` checkpoint (not block count) |
| Tron | Solidified block (~19 confirmations) |
| Base / Arbitrum (later) | L2 confirmed **and** batch settled on L1 for attestation |
| Solana (later) | `finalized` commitment level |

Reorgs are a first-class state transition (`chain.tx.reorged`), and the payment state machine walks backward accordingly. **Attestation only ever happens at finality.**

### 6.3 Token & address validation

- **Tokens are identified by contract address, never by symbol.** A signed, versioned canonical-token allowlist per chain (USDT/USDC/etc. official contracts) lives in the Crypto Service. Anything else = `UNKNOWN_TOKEN`, surfaced loudly.
- EIP-55 checksum validation on all EVM addresses; Base58 checks on Tron.
- **Address-poisoning defense:** when a payer address closely resembles (matching prefix/suffix) a previously seen counterparty but differs, flag it in the verification record and the user-facing result.

### 6.4 Attestation key custody (AWS KMS → Nitro Enclaves)

- Receipt-signing keys are **generated inside AWS KMS and never leave it.** The Crypto Service exposes an internal `POST /attest` endpoint that sends the receipt digest to KMS for signing; no service ever holds key material.
- Key rotation: annual scheduled + immediate on suspicion; receipts embed the key ID; **verification public keys are published** at a well-known URL so third parties can independently verify any Themistra receipt.
- **Stretch (quarter 2–3): Nitro Enclaves.** Move the "verify quorum + finality, then sign" logic into an enclave, and scope the KMS key policy to that enclave's attested image measurement. Result: even a fully compromised host cannot sign a receipt that didn't pass verification. This is a marketable security claim.

### 6.5 Tamper-evident records (hash chain)

- The Payment Service maintains an append-only ledger: each verification/receipt record includes the SHA-256 of the previous record (`prev_hash`), forming a hash chain.
- The chain head is **anchored on-chain daily** (a cheap tx embedding the head hash) and the anchor tx recorded.
- Combined with S3 Object Lock, this gives a cryptographic answer to "how do we know Themistra didn't alter this record?" — which becomes a core product claim in Phases 2–3.

### 6.6 Compliance screening

- Before attesting, counterparty addresses are screened via a wallet-risk API (**Chainalysis / TRM Labs / Elliptic** — pick on pricing).
- Sanctioned/OFAC hit → verification `BLOCKED`, compliance queue, no receipt.
- Screening results are stored per verification (audit trail) and become training signal for the Phase 5 fraud engine.

### 6.7 Threat model as a living document

`SECURITY-THREAT-MODEL.md` (to be written before the first line of crypto-service code) enumerates at minimum:

1. Attacker controls one RPC provider → §6.1
2. Attacker deploys fake USDT contract → §6.3
3. Chain reorg after user sees "confirmed" → §6.2
4. Stolen application server credentials → §6.4 (keys unexfiltratable)
5. Insider alters a historical verification → §6.5
6. Address-poisoning of a repeat customer → §6.3
7. Merchant webhook spoofing → HMAC-signed webhooks (§3.5)
8. Account takeover of a merchant → MFA (§3.2)

Every new feature PRs an update to this document or states why none is needed.

---

## 7. Core Flow — Verified Payment, End to End

```mermaid
sequenceDiagram
    participant M as Merchant (React)
    participant GW as Edge (ingress)
    participant P as Payment Svc
    participant C as Crypto Svc
    participant K as Kafka
    participant N as Notification Svc

    M->>GW: Create invoice (amount, token, chain, address)
    GW->>P: POST /invoices
    P->>C: Register watch (address, expected token+amount)
    P->>K: invoice.created
    K->>N: → email/in-app to payer & merchant
    Note over C: Watchers poll/subscribe via 3 providers
    C->>K: chain.tx.seen (quorum-agreed)
    K->>P: payment SEEN
    C->>K: chain.tx.finalized (per-chain finality met)
    K->>P: payment FINALIZED
    P->>C: POST /attest (receipt digest)
    C-->>P: KMS signature
    P->>P: Append to hash-chain ledger, store receipt in S3 WORM
    P->>K: receipt.issued
    K->>N: → both parties notified, receipt link
```

---

## 8. AWS Infrastructure

Production platform as decided on 2026-12-26 ([`spec/infra/`](spec/infra/package.md), [ADR-0005](docs/adr/0005-production-on-self-managed-kubernetes.md)). Measured cost at launch: USD 240.28 a month on demand against a USD 300 ceiling (239.70 at T01; T6 added REJECT-only VPC flow logs) (`infra/platform/drills/2026-12-26-t01-prices.md`).

| Concern | Choice |
|---|---|
| Compute | **Self-managed Kubernetes (kubeadm)** on three m7g.large instances, one per AZ, each control plane and worker (not EKS: its control plane alone is USD 73 a month) |
| Kafka | **Strimzi** in the cluster, KRaft, three members |
| Database | **CloudNativePG** in the cluster, three members, quorum sync, WAL + base backups to S3, point-in-time restore |
| Object storage | **S3 + Object Lock** for receipts/observations; separate buckets for backups, etcd snapshots and OIDC discovery |
| Keys/secrets | **KMS** (attestation, MFA key-encryption, platform), **SSM Parameter Store** SecureString through External Secrets Operator |
| Cache | None |
| Edge | **Cloudflare → Cloudflare Tunnel → NGINX Gateway Fabric**; no inbound rule from the internet on any instance |
| Network | One VPC, three public subnets, no NAT gateway; security groups allow nothing inbound from outside the VPC; S3 gateway endpoint; node-to-node traffic encrypted with WireGuard (Cilium) |
| IAM | One role per service through the cluster's own OIDC issuer and the pod-identity webhook; **only the Crypto Service role can call `kms:Sign` on the attestation key**; the node role is unreachable from application pods |
| Audit/detection | EC2 status-check alarms in CloudWatch; the paged alerts in spec/infra design §4c from the in-cluster monitoring, plus an external uptime probe so a dead cluster still pages. a CloudTrail trail of AWS API calls (T10); GuardDuty and Security Hub deferred under the cost ceiling (ADR-0005) |
| Observability | VictoriaMetrics, VictoriaLogs, Grafana and Alertmanager in the cluster, 30-day retention; per-chain watcher lag and provider-disagreement rate are **paged** metrics |
| IaC | **AWS CDK (Python)** for AWS resources, **Ansible** (over SSM, no SSH) for the hosts, **Flux** for everything in the cluster, a small Python tool for Cloudflare; no console-created resources |
| Environments | One AWS account. Production always on; a rehearsal environment built from the same code for drills and upgrades, then destroyed |

---

## 9. Phase 2+ Extension Points (already provisioned)

| Future need | Where it plugs in |
|---|---|
| AI evidence interpretation (Phase 2) | New **Intelligence Service** consuming existing Kafka topics + S3 evidence bucket; zero changes to Phase 1 services |
| Evidence integrity analysis | Uploads already land in S3 WORM with metadata; integrity pipeline is a new consumer |
| Auto evidence collection from tx hash | Already exists: Crypto Service `getTx` + observation log |
| Dispute resolution (Phase 3) | Dispute Service reads the hash-chain ledger + observation log — the defensible record is already being built |
| Wallet reputation (Phase 4) | Event history in Kafka (long retention / tiered storage) + screening results = the raw feature set |
| Institutional APIs (Phase 5) | Edge graduates to a dedicated gateway with a partner-facing API plane (§3.1 triggers); receipts already independently verifiable via published keys |

---

## 10. Build Order

The service code was built service by service through the specs in `spec/`. The production platform's build order
is [`spec/infra/tasks.md`](spec/infra/tasks.md): measured foundations, CDK stacks, host roles, the cluster layers
(Postgres, Kafka, workloads, observability), drills on a rehearsal environment, then production and cut-over.

---

*This document is the baseline. Material changes go through a short ADR (architecture decision record) in `docs/adr/` so Phase 2+ contributors can see why things are the way they are.*
