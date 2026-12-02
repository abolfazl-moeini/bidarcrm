#!/usr/bin/env bash
#
# Build the installable Bidar Connect zip for WordPress.
#
# Output: dist/bidar-connect-0.1.0.zip (top-level folder: bidar-connect/)
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/integrations/wordpress/bidar-connect"
DIST="$ROOT/dist"
VERSION="0.1.0"
STAGE="$(mktemp -d)"
ZIP="$DIST/bidar-connect-$VERSION.zip"

cleanup() {
  rm -rf "$STAGE"
}
trap cleanup EXIT

echo "==> Checking PHP syntax..."
while IFS= read -r -d '' f; do
  php -l "$f" > /dev/null
done < <(find "$SRC" -name '*.php' -print0)
echo "    PHP syntax OK."

echo "==> Checking for forbidden patterns..."
if grep -rInE 'apikey=|didar\.me|app\.didar' "$SRC"; then
  echo "ERROR: forbidden Didar reference found." >&2
  exit 1
fi
if grep -rInE 'dbDelta|\$wpdb|eval\(' "$SRC"; then
  echo "ERROR: forbidden Server-side pattern (dbDelta/\$wpdb/eval) found." >&2
  exit 1
fi
if ! grep -rq 'X-Api-Key' "$SRC"; then
  echo "ERROR: X-Api-Key header usage not found." >&2
  exit 1
fi
echo "    Pattern checks OK."

echo "==> Checking version consistency..."
grep -q "Version: $VERSION" "$SRC/bidar-connect.php" || { echo "ERROR: plugin header version mismatch." >&2; exit 1; }
grep -q "BIDAR_CONNECT_VERSION', '$VERSION'" "$SRC/bidar-connect.php" || { echo "ERROR: BIDAR_CONNECT_VERSION mismatch." >&2; exit 1; }
grep -q "Stable tag: $VERSION" "$SRC/readme.txt" || { echo "ERROR: readme.txt Stable tag mismatch." >&2; exit 1; }
echo "    Version $VERSION OK."

echo "==> Staging..."
mkdir -p "$STAGE/bidar-connect"
cp "$SRC/bidar-connect.php" "$STAGE/bidar-connect/"
cp -R "$SRC/includes" "$STAGE/bidar-connect/"
cp -R "$SRC/languages" "$STAGE/bidar-connect/"
cp "$SRC/readme.txt" "$STAGE/bidar-connect/"
cp "$SRC/uninstall.php" "$STAGE/bidar-connect/"
cp "$SRC/LICENSE" "$STAGE/bidar-connect/"
find "$STAGE" -name '.DS_Store' -delete || true

echo "==> Zipping..."
mkdir -p "$DIST"
rm -f "$ZIP"
(cd "$STAGE" && zip -qr "$ZIP" bidar-connect)

echo "==> Verifying..."
unzip -t "$ZIP" > /dev/null
echo "    Built: $ZIP"
unzip -l "$ZIP"
