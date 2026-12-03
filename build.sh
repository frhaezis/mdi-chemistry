#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist
rm -rf dist/data
cp -R site/. dist/
if node -e "process.exit(require('./dist/data/service.json').mode === 'external' ? 0 : 1)"; then
  rm dist/data/homework.json
fi
touch dist/.nojekyll
