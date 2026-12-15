# 四主題圖形與標示定位管理

首頁的「校園空間、植物碳資訊、鳥類觀察、生態景點」使用共用空拍座標與設定。

## 管理者操作

1. 使用原有 Google 或 SchoolIAM 管理者帳號登入，開啟首頁「管理圖形與標示」，或由教師後台選「四主題圖形／Lock 管理」。
2. 在圖形、校舍輪廓、名稱、站點、樹冠、鳥圖或景點上按右鍵，選 Lock／Unlock。鍵盤可用 Shift+F10。觸控裝置可從選單選取項目，再按 Lock／Unlock。
3. Unlock 後可拖曳；方向鍵移動 1 個原始畫布像素，Shift 加方向鍵移動 10 像素。也可選取項目後按「點圖移動選取項目」。
4. 校舍輪廓與名稱是不同項目，可各自移動、鎖定。輪廓是示意範圍；空拍照片不會被移動或重建。位置不代表 GPS 或測繪結果。
5. 「全局 Lock／Unlock」涵蓋四主題所有項目，包含目前未顯示或被篩選的項目；之後仍可針對個別項目設定例外。
6. 按「儲存並同步全站」才會發布。發布前的草稿保存在本機，可匯出備份；退出編輯或登出時，畫面顯示已發布版本。
7. 生態景點未定位者僅在管理模式暫放中央，須選取並移動後才能發布為已標示位置。Unlock 本身不會宣告已定位。

## 共用儲存與衝突保護

`/campus/layers` 的既有 Durable Object 保存 `settings.objectState`，採 2004 × 1745 原始畫布像素的相對位移，避免圖幅或裝置尺寸變更造成漂移。每筆覆寫含可選的 `locked`、`dx`、`dy`；沒有個別設定時繼承 `defaultLocked`（預設 true）。物件 ID 使用固定清單驗證。

寫入沿用 Firebase 管理者驗證及 `expectedRevision`，拒絕過期版本，不覆蓋其他裝置的修改。發布後重新讀取核對；公開頁面每約 5 秒取得新版。離線顯示內建快照，不宣稱已取得雲端最新版。有未發布草稿時保留草稿並提示衝突，須先匯出，再載入全站設定。

舊版客戶端未提交 `objectState` 時，後端保留已發布值。圖層調整頁也保留此欄位，避免調整樹冠大小或遮罩時清除定位。教師後台舊區域編輯頁保留名稱文字編輯，位置移動統一導向首頁共用管理。

樹冠影像從原照片固定來源擷取，再套用目的位置；公開校樹互動頁的點位與影像使用相同位移。拍攝地圖與空間拍攝頁的站點標示也讀取共用設定。此定位不變更採集用的原始 GPS，也不修改另存於 Firestore 的手繪俯視圖校準稿。

## 驗證

- `node --test tests/*.test.mjs`
- `npm test --prefix upload-service`
- `npm run build --prefix upload-service`
- 瀏覽器隔離管理者測試涵蓋右鍵、鍵盤、實際拖曳、全局設定、四主題與登出唯讀；測試頁不發布，不使用正式管理者權杖寫入測試位置。

後端部署可用 `npx wrangler deploy --durable-objects-code-update-mode immediate`，讓共用儲存物件立即採用新版程式；部署後 GET `/campus/layers` 核對 `objectState`，不藉由寫入測試座標驗證正式資料。參考：[Cloudflare Durable Objects 程式更新](https://developers.cloudflare.com/durable-objects/deployments/durable-objects-code-updates/)。
