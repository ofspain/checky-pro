# infra · S01 · Phase 13 — Commit Preparation

Branch `spec/service-specs-and-ai-framework` (the project works on this branch; no PR is opened). S01's commits:
aba247ca (phases 0–2), dd370301 (4), 5217fa71 (5–7), b544bc14 + 2acc27c3 (9–10), this commit (Phase 11 fixes, 12, 13).
Spec amendment from the spike: 95042c95 (R26, L9 rules, `NginxReloadFailed`).

Files: `infra/platform/spikes/s1-gateway/` (kind config, stand-ins, Gateway, 12 routes, two policy variants,
`check.py`, `run.sh`), `infra/platform/drills/2026-12-26-s1-gateway.md` + captures, the 14 artifacts.

Reproduce: `infra/platform/spikes/s1-gateway/run.sh` (about 8 minutes, one kind node; `--keep` to inspect).
Expected: exit 0, 113 PASS.
