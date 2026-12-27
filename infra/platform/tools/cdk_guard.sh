#!/usr/bin/env bash
# The replacement guard in CI (spec/infra package.md §8, T5 D05).
#
#   cdk_guard.sh CLOUD_ASSEMBLY MESSAGES_FILE [DEPLOYED_DIR]
#
# For every stack in the synthesized cloud assembly: with no deployed copy (DEPLOYED_DIR/<stack>.template.json,
# default cdk/deployed) the stack has never been deployed and nothing can be replaced; otherwise its `cdk diff`
# against that copy goes through replacement_guard.py with the change's commit messages (MESSAGES_FILE), which
# may carry `Allow-Replace: <logical id>` lines. Measured at CLI 2.1152.0: needs no AWS credentials; exits 0 even
# when there are differences (so the text is what is judged); a new resource reads [+], not a replacement.
# Environment: CDK (the CLI command; default: npx -y aws-cdk@$CDK_CLI_VERSION from ci-versions.env).
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
assembly=$1
messages=$(cat "$2")
deployed=${3:-$here/../cdk/deployed}
if [ -z "${CDK:-}" ]; then
  version=$(sed -n 's/^CDK_CLI_VERSION=//p' "$here/ci-versions.env")
  CDK="npx -y aws-cdk@$version"
fi
read -r -a cdk <<< "$CDK"

stacks=$(python3 -I -c 'import json, sys
m = json.load(open(sys.argv[1] + "/manifest.json"))
print("\n".join(sorted(k for k, a in m["artifacts"].items() if a["type"] == "aws:cloudformation:stack")))' "$assembly")
[ -n "$stacks" ] || { echo "cdk_guard: no stacks in $assembly" >&2; exit 2; }

blocked=0
for stack in $stacks; do
  copy="$deployed/$stack.template.json"
  if [ ! -f "$copy" ]; then
    echo "cdk_guard: $stack: not deployed, nothing to replace"
    continue
  fi
  # --no-color, and colour codes stripped anyway: FORCE_COLOR in the environment beats --no-color (measured,
  # CLI 2.1152.0), and a coloured line matches neither check below (Kimi T5-IR01).
  diff=$("${cdk[@]}" diff --no-color --app "$assembly" --template "$copy" "$stack" 2>&1 | sed $'s/\x1b\\[[0-9;]*m//g')
  echo "::group::cdk diff $stack"
  printf '%s\n' "$diff"
  echo "::endgroup::"
  # A diff that is not about this stack (a CLI error, a wrong name) would show no replacement and pass.
  if ! grep -qFx "Stack $stack" <<< "$diff"; then
    echo "cdk_guard: $stack: cdk diff printed no 'Stack $stack' section; refusing to judge it" >&2
    exit 2
  fi
  if ! printf '%s\n' "$diff" | python3 -I "$here/replacement_guard.py" --message "$messages"; then
    blocked=1
  fi
done
exit "$blocked"
