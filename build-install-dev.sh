#!/usr/bin/env bash
set -euo pipefail

# Run from any directory; build and install the developer VS Code extension.
ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

command -v pnpm >/dev/null 2>&1 || { echo "Error: pnpm is required." >&2; exit 1; }
command -v code >/dev/null 2>&1 || { echo "Error: VS Code CLI 'code' is required." >&2; exit 1; }

pnpm run compile
(
  cd apps/extension
  pnpm exec vsce package --no-dependencies
)

OUTPUT_FILE="$ROOT_DIR/apps/extension/mittr-coder-develop-$(date +%F).vsix"
mv "$ROOT_DIR/apps/extension/mittr-coder-0.10.1.vsix" "$OUTPUT_FILE"
code --install-extension "$OUTPUT_FILE" --force
