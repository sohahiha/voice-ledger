#!/usr/bin/env bash
# 把網頁版包成 Android APK（在 GitHub Actions 上執行）
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
B="${RUNNER_TEMP:-/tmp}/voice-ledger-android"
VERSION_CODE="${GITHUB_RUN_NUMBER:-1}"

rm -rf "$B" && mkdir -p "$B/www"
cp "$ROOT"/{index.html,app.js,style.css,manifest.webmanifest,sw.js} "$B/www/"
cp -r "$ROOT/icons" "$B/www/"
cd "$B"

cat > package.json <<'JSON'
{ "name": "voice-ledger", "version": "1.0.0", "private": true }
JSON
npm install --no-audit --no-fund \
  @capacitor/core@7.6.11 @capacitor/cli@7.6.11 @capacitor/android@7.6.11 \
  @capacitor-community/speech-recognition@7.0.1

cat > capacitor.config.json <<'JSON'
{
  "appId": "io.github.sohahiha.voiceledger",
  "appName": "語音記帳",
  "webDir": "www",
  "android": { "backgroundColor": "#F5FBF5" }
}
JSON

npx cap add android
npx cap sync android

# 版本號：每次編譯 +1，新版可以直接覆蓋安裝
sed -i -E "s/versionCode [0-9]+/versionCode ${VERSION_CODE}/; s/versionName \"[^\"]*\"/versionName \"1.0.${VERSION_CODE}\"/" android/app/build.gradle

# App 圖示
RES=android/app/src/main/res
rm -rf "$RES/mipmap-anydpi-v26"
cp -r "$ROOT/android-build/res/." "$RES/"

# 固定的簽章（之後的新版才能覆蓋安裝舊版）
mkdir -p "$HOME/.android"
cp "$ROOT/android-build/debug.keystore" "$HOME/.android/debug.keystore"

cd android
chmod +x gradlew
./gradlew assembleDebug --no-daemon --stacktrace
cp app/build/outputs/apk/debug/app-debug.apk "$ROOT/voice-ledger.apk"
ls -la "$ROOT/voice-ledger.apk"
