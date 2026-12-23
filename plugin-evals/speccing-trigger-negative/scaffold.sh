#!/usr/bin/env bash
# The speccing-trigger fixture with its product state removed: same code, same
# test suite, no product/ directory, and no pointer to one in the README or in
# the exporter's comment.
#
# The runner gives this script no path variables, and its cwd is the run's
# working directory, so the fixture is found relative to this file.
set -euo pipefail

case_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fixture="$case_dir/../../evals/fixtures/tallyhouse-product"

test -d "$fixture" || {
  echo "fixture missing: $fixture (case dir: $case_dir)" >&2
  exit 1
}

cp -R "$fixture/package.json" "$fixture/src" "$fixture/test" .
grep -v 'product/' "$fixture/README.md" > README.md
sed 's/ (spec reports\.md B-3)//' "$fixture/src/exporter.js" > src/exporter.js

git init -q -b main
git config user.email fixture@example.com
git config user.name fixture
git add README.md package.json src test
git commit -q -m "tallyhouse: 0.3.0, JSON export"
