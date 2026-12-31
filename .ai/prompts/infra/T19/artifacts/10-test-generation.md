# infra · T19 · Phase 10 — Test generation and results

The tests are the ones planned in 06: `tools/tests/test_t19_edge.py` (static) and the kind `edge` stage with `tools/kind-edge-check.py`. Nothing else was added (the lean rule).

## Kind runs

| Run | Commit | Result | Cause / change |
|---|---|---|---|
| 1 | f78d6f34 | FAIL before T19 | Flux's source-controller not ready during `flux install`. The host had ~1.2 GiB free (Docker's VM is given 7.75 of 8 GiB). Environment; nothing of T19 had been applied |
| 2 | 44569465 | FAIL at the first stand-in | Docker Hub's blob CDN timed out from this network (measured: `production.cloudfront.docker.com` no answer in 15 s; registry-1, ghcr.io, google answer). The stand-ins now pull the same digests from ghcr.io and mirror.gcr.io (1b8f733a), and print pods and events on failure |
| 3 | 1b8f733a | **PASS**, every T19 check | The memory lines failed with `peak: command not found`: the helper was defined inside the Kafka stage. It is now shared (c5ebf5f9); this also fixes T23's observability stage, which runs without Kafka |
| 4 | c5ebf5f9 | see phase 13 | for the data-plane memory figure |

## Run 3, per plan row (all ok)

- **TP01:** 26 paths reached the named stand-in, 15 gave 404, on both hosts. The keys path went to crypto on both, ahead of auth's `/.well-known/*`. `/actuator`, `/internal`, `/loginx` and the app-only paths on the verify host all gave 404.
- **TP02:**
  - one client's second request is refused;
  - the trailing-slash twin and the app host share the bucket;
  - another client has its own bucket;
  - every method is limited, and login has its own limit;
  - a request with no X-Forwarded-For is limited on its peer;
  - a client-supplied X-Forwarded-For prefix does not choose the bucket;
  - the other copy keeps its own bucket.
- **TP03:** the backend got `X-Real-IP` = the Cloudflare-appended address, with the client's own `X-Real-IP` replaced. This closes SR03.
- **TP04:** 128 KiB refused on verifications and on login; 32 KiB accepted; an unlimited route takes 128 KiB.
- **TP05:** five chunked events arrived one second apart.
- **TP06:** a pod in another namespace was refused.
- **TP07:** `nginx -t` passed on both copies, with no `[emerg]`. Every policy was Accepted and the Gateway Programmed.
- **TP08:** two copies, on separate nodes.
- **TP09:** the data plane ran under restricted Pod Security; cloudflared's layer was admitted (server dry-run).
- **TP11:** the controller's working set was 39 MiB (limit 128). The data plane is measured in run 4.

Static suite: tools 200 passed, 9 skipped (761 subtests).
