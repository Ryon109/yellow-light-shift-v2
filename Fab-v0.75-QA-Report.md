# 《值班大作戰》v0.75 獨立 QA 報告

**結論**　可交付本次驗證的靜態網站包。原候選版在正常手機流程可以開箱，但殘缺任務、損壞存檔、寫入失敗和小螢幕都能觸發實際問題。隔離副本已修正下列項目。未發布網站，未接觸玩家存檔。

**基準**　Fab-v0.75-QA-Candidate-r2.zip，29,463,920 位元組。測試前後核對原檔 SHA-256 均為 `bf756d53c7fdc4f3e37fb6e904a31d69fc1eec3e5d6392ba612a1aede98824c8`。所有 assets 與候選版逐檔相同。抽率、判定窗口、能力、成本、獎勵及存檔鍵均沿用。未新增圖片、模型或音樂。

## 測試方式與範圍

- Node.js 24.24.0 原候選 `node --test tests/v075.test.mjs` 通過 7/7。修正版同套 7/7，另加 11/11 獨立測試。抽率均用固定分點檢查演算法。故障注入與整合流程另計。
- Chromium 143.0.7499.0、Playwright、SwiftShader WebGL，以 Python HTTP 伺服器從根目錄的 index.html 進入。使用隔離瀏覽器、假存檔及指定亂數。測試用連接埠與正式網址獨立。
- 390×844 手機尺寸原版與修正版皆從靜音入口走過更新封面、載入、跳過開場、辦公室、配送、刮卡、退款、圖鑑及換裝。360×640 另用 Chromium 觸控事件。桌機 1024×720 走有聲入口。812×560 檢查辦公室與試穿。1100×720 強制 2D 備援跑反覆重載與計時。因刻意停用 WebGL 所產生的 context 提示屬預期。
- 觀測程式只在測試環境執行。部分測試以控制器直接定位、固定時鐘或模擬可見性，另有真實瀏覽器點擊、鍵盤、拖曳及截圖。以下分列證據。

## 可重現缺陷與處置

| 情境 | 候選表現 | 修正及驗證 |
|---|---|---|
| 同日三項任務中第二項為 null | 首頁讀取 claimed 拋錯，歡迎按鈕沒有綁定 | 依當天定義補損壞列，保留正常列、固定抽券結果與已領標記。原測例可進入，正常進度及已領狀態另測。 |
| 舊 JSON 截斷 | 啟動立即用零幣檔覆寫 | 原鍵保留，顯示警告。此時只在記憶體運作，直到明確匯入或重設。損壞字串仍在，匯入有效備份可恢復。寫入失敗的匯入與重設不取代原進度。 |
| 瀏覽器拒絕寫入 | 阿韋五星餘額由 4,321 降至 4,177，畫面配送中，本機仍為 4,321 且無待開結果 | 成功寫入後才推進開箱。失敗回復原款項與階段，顯示警告。揭曉失敗重試只退一次。每日全破獎勵也加入失敗回復。 |
| 同時擁有金色服與工牌，尚未領取榮耀 | 歡迎按鈕位置點到領取榮耀 | 延後至首頁顯示。重測歡迎按鈕可點，進首頁後仍能領取榮耀。 |
| 320×568 直式 | 圖鑑底列超出視窗 86 px，配送列超出 29 px | 內容區可縮並捲動，短螢幕減少間距。320×568、360×640、375×667、390×844、667×375、844×390、1366×768 檢查圖鑑、配送、封條、刮卡、揭曉的可用底列和頁籤，皆可命中且未超出底邊。此矩陣採 2D 備援。 |
| 第二彈仍顯示第一彈，配件數字停在舊版 | 標頭、運送說明、展示標籤和配件數量不一致 | 同步系列標示，圖鑑可在待開時切換，回配送仍鎖原系列。裝備更新為可抽 47、合計 51。 |
| 辦公室及換裝畫面 | 角色在走道趴下，第一人稱看窗外容易只看到窗台，茶水間同事擋住操作點，新年帽頂被裁掉 | 休息姿勢貼合實際座椅，起身回原可走位置。看窗外會轉向窗景。調整茶水間同事、牆角接縫和對話框位置。僅在換裝試戴新年高帽時加寬視野。截圖已檢查座位、四隻鳥與高帽全景。 |
| 更版及載入 | 入口帶版本但子模組網址未變，辦公室等待模型時沒有可見退出鍵 | 以相對 import map 統一子模組版本，入口與盲盒樣式加版本。模型就緒才隱藏退出導覽，忽略過期載入失敗。未連正式 CDN 驗證。 |

## 盲盒、經濟與存檔

- 18 個唯一 ID。每池 10,000 個等距區間中點各得隱藏 200、8 個常規各 1,225。兩彈各自以 8 款常規齊套，不需隱藏，各自解成就加 100 幣一次。全收藏桌機檔從 4,321 變 4,521。兩套圖鑑與靜態場景均實際載入。
- 兩套包裝均檢查前、背、側、頂材質。各拖動兩段共 698 px，約 360°，背面畫面為不同包裝。搖盒及待開後旋轉沒有改變已保存的結果。頂部滑軌與按鈕均可撕開。刮開前公布鍵停用。觸控拖撕、刮至 100% 後得到第二彈苦學麵，券 1→0、4,321 幣不變，第一彈歷史 3 保留，第二彈持有 1。
- 390×844 第二彈重複款 1,000→1,050 幣，持有仍 1。阿韋五星另測第一彈，裝備單抽連點只收 80，五連收 340，盲盒無券收 144，4,321→4,241→3,901→3,757。配送、已撕、瞇牌三階段逐一重載並改亂數，均維持阿黃。拒寫時揭曉不入帳，恢復後重試及重載為 3,807，歷史持有仍 3，pending 清空。一星、未裝備折扣、餘額不足與通用券優先另以函式檢查。
- 每日三項未全破不得領。10,000 個分點共 3,000 次中券，存讀後結果不變。全破 150 幣、CS 1、可能另得券 1。瀏覽器強制中券後跨重載只發一次，舊已領資料不再發。標準通關與無盡 89/90 秒給券界線另測。
- 保留 `yls_save_v2`。v0.74 的 35 萬檔解鎖前兩色。一般模式 30/35/40/45/50 萬各測門檻上下 1 分及正好達標，無盡最高分不代替一般分。已得服色保留。透過介面匯入舊 YLS2，YLS4 再匯出匯入，保留最高 500,000、9,876 幣、阿黃 3 及目前已讀版本。
- 幸福日領前重載仍鎖定，領後 3,957→4,807 幣。再重載並強制幸福日亂數仍為普通日，暫存返回沒有再領。另測一般班 44/45 秒且解 3 題的解除界線。

## 場景、視覺與性能

- 辦公室畫布 1024×720 填滿同尺寸視窗。第三、第一人稱、滑鼠拖曳、搖桿、觸控及 WASD 均有反應。八個目的地 56 條有向路線及線段插值均可走。對四面牆連續輸入，位置約停在 X −4.008、4.008，Z −2.318、2.498。兩種視角觀測位置都在牆內。此為座標和畫面檢查，未逐像素排查每個家具邊角。
- 在控制器設定各目的地的可走位置後，用畫面按鈕檢查同事、休息角落、座位、飲水機、微波爐、窗戶、展示櫃與無塵室門。裝水與加熱都有完成提示，休息可起身，窗外飛鳥有實際運動，另固定飛行進度檢視畫面。手機看到路過同事聊天。檢查互動前後的 stats 與餘額相同，門回到無塵室首頁。進收藏、回配送、開箱後返回工位可用。
- 以盲盒 renderer.render 呼叫數觀測。沒有移動或飛鳥、模型已就緒時，原畫質、節能辦公室、收藏架及兩套齊套場景各約 1.05 秒均新增 0 次重繪。主迴圈仍存在。辦公室省電關閉陰影，DPR 2 模擬下盲盒解析度倍率 1.45→1。120 次均勻時戳的省電繪製排程准許 30 次，這不是手機實測 FPS。
- 角色 18 張依 UR 4、SR 8、R 3、N 2、初始角色 1 顯示。既有角色池基礎分級 10/15/20/25%，另服色 20%、CS 10%。裝備池 N/R/SR/UR/EX/CS 的萬點結果依序 4,500/2,400/1,000/200/100/1,800，另測第 60 抽 EX 保底。配置與抽取程式均未改。
- 換裝介面掛載冰美式、識別證、外帶袋、通勤帽、通勤包、手機，核對 15＋14 組網格資料、頂點與索引數，並檢視正反面。異界三件、跨年六件、金色服及工牌均有實際畫面。金色材質 metalness 0.48 及 0.55。三組可見特效群數依序 4、4、2，省電後均隱藏，再關閉省電會恢復，存檔除 powerSaving 外一致。

## 計時、資源與音訊

| 模擬更新間隔 | 冷卻水 | 雷射 | IPA | 接晶圓 |
|---|---:|---:|---:|---:|
| 16、33、125、250 ms 各一輪的成功剩餘秒數 | 4.000 | 3.792 | 4.700 | 6.160 |

- 固定亂數、難度 1，在 Chromium 內驅動實際小關控制器及輸入，四種間隔判定一致。逾時後下一幀前的輸入皆失敗。模擬前景共 1 秒、背景 3 秒，5 秒小關剩 4 秒。主局模擬切到背景 1.5 秒，切換前後同為約 89.307 秒。未重跑 v0.73 每項計分、AVL 或原生背景凍結測試。
- 桌機實際載入百分比曾觀察到 8、28、34、88、100。載入較快時只出現一則幹話，測試端延遲場景請求可觀察到輪播。更新封面、手機 bay-mobile.glb 與桌機 bay.glb 均能載入。進度包含初始化與場景完成里程碑。不是所有資產的精確位元組總和。
- 主題曲 `assets/after-shift-theme.mp3` 與候選檔逐位元相同。既有工作區 music.mp3 與包內版本解碼後各約 168.281 秒，單聲道降採樣中段相關係數約 0.971，與既有音量處理版本相符。首頁 Web Audio 來源 loop 開啟，進辦公室仍為同曲。局內切至 game 原序列器並停主題曲，暫存返回再切回 lobby，捕捉到增益淡出入事件。未人工聽完一整輪。
- 撕紙音效實際觸發約 1.176 秒的非循環來源。附帶的 CC0-SFX-CREDITS.txt 對應 [BigSoundBank 的 Paper ripping #2](https://bigsoundbank.com/torn-paper-2-s3239.html)，來源頁標示 CC0。未重新下載或替換音檔。
- 入口靜態引用、37 筆模組映射、73 處相對匯入皆解析到包內檔案。檢查 39 個 GLB 的容器與資料範圍、27 張圖片解碼、4 個 MP3 解碼、2 個 JSON 語法。用隨包 Three.js 讀取全部 18 個本體和 18 個櫃用模型，均有有效幾何，動畫軌為 0。未逐一人工旋轉觀賞全部公仔。

## 使用與限制

解壓後讓 index.html、assets、css、js、vendor 保持相對位置。Windows 啟動檔會使用已安裝的 Python 在 127.0.0.1 的 8765 埠開站。勿用 file:// 直接開啟。保留原網域、協定、連接埠與瀏覽器設定檔才可沿用本機存檔，換址前請先匯出備份碼。舊檔讀取失敗時，請先確認備份再手動匯入或重設。

本次為雲端 Linux Chromium 測試。未實測 Windows 批次檔、iOS Safari、Android 實機、電池耗用、裝置發熱、長時間完整值班、跨分頁同時寫入、全部隨機排列及每種換裝組合。模擬存檔異常涵蓋上述案例，無法還原已遺失的資料。未驗證正式站快取與部署。測試腳本、截圖、舊版報告及 Blender 原始工程均未放入網站 ZIP。


## ZIP 逐檔清單

檔案位於網站根目錄，大小以解壓後的位元組計。下表列出 122 個檔案，含本報告。報告本身與 ZIP 的 SHA-256 隨交付訊息提供，避免將雜湊寫回被計算的檔案。

| 相對路徑 | 位元組 | SHA-256 |
|---|---:|---|
| Fab-v0.75-QA-Report.md | 24178 | — |
| `START-LOCAL-WINDOWS.cmd` | 509 | `ca6d94a95251c310903ebb12eb44827bc4082e007da768841e8f502e85d3615b` |
| `V075-UPDATE.txt` | 2284 | `226428cba50df1c7565319aa7bf40764a05aff612d16b595733e9fee371ace51` |
| `assets/after-shift-theme.mp3` | 2693372 | `3bd72feed9db97c5afc301610526fa01c7637d627df4250aa2f29efecb4276f5` |
| `assets/audio/CC0-SFX-CREDITS.txt` | 360 | `57e95b0815fb21a63eabca77e6e7439578e915557fd6dea23c50f16820dd17df` |
| `assets/audio/paper-tear.mp3` | 47373 | `53ed0201163a737fd87280dae081e6b5889f10f3080facb15dc02daef11c77c9` |
| `assets/bay-mobile.glb` | 10344200 | `a5839d07c237666bce025aa8fc0a88619e6dd4763255c018116e7fb0a6a171fa` |
| `assets/bay.glb` | 16814872 | `6c1d73dca380566bf5ab0ee11bfb8b2f43d6d1df727ccb16b1fd6fe5141527f9` |
| `assets/blindbox/acheng.glb` | 306748 | `cee1463076c203bd53e65d988310ab225f3a4b4d7f944cc60c2cb2b737191036` |
| `assets/blindbox/ada.glb` | 384148 | `66a5f6e0361e206777dcfd7eb1e698736191c1935ae63f9e6c07f3e8a8ff4cf9` |
| `assets/blindbox/ahan.glb` | 322656 | `5c8fd6af9f9a128bd058371718ec625a188aebf852ef12db794f473b2e0cf45c` |
| `assets/blindbox/ahuang.glb` | 300124 | `1998442e116998ae2639ef1d26ad071d84dfa0135caa18a1341bcebd780a6477` |
| `assets/blindbox/alin.glb` | 390284 | `766a4d6c4b20bfb3d172d23f0324d70c941f0ca14e501340729b3b63998123bf` |
| `assets/blindbox/asset-credits.json` | 2732 | `28da9ef9ffc50200393ad66eb97ad02c21c07121fbb3f0176416e861d44980af` |
| `assets/blindbox/atu.glb` | 344488 | `46e634b183918cfba0cb509682854a16db177e48ec9b28a5b2f2ed881a668f8a` |
| `assets/blindbox/ayou.glb` | 349292 | `58b86fd8def0e87a0967804d0421cc66afc5a89c7f83b34d83a459d432daa226` |
| `assets/blindbox/back.jpg` | 118990 | `65808e696f067a06821f664b6fbd2a5d2eb3315983c07111201adbf75570b364` |
| `assets/blindbox/dakoa.glb` | 340184 | `89a3edc3a312dc1a8bca379816b8dd0a473c3a7de5a1e1c58fe97bfd131516cc` |
| `assets/blindbox/front.jpg` | 102131 | `a33e1cad3a4420479506b46efb269fa0498cfd86e1bdb38230d078519f49e2d7` |
| `assets/blindbox/office.glb` | 2355944 | `f8b3c21594ca03ad47623177c6640cb6bcf25f802da5adfa342b386c7b6d7b57` |
| `assets/blindbox/s02_angry_choco.glb` | 674216 | `2e55ab1f01e947ad50817514cdd9f5b266c1fa167d3da12b8b7f1180781f2b4f` |
| `assets/blindbox/s02_crab_first.glb` | 800260 | `f91d313c98176a1fd1ffb24603f91801ca3aba9f7cd7fee2f97f92194bf0b129` |
| `assets/blindbox/s02_gold_puff.glb` | 786240 | `cb065fdca2f4e32259e8b2af96b6c4e1050f91395b60293b085028457b2dd06d` |
| `assets/blindbox/s02_guaiguai_monster.glb` | 703420 | `99603af4dca8d958839e1eb8a7cc0ef5ce7247f1170311cb69ce711dc20f9a7a` |
| `assets/blindbox/s02_hard_study_noodle.glb` | 1530716 | `6a941c5e4d3ca6b25941d594f76a6d5dc4bdbd071ff7a458202df478fe272985` |
| `assets/blindbox/s02_lazy_wave.glb` | 1307196 | `37686345c97d7810e67d777f747c700a88f0d0c49e7c523132e915164ec57d18` |
| `assets/blindbox/s02_peacock_cookie.glb` | 1132924 | `28152a7da21b74bac78dc69175cd087a0b5556b253f79d8dc310a87f3ee2b821` |
| `assets/blindbox/s02_slow_star.glb` | 470308 | `58c1ffb9b1a1b389707e14dd277d48b4772db80367b724908a529a104934b5eb` |
| `assets/blindbox/s02_tired_peanut.glb` | 874384 | `d2324cc60f04d71d7cf7f2ddfe4e0fe8d54ce0a698e9d19c6e77a4f35ffc46e1` |
| `assets/blindbox/series02/back.png` | 120186 | `92772fa5351c345ae7e72ef376eb2acea3255afb4ace7a358ca213635108ec58` |
| `assets/blindbox/series02/front.png` | 93726 | `a3497f764164a14e73c95cf30b38d7a9c68ae6c55cb4ceaae2fc840abae692e9` |
| `assets/blindbox/series02/manifest.json` | 6000 | `7b27484cbd1acb649869cd7f6573b421ac096556ca4c41551df341ffc33dd0c7` |
| `assets/blindbox/series02/side.png` | 67513 | `8baf9d76ea15e6315826e4aaf3b8ff4ecd6b6b62269c69372d258ab7a75035d0` |
| `assets/blindbox/series02/top.png` | 42775 | `6d052c1fc6d672cbc340f2c0ea97c6c9d2fe8a8563e06edc0003eb8b3beed580` |
| `assets/blindbox/shelf/acheng.glb` | 164092 | `2e5da17a0e788dd60999483378157ec1477d46b26c36ad2e4c11449af65bcd1d` |
| `assets/blindbox/shelf/ada.glb` | 202776 | `00193e0f508b0904419f4b65b3bd100a3ffaa2df64816540f2fd8f55c138c55d` |
| `assets/blindbox/shelf/ahan.glb` | 171416 | `7592754cde24e661696b7eac769f907eb46ab517d2c465bf09ae0373fd84c115` |
| `assets/blindbox/shelf/ahuang.glb` | 162964 | `bbd6362d9830b9eec0ea6a6156c7e4e1562114035831a778b4c241844c060fd0` |
| `assets/blindbox/shelf/alin.glb` | 204060 | `2144d1fee7d87681c74f66304917c3e2967b5bf812b5699fda6aa5f8daa23bca` |
| `assets/blindbox/shelf/atu.glb` | 183128 | `144c1fb101d5e12c38cf58f24cd45a3cf5c8953eaa82e4e208040e8ec4dafb90` |
| `assets/blindbox/shelf/ayou.glb` | 185472 | `91fe7f4ea599fa4993776141c31eb7d10b9bf42a58200134a12cc1ccd9faf93b` |
| `assets/blindbox/shelf/dakoa.glb` | 182332 | `16471bb7384fbf1062447dd4f90d0ae7a8c6a7c9aabeafe59599787e62d369d0` |
| `assets/blindbox/shelf/s02_angry_choco.glb` | 314992 | `604e6aa45dfb6a51dcb9bf410eb8b863b46f02a63103f72f1d978848082b0210` |
| `assets/blindbox/shelf/s02_crab_first.glb` | 252096 | `8f7cc9be44579090be587e0c7248c894eeb821ce09781ee5209ac71b238f245a` |
| `assets/blindbox/shelf/s02_gold_puff.glb` | 257188 | `276edf32ea2aed0a0f04bd886ccbb95ecb85e00830fda21980a802076c899f5e` |
| `assets/blindbox/shelf/s02_guaiguai_monster.glb` | 232824 | `85c6e3c8e749798d92ffd0faee3ac9b62ce02d13196e680bae787894588a2a9c` |
| `assets/blindbox/shelf/s02_hard_study_noodle.glb` | 435740 | `2c02d098a8523eed76726c9c05a97d2e5231cd1e919a79e46e3af1a3cdf1c0d2` |
| `assets/blindbox/shelf/s02_lazy_wave.glb` | 372076 | `526db9e1a9c4f59fe5ebfa976911937548dc378775f211143f118ffa8c0ce064` |
| `assets/blindbox/shelf/s02_peacock_cookie.glb` | 342360 | `9e5232dd2afee7e0e5dfb9333710f8c7cb01fd259d41e5eb17dd6401d55f733c` |
| `assets/blindbox/shelf/s02_slow_star.glb` | 186356 | `88cca5f63bdfd1971aefb159e274e8fdc84c2c9cfaffd47cbae14b487e1c90c7` |
| `assets/blindbox/shelf/s02_tired_peanut.glb` | 282852 | `ade16db3b04144886bc925373111339f54295caa9282917470fcd1897916e942` |
| `assets/blindbox/shelf/snorlax.glb` | 128920 | `166aba76d51eb478df72e5389741f3da47dbcf5963c5b286d23131264f43e715` |
| `assets/blindbox/side.jpg` | 78283 | `d4797966ef215b97e21804f2a3513f7db6095b18d1f760f5853322dd8fe42f56` |
| `assets/blindbox/snorlax.glb` | 240660 | `29c4ffdd8d9739bd8a814e9023f94432aff97aa2a187d4733979e9f33df4e25e` |
| `assets/blindbox/thumbs/acheng.webp` | 3950 | `d77e6628abd4a95ad7a54096ec4f468f444ac136f117a07bf1d367c9f5dec481` |
| `assets/blindbox/thumbs/ada.webp` | 4074 | `d48b1dfb54842f7e7ebed3e9d983041570f3634c5f3986eb538aac18bae549c9` |
| `assets/blindbox/thumbs/ahan.webp` | 4310 | `d5132453a2894d8a32c4affc4bcbccd76a3a512a02fa63aa170ce87f13170272` |
| `assets/blindbox/thumbs/ahuang.webp` | 3560 | `279e9dbd8d5a5bdfca1566175e141c26242b09b5ad80710063a42c06f55f0dba` |
| `assets/blindbox/thumbs/alin.webp` | 4238 | `d779146948b0596998648727773c9c4e54f6c022a6e947c5247b9d455193535d` |
| `assets/blindbox/thumbs/atu.webp` | 3586 | `8dfa3e45a6373b312bf8be095fa0ba6ade5f22eb70d191eb569e4550aa2a66be` |
| `assets/blindbox/thumbs/ayou.webp` | 4242 | `05fb910c5ecf703e7f5f1e784a3a62a67ba95d6e0906a1876407e3c42ece2b5e` |
| `assets/blindbox/thumbs/dakoa.webp` | 3950 | `80a29fc9c4db85e78187ac7f94b1f81357adcbe0bdc9af5ed7d63a385a7567ab` |
| `assets/blindbox/thumbs/s02_angry_choco.webp` | 3266 | `50cbc9ae304dc0cbc8772742b023b4b648397555722b49d6af3c251192284ab8` |
| `assets/blindbox/thumbs/s02_crab_first.webp` | 2988 | `9d83be9fc8982cd8b21be4324e07cd1dd84c93c9b63aa471108eee66895e41b6` |
| `assets/blindbox/thumbs/s02_gold_puff.webp` | 4074 | `f5d02fa04648e50f3427bbb410908f355ce1738cd5a816fa9cc4c572bbfcb3e6` |
| `assets/blindbox/thumbs/s02_guaiguai_monster.webp` | 4252 | `0d1302dc4fc531b564406f42428df40af0ee337962a9b366476e4a2bf89a42e8` |
| `assets/blindbox/thumbs/s02_hard_study_noodle.webp` | 4640 | `110f931407ecc3406743224759a8e901ccb30f31875d0250079781cfdc75e80d` |
| `assets/blindbox/thumbs/s02_lazy_wave.webp` | 4734 | `6b4589298ef2b989654ce352d8689e8c48155764d062d15cd4682e8255cf8f3a` |
| `assets/blindbox/thumbs/s02_peacock_cookie.webp` | 4652 | `16a3212a3766fa1085f7594ab0d8a7a64a1a6dff9f6e2e172d66c9d33aa34ec6` |
| `assets/blindbox/thumbs/s02_slow_star.webp` | 4244 | `7d9afa69dc238b5fc6285118c1a114da474b9778afd87dda503de334a2da129a` |
| `assets/blindbox/thumbs/s02_tired_peanut.webp` | 3842 | `837ac4026aa34cb103b4524672e246a475d0c0726257c21074d8137430b0ea93` |
| `assets/blindbox/thumbs/snorlax.webp` | 3638 | `ee242224ea9a9c568d4c81f38f15b77a02f566a8036e5897ba6c35fae12aff93` |
| `assets/blindbox/top.jpg` | 58481 | `d22de21e27f0da431ca4acc986bc6469e158612b09a2461b077d77bf761e46a1` |
| `assets/shift-theme-original.mp3` | 2937454 | `c9a983bfc323338a33977324be59863c890e1731062bc83721413728c77e5fab` |
| `assets/shift-theme.mp3` | 2442493 | `d1337f8c394bf2f6f872eb84126b61c09e2f47216a13a332f3d859e1efb447e2` |
| `assets/update-v075.webp` | 153556 | `78b8535c5198fc068bdd530e16a009c1577fa7c44b31ef1550be2c3b7f50dfa6` |
| `css/blindbox.css` | 11545 | `87e738d530e5210d1cb476c82ebade90a076fc3c7639c1f2ed5139af075327a0` |
| `css/incident-chain.css` | 800 | `e3ae8db3803d064a43b6cc5edac05a8ec2572aba9e00bc8d822291ae65d84b31` |
| `css/style.css` | 88908 | `e0c9c774656ac24f9e126b3bcf78a7a385792ca5aff611100f4a62b218764d96` |
| `index.html` | 42394 | `026be15032986b2147b84d9219f7d454649b1fa4b2f3817cad27ec911b697452` |
| `js/accessory-gacha.js` | 925 | `924005d3300e04c1c4471f8351ae86d59842556c95fec5cbb6ca94889333104c` |
| `js/air.js` | 5504 | `9a8673a09133bbcd87af7a550da8693540c9d4cbefabfc10d48f69f183b5149a` |
| `js/audio.js` | 19840 | `a8af50abd01ca87ccb37a304a60135aeab3c1a0dfbc65e96f935b745118c6bb9` |
| `js/bay.js` | 4237 | `191b136a3af1890bb31ac8375162484addba742cf1fc51e9c9bfdb292c3d4c2f` |
| `js/blindbox-actors.js` | 7653 | `735bac8a10b47972418833e9d37925abc51854f792d5d670809924c41182f6fe` |
| `js/blindbox-backdrop.js` | 5702 | `f44f6cb1022127ac16ee2d04b8dd2709bbb70ba84393b3ef1eec6115ca324b61` |
| `js/blindbox-state.js` | 4004 | `2fa7d454263c3293b42ad007356c384d97e8e1167f25c02f7f17facc3bb88daa` |
| `js/blindbox.js` | 35386 | `132f3748ce1cbcf8e7e8512b3b922c3fbbf3faad6fcf2ab99443ffd768df8333` |
| `js/booth.js` | 9186 | `5e2b9799ab8c66a132f6a4ad28a00cdc9dce651dbe09fea000404766b47c9035` |
| `js/chaos-events.js` | 4594 | `aad2771a7f63750ae2cd587bd8c6a32dcf555b787c2b6bbbb81b872a27ef0b6c` |
| `js/chars.js` | 28053 | `8120b507624caecc2589e4de4664db52654eaf963d00ea1f35e3b1fad6de79e9` |
| `js/config.js` | 41010 | `655a2ad5394c36232f000136fa3225c26e8a82da6cb14018e24de11d882f792b` |
| `js/crew-perks.js` | 1037 | `ff8a6de6e141cf238a3e6d018fd2333ab97ff488c9d0f736ea17fb0047b09b2a` |
| `js/daily-shop.js` | 8159 | `d65e7fe1d14d99dc0c69b640bbed5d21aff41bee5ef6fc7692cf1bf8669abf5f` |
| `js/dream.js` | 18958 | `1073804849b848216507bda4160af959e21970b557640f1feebe2257d3a5fda5` |
| `js/gear.js` | 10163 | `e79b0a53cc9f427ea31e9def957751645d8d8fcf017488806d381280646b6bca` |
| `js/i18n-dict.js` | 59620 | `cac0652e255cdc5942bbdb7250af0e475d9498f37eb2e822fd59e653388b25a2` |
| `js/i18n.js` | 3498 | `18dbe2b5206d431e654fdb923422d14553aaa159866873c45f670f3a770fbf05` |
| `js/incident-chain.js` | 4508 | `6181225de4a24c80cf9a6671b4019faa655278e56c2d5b1704ffaa0ce32576a0` |
| `js/intro.js` | 2186 | `67bddf42be47004f0b99a054044cc8c3bef5db61f56934dc9a30dd9e98b79a57` |
| `js/main.js` | 109794 | `9dfeef35c2b47426fa01b0cf95b24ff3e0098486290057347ffc61a141c7f340` |
| `js/minigames.js` | 54397 | `3cec9d154dcd5cbd0a548cb8c5eaf12687a9bf56ede5bbdcda4eaaa84fb356da` |
| `js/new-character-heads.js` | 1896847 | `30ec586e21b7f36f4480fe34dea35c53e0af527e058a2e698ec6c05595c90534` |
| `js/newyear-gear-data.js` | 943473 | `81f57b68a01129093a31a01522d82f96fc7d081533eabdebbf596adcd7f5d51f` |
| `js/night.js` | 9614 | `e6a50a448b2be36d7df99a651202c61f1504277bca9c97f343936d8f4655f333` |
| `js/normal-gear-data.js` | 164586 | `4ea3b210814e78382787e42b586420d09e65657fda6fff9dd222114349a385f0` |
| `js/office-explore.js` | 13470 | `effc633f6a4ba5a555612c177ea237a4a7b4167647d9ffa44d8639fea76877fd` |
| `js/performance-settings.js` | 749 | `998ad7c67c8e77bb94a2e0913d3eb50e45efd4523c3d142db9d4e15ae8f90f45` |
| `js/save-codec.js` | 3637 | `094d46c17228d9fb0a2593daf4fd295d9ba4e93fcd323a21ceeac15f43739a9a` |
| `js/save-pack.js` | 5914 | `e64cc70bf09b4c12a17b3157a4426d516b3cdcdd305fbd337e6f1f8a30e8ae6f` |
| `js/scene.js` | 56478 | `b490fb75e4d3ef6f78ab3f26a67337acc623967d70640b17a7f3a325d80d3634` |
| `js/scratch-card.js` | 2516 | `0dd2a4c49768f14604e2e1c97d2de34911f7c7fea09468793ee08776d7672ed2` |
| `js/shift-events.js` | 7219 | `359bb0aed49f8105e2314150519460887600bd46a45de8a5d681e835c13680d0` |
| `js/shift-fate.js` | 1547 | `2c99382a899e31e2ce0dc538aefd096e1d0c7c24b9d9b437fa42f75862456219` |
| `js/skills.js` | 19129 | `6e4a3eec301edd41d255ad3a17a5435ad5213f9155af29d01d177732a48e2745` |
| `js/snack-figures.js` | 1738 | `c531640a7d761f637c794abe6c5513d65b354c6e426b9ba97ef80e954d57fdb8` |
| `js/storage.js` | 12798 | `ef74a12f29aaf3370fcbaea5c84f1dae16d301c8008c06ad8c765748497f2ccd` |
| `js/studio.js` | 44129 | `e441ef464f398063c32f74e6dac8f9ccd85af3ad6c5ef6778cff3cfb20b14a19` |
| `vendor/GLTFLoader.js` | 96550 | `5c15967ba830918a9caea6338712c994c354bccd4edc4569bde411c3ec06a3e6` |
| `vendor/LICENSE` | 1081 | `7dddf7c5b8fd10ee654db8857d75d104b5557889aa5a91fc4ca545ea7c07062f` |
| `vendor/Lucide-LICENSE` | 880 | `1e7290b35280a048667bbf0ebabac1c7fd52a75300e8b2946ac165715997f2bc` |
| `vendor/three.min.js` | 603445 | `9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2` |
