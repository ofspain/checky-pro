# infra · T04 · Phase 7 — Self-Review

| ID | Finding | Severity | Disposition |
|---|---|---|---|
| SR1 | Keyless signing and pushing to ECR are unproven until task 8 exists. The dry run proves the chain with a key | Medium | [L] record at the first main run (frozen D05) |
| SR2 | `build` and `publish` repeat the build steps (on purpose: the job boundary is the `id-token` boundary). A drift between them is caught only partly, by the tests on platform, load and push | Low | tests cover the build step in both jobs |
| SR3 | The SBOM is generated from the local image, not pulled back from ECR. The content is the same, but it is not proven to be the same bytes | Low | the digest is read from the registry after the push, and signing and attesting both target that digest |
| SR4 | `targets` diffs against `github.event.before`. A force-push to main could make that commit unreachable | Low | `fetch-depth: 0`; the `git diff` would fail loudly, not skip silently |
| SR5 | The GitHub cache is scoped per workload, and PR caches cannot be read by main | Info | as designed (D12) |
| SR6 | `images.yml` has not run on GitHub yet; it triggers on PRs and main | Medium | as with `infra.yml`: its first run is on the PR |
