#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# Pass your own bundle identifier as the first argument if this placeholder
# collides with an existing App ID. The extension target is generated as
# "<bundle identifier>.Extension".
APP_BUNDLE_ID="${1:-dev.scriptshredder.ScriptShredder}"
# The extension manifest requires Safari 26, so iOS 26 is the practical floor.
DEPLOYMENT_TARGET="${2:-26.0}"
# Optional. When set, both targets get this development team in the project.
TEAM_ID="${3:-}"

npm run build:safari

rm -rf .output/safari-ios
xcrun safari-web-extension-packager .output/safari-mv3 \
  --project-location .output/safari-ios \
  --app-name ScriptShredder \
  --bundle-identifier "$APP_BUNDLE_ID" \
  --ios-only \
  --copy-resources \
  --no-open \
  --no-prompt \
  --force

PROJECT_FILE=".output/safari-ios/ScriptShredder/ScriptShredder.xcodeproj"

# Xcode 26+ packagers emit a JSON project.xcproj, older ones a project.pbxproj.
# Both formats are handled so the identifier, target and team below actually
# land in the project instead of silently no-opping.
node scripts/patch-ios-project.mjs "$PROJECT_FILE" \
  --app-id "$APP_BUNDLE_ID" \
  --deployment-target "$DEPLOYMENT_TARGET" \
  ${TEAM_ID:+--team-id "$TEAM_ID"}

# Answer App Store Connect export compliance in the bundle. Without this key each
# upload lands as MISSING_EXPORT_COMPLIANCE and never reaches testers, because the
# extension only speaks HTTPS, which is exempt encryption.
INFO_PLIST="$(dirname "$PROJECT_FILE")/ScriptShredder/Info.plist"
/usr/libexec/PlistBuddy -c "Add :ITSAppUsesNonExemptEncryption bool false" "$INFO_PLIST" 2>/dev/null \
  || /usr/libexec/PlistBuddy -c "Set :ITSAppUsesNonExemptEncryption false" "$INFO_PLIST"

if [ -n "$TEAM_ID" ]; then
  TEAM_LINE="Development team: ${TEAM_ID}"
else
  TEAM_LINE="Development team: choose one in Xcode"
fi

cat <<EOF

iOS Xcode project: .output/safari-ios/ScriptShredder/ScriptShredder.xcodeproj
iOS deployment target: ${DEPLOYMENT_TARGET}
App bundle ID: ${APP_BUNDLE_ID}
Extension bundle ID: ${APP_BUNDLE_ID}.Extension
${TEAM_LINE}

Next steps:
  1. Open the project in Xcode.
  2. Select your development team under Signing & Capabilities for BOTH the
     ScriptShredder and ScriptShredder Extension targets.
  3. Select your iPhone as the run destination and press Run.
  4. Trust the developer app on the iPhone if prompted.
  5. Enable the extension in Settings > Apps > Safari > Extensions.

A free Apple ID install expires after 7 days. Use a paid developer team,
TestFlight, or Ad Hoc distribution for a longer-lived install.
EOF
