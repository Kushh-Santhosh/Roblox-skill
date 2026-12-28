#!/usr/bin/env bash
set -euo pipefail
# Bootstraps a clean gitignored STUDIO_ROOT from our co-authored foundation repo.
# Usage: bash bootstrap_studio.sh <BASE_REPO_PATH> <STUDIO_ROOT>
BASE_REPO="${1:?Pass path to base/ clone}"
STUDIO_ROOT="${2:-./studio}"

SRC="${BASE_REPO}/ROBLOX ANIMATION STUDIO/three_studio"
SFX_DIR="${BASE_REPO}/ROBLOX ANIMATION STUDIO/06_AUDIO/Sound Effects"

if [ ! -d "$SRC" ]; then
  echo "ERROR: Missing $SRC" >&2
  exit 1
fi

mkdir -p "$STUDIO_ROOT"
rsync -a --exclude='out' --exclude='.git' --exclude='node_modules' "$SRC/" "$STUDIO_ROOT/"
if [ -d "$SFX_DIR" ]; then
  mkdir -p "$STUDIO_ROOT/public/sfx"
  rsync -a "$SFX_DIR/" "$STUDIO_ROOT/public/sfx/"
  [ -f "$SFX_DIR/credits.json" ] && cp "$SFX_DIR/credits.json" "$STUDIO_ROOT/sfx_credits.json"
fi

echo "Studio copied to $STUDIO_ROOT (base/ untouched). Install pinned deps inside $STUDIO_ROOT and run python3 parameterizer for STUDIO_ROOT paths."
