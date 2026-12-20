#!/bin/bash
# From a macOS checkout with Xcode and npm dependencies installed, run
# bash desktop/macos/build.sh [--test]
set -euo pipefail
cd "$(dirname "$0")/../.."
src=desktop/macos
version=$(node -p 'require("./package.json").version')
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo 'Expected a numeric x.y.z version' >&2; exit 1; }
tmp=$(mktemp -d -t ohgame-mac)
trap 'rm -rf "$tmp"' EXIT
app="$tmp/image/OH-Game.app"
contents="$app/Contents"
bin="$contents/MacOS/OH-Game"
resources="$contents/Resources"
artifact="release/github/OH-Game-$version-macOS-universal.dmg"
mkdir -p "$resources" "$contents/MacOS" "$tmp/AppIcon.iconset" release/github
npm run build -- --outDir "$resources/Game" --emptyOutDir
sed "s/VERSION/$version/g" "$src/Info.plist" > "$contents/Info.plist"
plutil -lint "$contents/Info.plist"
xcrun swift "$src/Icon.swift" "$tmp/AppIcon.iconset"
iconutil -c icns "$tmp/AppIcon.iconset" -o "$resources/AppIcon.icns"

if [[ "${1:-}" == "--test" ]]; then
  xcrun swiftc "$src/Game.swift" "$src/Smoke.swift" -o "$bin"
  plutil -replace CFBundleIdentifier -string com.yunque.battle.macos.smoke "$contents/Info.plist"
  "$bin" write
  "$bin" read
  plutil -replace CFBundleIdentifier -string com.yunque.battle.macos "$contents/Info.plist"
fi
for arch in arm64 x86_64; do
  xcrun swiftc -target "$arch-apple-macosx13.0" -O -whole-module-optimization \
    "$src/Game.swift" "$src/App.swift" -o "$tmp/$arch"
done
xcrun lipo -create "$tmp/arm64" "$tmp/x86_64" -output "$bin"
for arch in arm64 x86_64; do
  xcrun lipo "$bin" -verify_arch "$arch"
done
codesign --force --sign - --timestamp=none "$app"
codesign --verify --deep --strict --all-architectures "$app"
ln -s /Applications "$tmp/image/Applications"
hdiutil create -quiet -volname "OH-Game $version" -srcfolder "$tmp/image" -fs HFS+ -format UDZO "$tmp/game.dmg"
hdiutil verify -quiet "$tmp/game.dmg"
mv "$tmp/game.dmg" "$artifact"
shasum -a 256 "$artifact"
