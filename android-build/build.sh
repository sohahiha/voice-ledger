#!/usr/bin/env bash
# 把網頁版包成 Android APK（在 GitHub Actions 上執行）
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
B="${RUNNER_TEMP:-/tmp}/voice-ledger-android"
VERSION_CODE="${GITHUB_RUN_NUMBER:-1}"
VERSION_NAME="$(tr -d ' \n' < "$ROOT/VERSION")"
# app.js 裡顯示的版本要跟 VERSION 檔一致
grep -q "APP_VERSION = '${VERSION_NAME}'" "$ROOT/app.js" || { echo "app.js 的 APP_VERSION 跟 VERSION（${VERSION_NAME}）不一致"; exit 1; }

rm -rf "$B" && mkdir -p "$B/www"
cp "$ROOT"/{index.html,app.js,style.css,manifest.webmanifest,sw.js} "$B/www/"
cp -r "$ROOT/icons" "$ROOT/fonts" "$B/www/"
cd "$B"

cat > package.json <<'JSON'
{ "name": "voice-ledger", "version": "1.0.0", "private": true }
JSON
npm install --no-audit --no-fund \
  @capacitor/core@7.6.11 @capacitor/cli@7.6.11 @capacitor/android@7.6.11 \
  @capacitor-community/speech-recognition@7.0.1 \
  @capacitor/local-notifications@7.0.7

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

# 版本號：versionName 用 VERSION 檔；versionCode 每次編譯 +1，新版才能覆蓋安裝
sed -i -E "s/versionCode [0-9]+/versionCode ${VERSION_CODE}/; s/versionName \"[^\"]*\"/versionName \"${VERSION_NAME}\"/" android/app/build.gradle

# App 圖示
RES=android/app/src/main/res
rm -rf "$RES/mipmap-anydpi-v26"
cp -r "$ROOT/android-build/res/." "$RES/"

# 固定的簽章（之後的新版才能覆蓋安裝舊版）：直接寫進 build.gradle，不依賴主機的預設位置
KS="$ROOT/android-build/debug.keystore"
python3 - "$KS" <<'PY'
import re, sys
p = 'android/app/build.gradle'
s = open(p).read()
block = f"""android {{
    signingConfigs {{
        debug {{
            storeFile file("{sys.argv[1]}")
            storePassword "android"
            keyAlias "androiddebugkey"
            keyPassword "android"
        }}
    }}
"""
s = re.sub(r'^android \{\n', block, s, count=1, flags=re.M)
open(p, 'w').write(s)
PY
grep -n "storeFile" android/app/build.gradle

cd android
chmod +x gradlew
./gradlew assembleDebug --no-daemon --stacktrace
cp app/build/outputs/apk/debug/app-debug.apk "$ROOT/voice-ledger.apk"
ls -la "$ROOT/voice-ledger.apk"
# 確認簽章是固定的那把
keytool -printcert -jarfile "$ROOT/voice-ledger.apk" | grep SHA256
