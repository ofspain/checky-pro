# T04 — images publish chain, local dry run (2026-12-27)

`infra/platform/tools/images_dry_run.sh <workload>` runs `images_publish.sh`, the script `images.yml` publishes
with, against a throwaway registry.
- **Signing:** keyless needs a GitHub Actions OIDC token, so this run uses a throwaway key and an empty signing
  config (no Fulcio, no Rekor).
- **Isolation:** cosign runs on a Docker network created with `--internal`, so nothing it does can reach a public
  service. The first verify attempt proved it: cosign tried to fetch Sigstore's TUF root and failed on DNS.

| Workload | Digest pushed | Signature | SPDX attestation | Unsigned digest | Other key | Exit |
|---|---|---|---|---|---|---|
| frontend | `sha256:7a4b31ce…6a3c` | PASS | PASS | refused | refused | 0 |
| auth (Dockerfile pinned by digest, Maven build on arm64) | `sha256:6c1201ac…ab91` | PASS | PASS | refused | refused | 0 |

**Negative control:** with the `cosign sign` line removed from `images_publish.sh` (scratch copy), the run
reported `FAIL signature verifies`, and `DryRunTest` (four PASSes, exit 0) fails.

**Measured along the way:**
- **cosign 3.1.7 flags:** there is no `--tlog-upload` flag, though its own `sign --help` example still shows one.
  Offline signing is `--signing-config` with an empty config. Offline verification is `--trusted-root` with an
  empty root, plus `--rekor-threshold=0 --timestamp-threshold=0`.
- **Host ports:** Docker does not publish host ports for a container on an `--internal` network, so the
  registry joins both networks.

**Not proven here (AC2, AC3 [L]):** the keyless identity and issuer, and pushing to ECR. They are recorded at the
first `main` run after task 8 sets `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY`.
