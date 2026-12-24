#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${HOME}/flashcards-offline-apk"
GITHUB_USER="fcalheiros"
REPO_NAME="Flashcards"
TAG="${1:-v1.0.0}"
VERSION="${TAG#v}"
KEYSTORE_PATH="${2:-${HOME}/.android/flashcards-release.jks}"
KEY_ALIAS="${3:-flashcards}"
SDK_DIR="${ANDROID_HOME:-${HOME}/Android/Sdk}"
APK_BASENAME="flashcards-${VERSION}-release.apk"
OUT_APK="${PROJECT_DIR}/release/${APK_BASENAME}"

[ -d "${PROJECT_DIR}/android" ] || { echo "ERROR: Android project not found" >&2; exit 1; }
cd "${PROJECT_DIR}"
echo "sdk.dir=${SDK_DIR}" > android/local.properties

mkdir -p "$(dirname "${KEYSTORE_PATH}")" "${PROJECT_DIR}/release"
read -r -s -p "Keystore password: " STORE_PASS; echo
read -r -s -p "Key password (leave empty to reuse keystore password): " KEY_PASS; echo
KEY_PASS="${KEY_PASS:-$STORE_PASS}"

if [ ! -f "${KEYSTORE_PATH}" ]; then
  keytool -genkeypair -v -keystore "${KEYSTORE_PATH}" -alias "${KEY_ALIAS}" -keyalg RSA -keysize 2048 -validity 10000 -storepass "${STORE_PASS}" -keypass "${KEY_PASS}" -dname "CN=falexc, OU=Mobile, O=falexc, L=Penafiel, S=Porto, C=PT"
fi

npx cap sync android
(cd android && ./gradlew assembleRelease -Pandroid.injected.signing.store.file="${KEYSTORE_PATH}" -Pandroid.injected.signing.store.password="${STORE_PASS}" -Pandroid.injected.signing.key.alias="${KEY_ALIAS}" -Pandroid.injected.signing.key.password="${KEY_PASS}")

UNSIGNED_APK="android/app/build/outputs/apk/release/app-release-unsigned.apk"
SIGNED_GRADLE_APK="android/app/build/outputs/apk/release/app-release.apk"
if [ -f "${SIGNED_GRADLE_APK}" ]; then
  cp "${SIGNED_GRADLE_APK}" "${OUT_APK}"
elif [ -f "${UNSIGNED_APK}" ]; then
  BUILD_TOOLS_DIR="$(ls -d "${SDK_DIR}/build-tools/"* 2>/dev/null | sort -V | tail -n 1 || true)"
  [ -n "${BUILD_TOOLS_DIR}" ] && [ -x "${BUILD_TOOLS_DIR}/apksigner" ] || { echo "ERROR: apksigner not found" >&2; exit 1; }
  ALIGNED_APK="android/app/build/outputs/apk/release/app-release-aligned.apk"
  [ -x "${BUILD_TOOLS_DIR}/zipalign" ] && "${BUILD_TOOLS_DIR}/zipalign" -p -f 4 "${UNSIGNED_APK}" "${ALIGNED_APK}" || cp "${UNSIGNED_APK}" "${ALIGNED_APK}"
  "${BUILD_TOOLS_DIR}/apksigner" sign --ks "${KEYSTORE_PATH}" --ks-key-alias "${KEY_ALIAS}" --ks-pass "pass:${STORE_PASS}" --key-pass "pass:${KEY_PASS}" --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "${OUT_APK}" "${ALIGNED_APK}"
else
  echo "ERROR: Release APK not found" >&2; exit 1
fi

BUILD_TOOLS_DIR="$(ls -d "${SDK_DIR}/build-tools/"* 2>/dev/null | sort -V | tail -n 1 || true)"
[ -n "${BUILD_TOOLS_DIR}" ] && [ -x "${BUILD_TOOLS_DIR}/apksigner" ] && "${BUILD_TOOLS_DIR}/apksigner" verify --verbose "${OUT_APK}" || true

SHA256="$(sha256sum "${OUT_APK}" | awk '{print $1}')"
NOTES_FILE="${PROJECT_DIR}/release/RELEASE_NOTES_${TAG}.md"
cat > "${NOTES_FILE}" <<NOTES
Signed release APK for **Flashcards** \`${VERSION}\` (non-debug, v1/v2/v3 signing schemes).

## Changes

- Packaged the 100% offline Flashcards web app with Capacitor 6 for Android.
- Applied custom launcher icon and mipmap resources across Android densities.
- Added Spaced Repetition (SRS) queue, per-deck TTS voice selection, JSON/CSV import/export, and run history.
- Added English \`README.md\` user manual, \`PRIVACY_POLICY.md\`, and \`MIT\` license.

## Installation

1. Download \`${APK_BASENAME}\` from the release assets below.
2. If a previous debug build is installed on your device, uninstall it first.
3. Open the APK on your device (allowing installs from unknown sources when prompted), or install via ADB:
   \`\`\`bash
   adb install ${APK_BASENAME}
   \`\`\`

## Verification

- SHA-256: \`${SHA256}\`
NOTES

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  if gh release view "${TAG}" --repo "${GITHUB_USER}/${REPO_NAME}" >/dev/null 2>&1; then
    gh release upload "${TAG}" "${OUT_APK}" --repo "${GITHUB_USER}/${REPO_NAME}" --clobber
    gh release edit "${TAG}" --repo "${GITHUB_USER}/${REPO_NAME}" --title "Flashcards ${TAG}" --notes-file "${NOTES_FILE}"
  else
    gh release create "${TAG}" "${OUT_APK}" --repo "${GITHUB_USER}/${REPO_NAME}" --title "Flashcards ${TAG}" --notes-file "${NOTES_FILE}"
  fi
fi
