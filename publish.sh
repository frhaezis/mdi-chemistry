#!/usr/bin/env bash
# Build from the current source checkout and publish only static files.
set -euo pipefail
cd "$(dirname "$0")"
repo="$(pwd)"
branch=gh-pages
./build.sh
work="$(mktemp -d)"
trap 'git -C "$repo" worktree remove --force "$work" >/dev/null 2>&1 || true; rmdir "$work" 2>/dev/null || true' EXIT
if git ls-remote --exit-code origin "refs/heads/$branch" >/dev/null; then
  git fetch origin "refs/heads/$branch"
  git worktree add --detach "$work" FETCH_HEAD
else
  rc=$?
  if [ "$rc" -ne 2 ]; then exit "$rc"; fi
  empty="$(git mktree </dev/null)"
  root="$(git commit-tree "$empty" -m 'Initialize static publishing branch')"
  git worktree add --detach "$work" "$root"
fi
find "$work" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf -- {} +
cp -R dist/. "$work/"
git -C "$work" add -A
if ! git -C "$work" diff --cached --quiet; then
  git -C "$work" commit -m "Publish static site from $(git rev-parse --short HEAD)"
fi
git -C "$work" push origin "HEAD:refs/heads/$branch"
