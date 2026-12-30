# infra · T13 · Phase 5 — Implementation Plan

1. **Config (D02, D04):** `versions.api_proxy_image` (`nginx:1.30.9-alpine` by digest) and `api_proxy.{cpu_request, memory_request, memory_limit}`, in both environments and the schema. render's Ansible target gains them, plus `nodes.private_addresses` (D09), emitted inline.
2. **The role:** `roles/api_proxy`.
   - `tasks/main.yml`: the address guard; the directories; the config; the manifest, with D03's checksum from the same template.
   - `templates/nginx.conf.j2` (D07) and `templates/api-proxy.yaml.j2` (D02–D04).
3. **The scenario:**
   - `tasks/checks.yml`: the exact config, and the manifest field by field.
   - `tasks/breach.yml`, with 10 breaches.
   - `tasks/refuse.yml`: four bad upstream lists.
   - `files/failover.sh`, and the failover play.
4. **`bootstrap.yml`:** api_proxy after containerd (D05).
5. **CI (D08):** the `nginx` job reads the image from config and keeps only the negative fixture. `NGINX_IMAGE` and the good fixture are removed.
6. **Docs:** the README's T13 section.
7. **Checks:** Molecule from scratch, lint, the tool and cdk suites, render `--check`, `check_literals`, the workflow pins, and the mutation rows.
