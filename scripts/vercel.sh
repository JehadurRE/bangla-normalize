#!/bin/sh
# Install and build the static demo on Vercel.
#
# better-sqlite3 is a devDependency of packages/bangla-normalize. The FTS5
# tests and the bench use it. The library and the demo do not import it.
# 11.10.0 publishes no Node 26 prebuild, and the sources fail to compile
# there (V8 removed Object::GetPrototype and Context::GetIsolate), so a full
# `npm install` of the library fails the deploy. GitHub Actions still runs
# `npm ci && npm test` on Node 20 and 22, where the prebuild exists.
set -eu
cd "$(dirname "$0")/.."

case "${1:-}" in
  install)
    npm ci --prefix packages/bangla-normalize --omit=dev
    npm ci --prefix demo --include=dev
    if [ -e packages/bangla-normalize/node_modules/better-sqlite3 ]; then
      echo "better-sqlite3 must not be installed for the Vercel build" >&2
      exit 1
    fi
    ;;
  build)
    version=$(node -p "require('./packages/bangla-normalize/package-lock.json').packages['node_modules/typescript'].version")
    tools=$(mktemp -d)
    npm install --prefix "$tools" --ignore-scripts "typescript@${version}"
    PATH="$tools/node_modules/.bin:$PATH" npm run build --prefix packages/bangla-normalize
    npm run build --prefix demo
    ;;
  *)
    echo "usage: scripts/vercel.sh install|build" >&2
    exit 2
    ;;
esac
