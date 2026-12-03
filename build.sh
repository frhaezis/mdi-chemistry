#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist
rm -rf dist/data
cp -R site/. dist/
touch dist/.nojekyll
