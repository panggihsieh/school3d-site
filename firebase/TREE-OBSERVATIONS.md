# 校樹課堂觀察與地圖定位

共用 Firebase 專案 `school3d-site`，Firestore `(default)` 位於 `asia-east1`。不使用 Storage 或 Cloud Functions。

- 老師開啟 `tree/#classroom`，只有已驗證的 `teacher.hsieh@gmail.com` 透過 Google 登入可管理課堂。
- 選擇 1～8 小時建立課堂，取得隨機 8 碼代碼。開始時間來自 Firestore `serverTimestamp`。
- 學生填代碼與姓名，使用 Anonymous Auth；不要求學生 Gmail。姓名為自行填寫，不是學籍驗證。
- 地圖選樹後按「調查這棵樹」。位置不預填；外形與辨識提供 AI 預寫提示，學生另填生活化補充。
- 學生每次送出均 `addDoc` 新增，不能更新或刪除舊紀錄，也不能改寫入班姓名；換學生需先離開。
- 畫面顯示 `林o安` 或 `歐oo明`；完整姓名另存於私人名冊，其他學生無權讀取。
- 老師選課堂後可讀取全部學生觀察、匯出 JSON、修改補充欄位；學生歸屬與原 AI 提示保留。

## 到期由伺服器判定

規則使用 `request.time < createdAt + duration.value(durationHours, 'h')`。關閉頁面、重新整理或修改裝置時間均無法延長。到期後學生不能加入或新增，老師仍可查看及修改。開始時間與時長建立後不可變更，新活動請另建課堂。

## 文件與權限

| 路徑 | 學生 | 管理老師 | 未登入者 |
|---|---|---|---|
| `treeLessons/{code}` | 只可讀取有效代碼，不可列出代碼 | 建立、讀取 | 無 |
| `treeLessons/{code}/students/{uid}` | 有效時間內新增自己的名冊，讀取自己的姓名 | 讀取名冊 | 無 |
| `treeObservations/{id}` | 有效時間內新增，讀取自己的紀錄；不可更新、刪除 | 讀取、修改補充 | 無 |
| `treeMapPositions/{treeId}` | 讀取 | 保存確認的位置與描述 | 讀取 |

地圖使用 SVG 600×400 底圖座標，不是重新量測 GPS。Unlock 後可按住橘色標記用滑鼠拖曳，或用方向鍵微調；點擊空白處不會移動樹木；按「確認位置並 Lock」才寫入 `locked: true`。取消／離頁放棄未保存的移動；教育部原始經緯度不變。

## 設定與發布

`dist/tree/observation-firebase-config.js` 僅含 Firebase 網頁公開設定，不可放服務帳戶、OAuth token 或 OpenAI Secret。
Authentication 使用 Google 與 Anonymous，授權網域含 `panggihsieh.github.io`，本機 Google 登入請使用已授權的 `localhost`。

```powershell
npx firebase-tools deploy --only firestore:rules --project school3d-site
```

`firestore.rules` 保留既有照片權限。共用專案若從其他儲存庫部署，須合併完整規則，避免用舊照片規則覆蓋課堂功能。
前端與規則統一維護於 school3d-site；GitHub Pages 發布 dist/，新入口為 /school3d-site/tree/。不公開名冊、學生匯出檔或本機草稿。

## 驗證

```powershell
node --test tests/imported-tree-observation.test.mjs
node --test tests/imported-tree-map.test.mjs
python tools/test_notebook_access.py
python tools/test_notebook_live.py
```

Python 工具使用現有 gcloud 登入，token 只留在程序記憶體。第一支編譯規則、模擬權限；第二支建立拋棄式測試課堂／匿名帳號，驗證實際權限後移除該次測試資料。
官方依據：[Firestore 權限](https://firebase.google.com/docs/firestore/security/rules-conditions)、[匿名登入](https://firebase.google.com/docs/auth/web/anonymous-auth)、[欄位限制](https://firebase.google.com/docs/firestore/security/rules-fields)。

本次整合只搬入規則原始碼，沒有重新部署 Firebase 規則，也沒有搬移雲端資料。保留遠端現行 SchoolIAM 與課堂完整規則，不另行改動登入權限。
