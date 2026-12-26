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
# T38: its own account, so its sign-ins stay clear of the per-email login rate limit (10/min) the others use.
SIGNOUT=$(infra/local/bin/dev-account USER --no-mfa)
# 2026-12-24 (owner): merchant access on request - an asker, and an ADMIN of its own whose TOTP no other file spends.
SELLER=$(infra/local/bin/dev-account USER --no-mfa)
DECIDER=$(infra/local/bin/dev-account ADMIN)
# 2026-12-26 (owner): the hold queue - a COMPLIANCE officer who decides it, and an ADMIN of its own who only reads it.
OFFICER=$(infra/local/bin/dev-account COMPLIANCE)
READER=$(infra/local/bin/dev-account ADMIN)
# T136: plain accounts the enumeration gate moves into its states (active, suspended, locked, deleted).
STATES='['
for name in activeA activeB activeC suspended lockedA lockedB lockedC deleted; do
  STATES="$STATES$(infra/local/bin/dev-account USER --no-mfa),"
done
STATES="${STATES%,}]"
ACCOUNTS=$(node -e 'const [p, m, a, s, o, seller, decider, officer, reader] = process.argv.slice(1).map((v) => JSON.parse(v)); const names = ["activeA", "activeB", "activeC", "suspended", "lockedA", "lockedB", "lockedC", "deleted"]; console.log(JSON.stringify({ plain: p, merchant: m, admin: a, signOut: o, seller, decider, officer, reader, states: Object.fromEntries(names.map((n, i) => [n, s[i]])) }))' "$PLAIN" "$MERCHANT" "$ADMIN" "$STATES" "$SIGNOUT" "$SELLER" "$DECIDER" "$OFFICER" "$READER")
exec docker run --rm --network container:themistra-local-edge-1 \
  -v "$PWD":/repo -w /repo/frontend \
  -e BASE_URL=http://localhost:5173 -e E2E_ACCOUNTS="$ACCOUNTS" \
  "mcr.microsoft.com/playwright:v$VERSION-noble" \
  npx playwright test "$@"
