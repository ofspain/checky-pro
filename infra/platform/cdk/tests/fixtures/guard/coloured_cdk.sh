#!/usr/bin/env bash
# Stands in for the CDK CLI in a test: whatever it is asked, it prints a real coloured `cdk diff` (recorded with
# FORCE_COLOR=1 at CLI 2.1152.0, which beats --no-color), so only cdk_guard.sh's own stripping can save it.
cat "$(dirname "$0")/coloured-diff.txt"
