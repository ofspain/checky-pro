#!/usr/bin/env bash
# Run a command that MUST fail, for the right reason: exit non-zero AND print a line matching REASON.
# A negative fixture that fails for another reason (a typo, a missing file) proves nothing about the gate.
#   expect_fail.sh 'REASON-REGEX' cmd args...
set -uo pipefail
reason=$1; shift
out=$("$@" 2>&1); code=$?
printf '%s\n' "$out" | tail -n 20
if [ "$code" -eq 0 ]; then echo "expect_fail: command passed; the gate cannot fail: $*" >&2; exit 1; fi
if ! printf '%s\n' "$out" | grep -Eq -- "$reason"; then
  echo "expect_fail: failed (exit $code) but not for the expected reason /$reason/: $*" >&2; exit 1
fi
echo "expect_fail: failed as expected (exit $code, matched /$reason/)"
