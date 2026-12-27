#!/usr/bin/env bash
# Print the commit messages of a change, for the replacement guard's Allow-Replace lines (T5 D06).
#
#   change_messages.sh BASE HEAD
#
# BASE..HEAD for a pull request (base and head SHAs) or a push (before and after). A missing or all-zero BASE (a
# new branch) gives HEAD's message only. On a squash merge only the squash commit's message reaches main, so an
# Allow-Replace line must be in it (cdk/README.md).
set -euo pipefail
base=${1:-}
head=$2
if [ -z "$base" ] || [ -z "${base//0/}" ]; then
  echo "change_messages: no base commit (a new branch): reading $head's message only" >&2
  git log -1 --format=%B "$head"
else
  git log --format=%B "$base..$head"
fi
