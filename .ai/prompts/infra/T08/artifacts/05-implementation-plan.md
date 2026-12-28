# infra · T08 · Phase 5 — Implementation Plan

From the frozen brief (04).

1. **Config.**
   - Add `data.object_lock`, `data.locked_glacier_ir_after_days`, `data.bucket_writers`, `data.oidc_discovery_objects`,
     `ecr.images_kept` and `github.*`.
   - The schema checks each environment's lock mode with `if`/`then`.
   - The renderer's cdk target renders `ecr.repositories` from `tools/images_targets.py`.
   - Add the new keys to `app.REQUIRED`.
2. **Cost (D12).** The Glacier IR days and the images kept move from the inputs file to config (`from_config`).
3. **`stacks/data.py`:**
   - **Buckets:** encryption, public access, TLS, Object Lock, lifecycle and deny-only policies (D03).
   - **The OIDC bucket:** its public objects (D07).
   - **ECR (D01).**
   - **The GitHub OIDC provider and push role** (D02, D09), with the two outputs (D08).
   - **cdk-nag acknowledgements**, only for rules that fire (D14).
4. **Classification (D06).** Guard bucket policies and IAM roles.
5. **Exports (D11).** Regenerate them.
6. **Tests.** Add `tests/test_t08_data.py` and the schema cases.
7. **`cdk/README.md`.** Add a data-stack section.
