# infra · T04 · Phase 5 — Implementation Plan

From the frozen brief (04).

1. **Pins.**
   - Service base images were resolved on 2026-12-27 to their multi-arch index digests, and the versions read
     from the arm64 images: Maven 3.9.16, Temurin 21.0.12, distroless OpenJDK 21.0.10.
   - Action SHAs come from `git ls-remote`, peeled to the commit. ecr-login is an annotated tag, and the first
     resolution took the tag object instead of its commit.
   - cosign v3.1.7, syft v1.58.0, and the cosign and registry images are pinned by digest in `ci-versions.env`.
2. **`images_targets.py`.** The workload → paths map, built from what each Dockerfile `COPY`s, plus files that
   rebuild everything; it prints the matrix for `$GITHUB_OUTPUT`.
3. **`images_publish.sh`.**
   - Pushes the tested local image, reads the registry's digest, and runs syft on the same image.
   - Then `cosign sign` and `cosign attest --type spdxjson` on `repo@digest`.
   - Writes the digest JSON, with the SBOM beside it.
4. **`images.yml`.**
   - `targets` job.
   - `build` job for PRs and dispatch: build, then the frontend tests.
   - `publish` job for a push to main: the same build and tests, then publishing gated on the variables, with
     `id-token` only here.
   - `digests` job, which merges the results into `image-digests.json`.
5. **`images_dry_run.sh`.** A local throwaway registry. cosign runs on an `--internal` network, with an empty
   signing config and an empty trusted root plus zero thresholds. This was measured: cosign 3.1.7 has no
   `--tlog-upload` flag, though its own help example still shows it, and a default `verify` reaches for
   Sigstore's TUF root. The run signs, attests and verifies, and refuses an unsigned digest and another key.
6. **Tests.**
   - `test_t04_images_workflow.py`.
   - `T03_IMAGE_TAG`, so the frontend tests run on the image being published.
   - `infra.yml` now runs when `images.yml` or a Dockerfile changes, and pin-checks `images.yml`.
