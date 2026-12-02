#!/bin/bash
# Fast-path batch verification: re-run every promoted feature (features/*.feature)
# on the current tree and report pass/fail per feature. Planned (unfinished)
# features are excluded — they are handled section by section.
# Usage: bash scripts/verify-features.sh [substring-filter]
cd "$(dirname "$0")/.."
FILTER="$1"
# NOTE: run-lydian matches the filter against BOTH features/ and
# features/planned/. Prefixing with "features/" selects only the promoted
# copy so the two copies don't pollute each other in one invocation.
if [ -n "$FILTER" ]; then
  FILTER="features/$FILTER"
fi
PASS=0; FAIL=0; FAILED_LIST=""
LOG_DIR="$(mktemp -d "${TMPDIR:-/tmp}/bidar-verify.XXXXXX")" || { echo "Could not create a private log directory." >&2; exit 1; }
trap 'rm -rf "${LOG_DIR}"' EXIT
for f in packages/lydian-e2e/features/*.feature; do
  name=$(basename "$f")
  if [ -n "$FILTER" ] && ! echo "$name" | grep -q "$FILTER"; then continue; fi
  echo "=== $name ==="
  # Scope to the promoted copy: run-lydian matches the filter against the
  # resolved path, so prefixing avoids also running the planned duplicate.
  if npx tsx packages/lydian-e2e/run-lydian.ts "features/$name" > "${LOG_DIR}/${name}.log" 2>&1; then
    echo "PASS $name"; PASS=$((PASS+1))
  else
    echo "FAIL $name (see ${LOG_DIR}/${name}.log)"; FAIL=$((FAIL+1)); FAILED_LIST="$FAILED_LIST $name"
  fi
done
echo "----------------------------------------"
echo "PASS=$PASS FAIL=$FAIL"
[ -n "$FAILED_LIST" ] && echo "FAILED:$FAILED_LIST"
exit $FAIL
