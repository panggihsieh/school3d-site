# 校樹碳匯探險隊

統一維護於 panggihsieh/school3d-site 的 dist/tree/，新入口：https://panggihsieh.github.io/school3d-site/tree/ 。

- index.html、quest.js、quest.css：探險學習入口與互動頁。
- quest-core.js、field-core.js：樹高、胸圍、材積與碳儲量計算。
- field-ui.js、field-hardware.js：iPad 現勘與裝置功能。
- map-core.js、map-position-ui.js：校樹地圖與教師位置校正。
- observation-*、classroom-ui.js：課堂與學生觀察。
- tree-source.js：主資料 ../data.json，plants.json 為失敗時備份。
- maintenance.html、app.js、carbon.js：原年度維護排碳工具。
- 資源/、assets/：原教學參考資料與網站圖片。

Firebase 公開設定在 observation-firebase-config.js，沿用 school3d-site 雲端專案。規則在倉庫 firebase/firestore.rules；GitHub Pages 不自動部署 Firebase 規則。

單次碳儲量不等於年度吸碳；示範與實測分開統計。本機記錄與課堂資料維持既有儲存方式。

在倉庫根目錄執行 node --test tests/*.test.mjs；以 dist/ 為 HTTP 根目錄預覽 /tree/。整合來源與維護說明見 ../../docs/TREE-INTEGRATION.md。其他原文件與測試報告保留作歷史參考，路徑以本說明為準。
