#!/bin/bash
# Builds the Mac installer, GemsForge-My-AI-Kit.pkg, from clients/kit.
# Runs on macOS only (pkgbuild and productbuild come with macOS).
# Usage: clients/kit/installer/mac/build-pkg.sh [version]
# Without a version it uses the kit's own, from clients/kit/VERSION.
# Output: dist/client-kit/GemsForge-My-AI-Kit.pkg at the repository root.
# Unsigned by owner decision (16 Dec 2026, story GemsForge/platform#162).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
KIT="$(cd "$HERE/../.." && pwd)"
VERSION="${1:-$(tr -d '[:space:]' < "$KIT/VERSION")}"
case "$VERSION" in
  [0-9]*.[0-9]*.[0-9]*) ;;
  *) echo "Not a version: '$VERSION'. Check clients/kit/VERSION." >&2; exit 1 ;;
esac
ROOT="$(cd "$KIT/../.." && pwd)"
OUT="$ROOT/dist/client-kit"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# Payload: what lands in ~/Library/Application Support/GemsForge/My AI Kit.
PAYLOAD="$WORK/payload"
mkdir -p "$PAYLOAD"
# "Start Setup (Mac).command" is in the payload so the setup can be run again
# from the kit's own copy, with its dialogs (for example to pick another
# workspace type; the installer itself can't ask).
cp "$KIT/Setup-MyAI.sh" "$KIT/Start Setup (Mac).command" "$KIT/Start-Here.html" "$KIT/README.md" "$PAYLOAD/"
cp -R "$KIT/codex" "$KIT/setup" "$PAYLOAD/"
chmod +x "$PAYLOAD/Setup-MyAI.sh" "$PAYLOAD/Start Setup (Mac).command"

mkdir -p "$WORK/build" "$OUT"
pkgbuild --root "$PAYLOAD" \
  --identifier com.gemsforge.my-ai-kit \
  --version "$VERSION" \
  --install-location "/Library/Application Support/GemsForge/My AI Kit" \
  --scripts "$HERE/scripts" \
  "$WORK/build/my-ai-kit.pkg"

sed "s/__VERSION__/$VERSION/" "$HERE/Distribution.xml" > "$WORK/Distribution.xml"
productbuild --distribution "$WORK/Distribution.xml" \
  --resources "$HERE/resources" \
  --package-path "$WORK/build" \
  "$OUT/GemsForge-My-AI-Kit.pkg"
echo "Built $OUT/GemsForge-My-AI-Kit.pkg"
