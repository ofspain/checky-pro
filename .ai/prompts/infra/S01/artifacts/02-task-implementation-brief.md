# infra · S01 · Phase 2 — Task Implementation Brief

**Task** — S1, Gateway capability proof.

**Purpose** — Prove, before anything is installed for real, that NGINX Gateway Fabric at the version to be pinned
can carry design §4c's routes and R26's limits behind cloudflared, or show that it cannot so the owner can take L9's
fallback.

**Scope** — In: a throwaway kind cluster; NGF; echo stand-ins for auth, crypto, payment, notification, frontend,
landing; the routes, rate limit, body limit and streaming route; a recorded result. Out: Cilium, NetworkPolicy,
cloudflared itself, Cloudflare, real services, anything under `gitops/`.

**Business Rules** — R26 (limits keyed on the real client; spoofed forwarding headers ignored); R27 (exact routes,
404 otherwise).

**Locked Decisions** — L9, L16; agents.md (pin, arm64, measure, record).

**Dependencies** — Docker; kind and helm installed with Homebrew; NGF chart + CRDs, Gateway API CRDs, an arm64 echo
image.

**Inputs** — design §4c routes; values: rate 10/min per client on `POST /api/v1/verifications` (R25's figure),
body limit 1 MiB, streaming read timeout 1 h.

**Outputs** — `infra/platform/spikes/s1-gateway/` (kind config, manifests, `run.sh` that creates, tests and deletes
the cluster); `infra/platform/drills/2026-12-26-s1-gateway.md` (versions, commands, observed results per AC, memory).

**State Changes** — None outside the throwaway cluster, which `run.sh` deletes.

**Files to Create** — the two outputs above.

**Files to Modify** — none.

**Files NOT to Modify** — `infra/local/**` (the local edge route fix is T19), `spec/**`, `services/**`.

**Acceptance Criteria** — AC1–AC7 from the extraction (R26, R27, design §4c, §4e).

**Required Tests** — `run.sh` asserts each AC and exits non-zero on any miss; its output is pasted into the drill
record.

**Constraints** — The kind cluster must fit beside the running local stack (about 3.5 GiB free): one node. The
cluster is deleted at the end even on failure (trap). No image or chart from an unpinned `latest`. The local stack's
containers (and `auth-postgres-1`/`auth-kafka-1`) are not touched. Requests that stand in for cloudflared are sent
from a pod inside the cluster, so the gateway sees a pod address as the peer, as it will in production.

**Open Questions** — If NGF can take the client address only from `X-Forwarded-For` (trusting the cloudflared
addresses) and not from `CF-Connecting-IP`, record whether that meets R26's intent; the wording change is the owner's.
