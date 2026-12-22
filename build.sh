#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist
# Replace generated trees that may still contain retired scenes.
rm -rf dist/data dist/physics dist/shared/cells
cp -R site/. dist/
node --input-type=module - <<'JS'
import {readFileSync, writeFileSync} from 'node:fs';
import {homeworkSummary} from './reports/homework-summary.mjs';
const catalog = JSON.parse(readFileSync('site/data/homework.json', 'utf8'));
writeFileSync('dist/data/homework-summary.json', JSON.stringify(homeworkSummary(catalog)));
JS
if node -e "process.exit(require('./dist/data/service.json').mode === 'external' ? 0 : 1)"; then
  rm dist/data/homework.json
fi
touch dist/.nojekyll
