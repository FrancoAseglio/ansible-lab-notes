#!/usr/bin/env bash
# The checks a CI pipeline would run on every change, cheapest first.
# Each stage stops the script if it fails (set -e).
#
#   1. syntax     no servers needed, seconds
#   2. lint       no servers needed, seconds
#   3. converge   apply site.yml
#   4. idempotence  apply again: anything "changed" is a bug
#   5. verify     smoke tests on the result
set -euo pipefail
cd "$(dirname "$0")"
export PYTHONWARNINGS=ignore     # hide a harmless cryptography warning

stage() { printf '\n=== %s ===\n' "$1"; }

stage "1/5 syntax"
ansible-playbook --syntax-check site.yml verify.yml

stage "2/5 lint"
ansible-lint

stage "3/5 converge"
ansible-playbook site.yml

stage "4/5 idempotence"
out=$(ansible-playbook site.yml)
echo "$out" | tail -n 5
if echo "$out" | grep -qE 'changed=[1-9]'; then
  echo "FAIL: the second run changed something; the playbook is not idempotent" >&2
  exit 1
fi

stage "5/5 verify"
ansible-playbook verify.yml

echo; echo "All checks passed."
