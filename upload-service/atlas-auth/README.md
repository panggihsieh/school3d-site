# 校樹管理員登入限制

此 Worker 獨立部署，沿用本站 Firebase 專案和 `dist/admin-auth.js` 的管理員判斷。沒有 GitHub 寫入權限，也不需要相片上傳服務的密鑰。

同一個 Cloudflare 來源 IP 在滾動 15 分鐘內失敗 5 次，從第 5 次起暫停校樹管理員登入 15 分鐘。鎖定前驗證成功會清除失敗紀錄。鎖定期間即使持有有效管理員憑證也無法通過登入檢查，重試不延長期限。共用對外 IP 的裝置會共用限制。

- `GET /status` 只查詢鎖定狀態。重新整理、取消 Google 視窗、憑證過期或驗證服務中斷均不累計。Google 自己處理的密碼輸入錯誤不會傳到本站。
- `POST /login` 檢查 Firebase ID token 和管理員權限。提交不符資格的登入憑證會計數。鎖定時回應 HTTP 429 和剩餘秒數。登入頁和定位編輯頁都會確認權限，服務無法連線時不開啟編輯器。
- 來源取自 Cloudflare 的 `CF-Connecting-IP`，每個來源對應一個 SQLite Durable Object。應用程式的計數資料只保存時間戳記，到期由 alarm 清理。不要記錄 Authorization 標頭。
- 僅限制校樹管理員新登入及重新開啟編輯頁，不撤銷既有 Firebase 工作階段，不更動 Firestore 規則，也不限制學生唯讀連結或其他服務。

## 維護

從儲存庫根目錄執行 `npm ci --prefix upload-service`、`node --test upload-service/atlas-auth.test.js`。部署時使用 `npx wrangler deploy --config upload-service/atlas-auth/wrangler.toml`，保留既有的物件類別及遷移紀錄。先確認服務的狀態查詢能正常回應，再發布 GitHub Pages。測試鎖定使用模擬時鐘和測試用 IP，避免鎖住正式站使用者。

本機開發用 `npx wrangler dev --local --config upload-service/atlas-auth/wrangler.toml --ip 127.0.0.1 --port 18965 --var ALLOWED_ORIGIN:http://127.0.0.1:18964`，並將 `dist` 目錄掛載到 `http://127.0.0.1:18964`。
