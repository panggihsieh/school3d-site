# SchoolIAM 教師登入

校園首頁、樹木現場採集與照片後台新增統一「S＋SchoolIAM＋登入」。原 Google 登入保留，仍只允許原指定管理教師；不開放學生管理權限，不變更既有照片、樹木資料或本機草稿。

- GitHub：`panggihsieh/school3d-site`，`main`；Pages 發布 `dist/`。
- Client ID：`school3d`。
- 唯一回呼：`https://panggihsieh.github.io/school3d-site/schooliam-callback.html`。
- 由既有 SchoolIAM Cloud Run 提供 `/v1/firebase-login/start` 與 `/exchange`，CORS 限 `https://panggihsieh.github.io`。密鑰只在中央後端。
- state、PKCE、nonce 與五分鐘一次性狀態在中央 Firestore；瀏覽器只保存一次性綁定，回呼先清除網址上的授權碼再交換。
- `iamClients/school3d/members/{iamUid}` 記錄已核對的本地 Firebase `localUid`。只對兩邊已驗證且 Google provider ID 一致的既有管理教師建立對照，不依顯示名稱猜測。
- 中央執行帳號在 school3d 僅有讀取 Firebase Auth 使用者的權限，並可對專用 `school3d-iam-signer` 帳號執行遠端 `signBlob`。不建立私鑰，不升級 Firebase Blaze，保留 Spark。
- 新憑證仍屬原 `school3d-site` 專案及同一個本地 UID，附帶 `schooliam: school3d-admin`。Worker 與 Firebase 規則只允許該限定宣告、已驗證指定管理教師信箱及正常有效簽章；沒有宣告的任意 custom 登入不能取得管理權限。

測試：`node --test tests/*.test.mjs`、`npm test --prefix upload-service`、`npm run build --prefix upload-service`。正式驗收須實際從本站進入 SchoolIAM，再回到 `field.html`，並確認教師身分與原有工作區可用；未登入的 Worker 寫入仍拒絕。不用正式上傳照片驗證登入，避免產生無關公開內容。
