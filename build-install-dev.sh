#!/usr/bin/env bash
set -euo pipefail

# Run from any directory; build and install the developer VS Code extension.
ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

command -v pnpm >/dev/null 2>&1 || { echo "Error: pnpm is required." >&2; exit 1; }
command -v code >/dev/null 2>&1 || { echo "Error: VS Code CLI 'code' is required." >&2; exit 1; }

pnpm run compile

# The version comes from the extension's package.json, so the script never needs editing on a version bump.
VERSION="$(node -p "require('./apps/extension/package.json').version")"
OUTPUT_FILE="$ROOT_DIR/apps/extension/mittr-coder-${VERSION}-develop-$(date +%F).vsix"
(
  cd apps/extension
  pnpm exec vsce package --no-dependencies --out "$OUTPUT_FILE"
)

code --install-extension "$OUTPUT_FILE" --force
echo "Installed mittr-coder ${VERSION} from $OUTPUT_FILE"
