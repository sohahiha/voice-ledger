# 語音記帳（網頁版 / PWA）

目前版本：**v1.2.0**　｜　[更新紀錄](CHANGELOG.md)　｜　[下載 APK](https://github.com/sohahiha/voice-ledger/releases/latest)

用說的就能記帳，也能用語音查帳。所有資料只存在手機裡，不會上傳。

## 功能
- **語音記帳**：按麥克風說「午餐牛肉麵 150 元」「昨天搭計程車 230」，自動整理出項目、金額、分類、日期、時間，確認後儲存
- **語音查帳**：說「昨天花了多少？」「11月29號花了多少」「這個月餐飲花多少？」，直接跳到那天／那段期間的紀錄並回答總金額（可開啟語音唸出答案）
- **每日紀錄**：今天 / 昨天 / 本週 / 本月、左右切換日期、月曆選日期、關鍵字搜尋
- **統計**：每月總支出、預算使用率、平均每天、各分類金額與比例
- **其他**：點紀錄可編輯或刪除（可復原）、每月預算、匯出 CSV、深色模式、離線可用
- 不支援語音的環境也能用打字輸入（可搭配鍵盤上的 🎤）

## 檔案
| 檔案 | 用途 |
|---|---|
| index.html | 主頁面 |
| style.css | 外觀（Material 3 綠色系，支援深色模式） |
| app.js | 所有功能（語音辨識、解析、資料儲存） |
| manifest.webmanifest / sw.js / icons/ | 讓它可以「安裝」成 App、離線使用 |

## 怎麼試用
語音辨識需要 **HTTPS 網址**，直接點開 index.html 檔案麥克風可能不能用。

1. 把整個資料夾放到免費的 HTTPS 空間，例如 GitHub Pages、Netlify Drop（拖曳上傳即可）
2. 用 Android 手機的 **Chrome** 打開網址
3. 第一次按麥克風時允許「麥克風」權限
4. Chrome 選單 → **「加到主畫面」/「安裝應用程式」**，就會像 App 一樣出現在桌面

## 變成 APK
**方法一（最簡單，推薦）：PWABuilder**
1. 先完成上面的步驟 1，取得 HTTPS 網址
2. 到 https://www.pwabuilder.com 貼上網址 → Package for stores → Android
3. 下載產生的 APK（自己安裝）或 AAB（上架 Google Play）
這種 APK 是用 Chrome 執行，所以語音辨識可以直接用。

**方法二：Capacitor（App 完全內建，不需要網址）**
Android 內建的 WebView **不支援**網頁語音辨識，需要加裝原生外掛：
```
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor-community/speech-recognition
npx cap init 語音記帳 com.example.voiceledger --web-dir .
npx cap add android
npx cap sync
```
app.js 已經寫好偵測這個外掛的程式碼（Capacitor 環境會自動改用原生語音辨識），但這部分還沒在實機上測試過。
另外要在 AndroidManifest.xml 加上 `RECORD_AUDIO` 權限。

## 下載 APK（自動編譯）
每次把程式推到 `main`，GitHub Actions 會自動編譯 APK（設定在 `.github/workflows/android.yml`，編譯腳本是 `android-build/build.sh`），
完成後放在專案的 **Releases** 頁面：https://github.com/sohahiha/voice-ledger/releases/latest

- APK 版使用 Android 內建的語音辨識（@capacitor-community/speech-recognition 外掛）
- `android-build/debug.keystore` 是固定的測試用簽章，讓新版可以直接覆蓋安裝；要上架 Google Play 時請改用自己的正式簽章

## 發新版的方法
1. 修改 `VERSION` 和 `app.js` 裡的 `APP_VERSION`（兩個要一樣）
2. 在 `CHANGELOG.md` 最上面和 `app.js` 的 `CHANGELOG` 加上這一版的更新內容
3. 推到 `main`，GitHub 會自動編譯並發布 `v版本號` 的 Release
