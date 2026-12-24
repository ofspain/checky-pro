#!/bin/sh
# T134: `pnpm e2e`. Needs the local stack up (infra/local/bin/up --frontend). Makes a fresh account without MFA, and a
# MERCHANT and an ADMIN with TOTP (T135), then runs Playwright in its pinned image inside the edge container's network, where the issuer and
# the SPA are both http://localhost:5173 (KIMI-LOCAL-STACK.md §6). Nothing it makes is written to the repository.
set -eu
cd "$(dirname "$0")/../.."
VERSION=$(node -p "require('./frontend/package.json').devDependencies['@playwright/test']")
curl -fsS -o /dev/null http://localhost:5173/app/ || { echo "the local stack is not up: infra/local/bin/up --frontend" >&2; exit 2; }
PLAIN=$(infra/local/bin/dev-account USER --no-mfa)
MERCHANT=$(infra/local/bin/dev-account MERCHANT)
ADMIN=$(infra/local/bin/dev-account ADMIN)
ACCOUNTS=$(node -e 'console.log(JSON.stringify({ plain: JSON.parse(process.argv[1]), merchant: JSON.parse(process.argv[2]), admin: JSON.parse(process.argv[3]) }))' "$PLAIN" "$MERCHANT" "$ADMIN")
exec docker run --rm --network container:themistra-local-edge-1 \
  -v "$PWD":/repo -w /repo/frontend \
  -e BASE_URL=http://localhost:5173 -e E2E_ACCOUNTS="$ACCOUNTS" \
  "mcr.microsoft.com/playwright:v$VERSION-noble" \
  npx playwright test "$@"
