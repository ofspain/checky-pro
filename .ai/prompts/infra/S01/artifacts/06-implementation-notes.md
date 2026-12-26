# infra · S01 · Phase 6 — Implementation Notes

**Built:** `infra/platform/spikes/s1-gateway/` — `kind.yaml`, `backends.yaml` (five echo stand-ins + a Python SSE
stand-in for notification), `gateway.yaml`, `routes.yaml` (the design §4c table, generated once from a list),
`policies-a.yaml`, `policies-b.yaml`, `check.py` (all assertions, run inside the cluster), `run.sh` (create →
install → both variants → captures → delete). **Record:** `infra/platform/drills/2026-12-26-s1-gateway.md` + captures.

**Deviations from the plan, each forced by a measurement in run 1:**
1. `ver-post` lost its `method: POST` match (a method-split route is never programmed by NGF); `ver-api` became
   `PathPrefix /api/v1/verifications/`.
2. Body limit 256 KiB instead of 1 MiB (1 MiB is NGINX's default, so run 1's 413 measured nothing).
3. Variant b uses new policy names and deletes variant a's first (an in-place key change is refused by NGINX and
   hidden by NGF's status). `run.sh` now fails if any data-plane copy logged `[emerg]`.
4. `run.sh` takes its verdict from the saved output (a `tee` pipeline swallowed the exit status).
5. Per-client checks target one gateway copy by pod IP; only AC2b goes through the Service.

**Frozen-brief correction kept:** D16 — `limit_req` 10r/m with `burst 0` refuses the second fast request.

**Result:** run 2 exit 0, 82 PASS, 0 FAIL, no reload errors. Cluster deleted; the local stack untouched.
