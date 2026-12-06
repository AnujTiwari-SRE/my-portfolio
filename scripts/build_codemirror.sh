#!/bin/bash
# Build the vendored CodeMirror 6 bundle for the Ciago OS Code editor.
# The repo has NO build step and NO TypeScript — this script is the only
# build: it bundles scripts/cm-entry.js with bun (installed in
# ~/workspace/cm-build) into public/vendor/codemirror-6.bundle.js.
# Re-run after changing cm-entry.js or upgrading the @codemirror packages.
# Usage: bash scripts/build_codemirror.sh
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BUILD_DIR="$HOME/workspace/cm-build"
BUN=/opt/hatch-image/bin/bun
if [ ! -x "$BUN" ]; then echo "bun not found at $BUN"; exit 1; fi
if [ ! -d "$BUILD_DIR/node_modules" ]; then
  echo "installing CodeMirror packages in $BUILD_DIR ..."
  (cd "$BUILD_DIR" && "$BUN" install)
fi
cp "$ROOT/scripts/cm-entry.js" "$BUILD_DIR/cm-entry.js"
(cd "$BUILD_DIR" && "$BUN" build cm-entry.js --target=browser --format=iife --minify --outfile="$ROOT/public/vendor/codemirror-6.bundle.js")
ls -la "$ROOT/public/vendor/codemirror-6.bundle.js"
grep -c "CM6" "$ROOT/public/vendor/codemirror-6.bundle.js" | head -1
echo "bundle built: $ROOT/public/vendor/codemirror-6.bundle.js"
