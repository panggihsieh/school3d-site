# 校樹碳匯探險隊整合

- 日期：2026/12/14。
- 來源：panggihsieh/school3d，提交 cf75658a7e627c82d316c18f9b5245eecd7015a6，tree/ 資料夾。
- 目前原始碼：本倉庫 dist/tree/；網站入口 /school3d-site/tree/。
- 功能：步測樹高、iPad 現勘、胸圍與碳儲量、校樹地圖與教師標點、課堂／學生觀察、統計報表、JSON/CSV 匯出匯入、年度維護排碳工具。
- tree-source.js 與維護工具共用 ../data.json，主站資料失敗時才讀 plants.json 備份。
- Firebase 公開設定保留原 school3d-site 專案；課堂、學生觀察、教師地圖資料無搬移、無新增公開權限。保留同步取得的現行 SchoolIAM／照片／課堂完整規則，未部署規則。
- 舊站與新站同屬 panggihsieh.github.io origin，既有本機儲存鍵沿用。使用前可由舊站匯出 JSON 備份；本次不清除本機資料。
- 原校園主站、SchoolIAM 登入及校園圖層採遠端最新版本 fcc240d，避免覆蓋既有更新。
- 原 tree 文件、教學參考資料與資產一併保留；資產說明見 TREE-IMPORT-ASSET-LICENSE.md。原文件中的舊測試結果屬歷史紀錄。
- 本次不修改 school3d 舊倉庫或舊網址，後續請只在 school3d-site 維護新入口。

檢查：`node --test tests/*.test.mjs`；前端發布：`node scripts/stamp-version.mjs` 後提交並推送 main，沿用 GitHub Pages 工作流程。
