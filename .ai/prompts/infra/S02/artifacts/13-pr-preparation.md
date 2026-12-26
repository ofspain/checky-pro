# infra · S02 · Phase 13 — Commit Preparation

Branch `spec/service-specs-and-ai-framework` (no PR; the project works on this branch). S02's commits: 5f0b82c5
(0–2), ab4c0827 (4), 67b1bc35 / 1e65f566 / 7c274a28 (runs 4–6), 986eb7cf (5–7), c928c5ee (9), 0e1ac54e (10),
bd0a5b64 (11), this commit (run 9, 12, 13).

Files: `infra/platform/spikes/s2-data/` (kind config, pins, Postgres/S3/Kafka/payment manifests, the throwaway
producer fix, `run.sh`), `infra/platform/drills/2026-12-26-s2-data.md` + run folders, the 14 artifacts.

Reproduce: stop the local stack (`docker compose --profile frontend stop` in `infra/local`), run
`infra/platform/spikes/s2-data/run.sh` (~45 min, 6.5 GiB node), then `docker compose --profile frontend start`
and `bin/smoke`. Expected: exit 0, 55 PASS.
