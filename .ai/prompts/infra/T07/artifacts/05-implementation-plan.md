# infra · T07 · Phase 5 — Implementation Plan

From the frozen brief (04).

1. **Config.** Add a `security:` section (`key_rotation_days`, `key_pending_window_days`, `key_users`).
   - The schema carries KMS's ranges and the exact key set.
   - The renderer's cdk target and `app.REQUIRED` include it.
2. **`stacks/naming.py`.** Add `KEYS`, `role_name`, `role_arn` and `key_alias`.
3. **`stacks/security.py`.** Build the three keys from design §4c, with D02's policy for the restricted keys and
   D03's for the platform key.
   - Rotation follows the key spec.
   - Every key is `RETAIN`, with its pending window and alias.
4. **Cost (D09).** Each rotated key adds one key-month after each of its first two rotations; the count of
   rotated keys is a `spec` input.
5. **Tests.** Add `tests/test_t07_security.py`, schema cases and a cost case.
6. **`cdk/README.md`.** Add a security-stack section: the task-9 contract, break-glass (D08), what needs
   `Allow-Replace` (D10), the OIDC-bucket handoff, and what is proven only at task 11.
