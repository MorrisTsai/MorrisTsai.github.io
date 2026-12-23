# 職業評估資料維護

使用 Node 24，在網站專案根目錄執行。原始資料、候選檔及個案文件留在公開網站目錄外。評估規則只處理自報欄位，文件讀取及職業搜尋不會替使用者確認資格。

## 材料確認及分支切換

只有使用者逐項勾選才能顯示「符合（本人已核實）」。帶入空白條件可填寫份數、日期與月數，必須跳過所有材料確認。分支變更使材料不再適用時，清除該項肯定回答，保留缺件標記。改選其他機構只暫停原機構的表單，不刪除原機構的回答。

在網站根目錄以 PowerShell 7 執行以下檢查，報表目錄須已存在。新增欄位後，請核對清冊差異、測試案例和預期的欄位數。分支測試以模擬資料驗證結果差異及重複一致性。專科示例和程序提示不代表職業評估通過。

```powershell
$dir = '../Migration/validation'
node scripts/test-review-visibility.mjs
node scripts/test-submitted-evidence.mjs $dir
node scripts/test-invitation-timing.mjs $dir
node scripts/audit-assessment-fields.mjs $dir
node scripts/audit-numeric-constraints.mjs $dir
node scripts/test-material-actions.mjs "$dir/RewardSchool-material-actions.csv"
./scripts/check-material-actions.ps1 -Directory $dir
node scripts/test-field-scenarios.mjs $dir
node scripts/test-field-outcomes.mjs $dir
node scripts/test-material-branches.mjs $dir
node scripts/test-branch-effects.mjs $dir
./scripts/check-field-reports.ps1 -Directory $dir
```

## 每週檢查

提交至預設分支且啟用 GitHub Actions 後，check-pr-policy.yml 每週日 UTC 19 時 17 分執行測試及唯讀比對。可用以下命令在本機重現。

```sh
node scripts/check-policy.mjs --live
node scripts/check-policy.mjs ../Migration/validation
```

第一行連線檢查內政部職業清單及目前收錄的 VETASSESS 專頁。第二行只比對已保存的 sol.html 和 vetc 目錄。差異可能是版面變動。若下載失敗或比對異常，保留現有版本並核對原文。其他機構、州提名、邀請和核簽資料需要另行人工追蹤。

## 更新職業及分支

- 執行 `node scripts/refresh-pr.mjs` 下載新快照並在臨時目錄產生 catalog-review.json。已有快照可用 `node scripts/build-pr-candidate.mjs ../Migration/validation`。
- 逐項比對職業名稱、年份、代碼、簽證、機構及分支。Quality Assurance Manager 的年份衝突以 VETASSESS 專頁註記保留。缺機構時保持待核，不得推斷豁免。
- 核對 pr/rules.js 的分支、pr/sources.js 的原文、各職業表格欄位及證據摘錄。更新職業順序時同步核對 labels.json 與 search-index.json。build-evidence.py 及 verify-states.py 會寫入本機檔案，執行後檢查差異。
- 審核後同步更新版本、JSON 內容雜湊及測試基準。檢查前端對空值、臨界值、資格替代、兼職折算、重疊經驗及職業切換的處理。模型測試通過無法證明規則已完整涵蓋所有申請情形。

## 邀請與核簽

- [SkillSelect](https://immi.homeaffairs.gov.au/visas/working-in-australia/skillselect/rounds/invitation-rounds) 的分數按輪次日期、英文職業名和 189 或 491F 分開保存。保留舊輪次。2025 年 8 月 21 日 Registered Nurses nec 的 491F 異常值 5 未採用。
- [核簽來源](https://www.homeaffairs.gov.au/foi/files/data-request-2025/da-251000483-document-released.PDF) 依相同簽證、財年、主申請人和職業代碼口徑更新。缺值不可當作零。
- 先執行以下檢查。核對變更後才加上 `--apply`。同步更新介面上的日期、輪次及異常註記。

```sh
node scripts/review-rounds.mjs ../Migration/validation/rounds-candidate.json
node scripts/review-grants.mjs ../Migration/validation/grants-candidate.json
```

## 驗收和匯出

```sh
node scripts/test-assessment.mjs ../Migration/validation/RewardSchool-714.csv
node scripts/test-pr.mjs
node scripts/test-discovery.mjs
node scripts/test-search.mjs
```

## 培訓與協議分流及技工資格

- `node scripts/check-training.mjs ../Migration/validation` 讀取 sol.html 核對 407 與原始未列機構資料。更新時先確認差異，按職業名稱對照，避免不同年份重用同一代碼。407 僅用於職業技能提升培訓，不計入 PR。
- 把 TRA 官網 Australian Qualifications by Occupation 存成驗證目錄的 tra-qualifications.pdf。執行 `python scripts/tra-reference.py ../Migration/validation/tra-qualifications.pdf`（PyMuPDF）。新版 PDF 須逐頁核對表格、合併列、跨頁、資格代碼與專業分流後才可更新指紋與筆數。保留 TRA 目錄原始資料，依 training.gov.au 另註新舊代碼衝突。兩個匯入工具僅附加 --record 時改寫資料。
- 週檢會比對 TRA PDF 指紋、407 清單及原有職業資料。協議、證照及個別項目的內容仍須查閱各機構原文。執行 `node scripts/test-special.mjs`、`node scripts/test-ledger.mjs` 檢查門檻及跨職業核算。


## 邀請效期來源

使用 Node 24 和 PowerShell 7 執行 `node scripts/check-invitation-sources.mjs --live`，或以 `node scripts/check-invitation-sources.mjs ../Migration/validation/validity-85` 讀取本機快照。獨立的 validity 工作會在每週排程及手動觸發時執行。測試針對 12 個機構的 14 處公開文字，不能偵測全文中其他位置新增的例外。網站無回應、拒絕連線與條文改寫都應先人工查看，請勿直接覆寫規則。

在 RewardSchool-invitation-timing.csv 依「效期來源範圍」篩選。AOAC 的 CAP／SPA 結果函和 ASMIRT 紐西蘭預認可學歷只適用於指定途徑。針對尚未取得統一效期規定的途徑，實際截止日優先，未填日期時可由使用者核實是否另有更短期限。APC 技能評估證書不設到期日，仍核對簽證時限。TRA 只核對最終結果函，排除 PSA。

## JRP 薪期與本人核實

- 工作資料中，在完整職位日期列下方逐行填寫 `Pay period: 2024-12-11 - 2024-12-24` 和 `薪期：2024-12-25 至 2024-12-31`。只輸入薪期，不填金額、銀行資料或雇主姓名。未能歸屬唯一工作段的薪期不會自動套用。另可直接在每一段 JRP 工作中填寫。沒有薪期時仍可自行核對週數。
- 依 [TRA JRP 指引第 10 至 12 頁](https://www.tradesrecognitionaustralia.gov.au/download/347/job-ready-program-guidelines/729/job-ready-program-applicant-guidelines/pdf) 核對至少三週。系統以最近連續薪期涵蓋的日曆日試算，含首尾日，每七日折算一週。只併同一登記單位。薪期覆蓋不證明實際出勤或文件真偽。登記日後才結束的薪期須另核。憑證須盡量接近申請日期，系統列出相隔天數，未自訂最長間隔。提前起算則核對起點、中間及最近的三份樣本，連續週數需本人確認。
- `node scripts/test-job-pay.mjs ../Migration/validation/RewardSchool-JRP-pay.csv` 核對全部 TRA 職業及 1,350 組日期。另跑 `node scripts/test-pay-isolation.mjs ../Migration/validation` 排除薪期錯計工作段。
- `node scripts/test-material-actions.mjs ../Migration/validation/RewardSchool-material-actions.csv` 以事件模擬檢查每一列核實欄位與實際報告函式，涵蓋初始、勾選、取消、缺件與取消缺件。獨立於瀏覽器測試。更動欄位時須同步核對清冊、條件分支和逐項報告。


## JRFA 滿十二個月薪資證明

- [TRA JRP 指引第 18 頁](https://www.tradesrecognitionaustralia.gov.au/download/347/job-ready-program-guidelines/729/job-ready-program-applicant-guidelines/pdf) 將最終薪資證明與登記薪期分開。工作經歷範例為 `2025-01-01 - 2025-12-31 Chef paid 38 hours per week in Australia`，緊接著兩行填寫 `Pay period: 2024-12-11 - 2024-12-31` 和 `JRFA pay period: 2025-12-29 - 2026-01-04`。也可直接在工作段填寫日期。每個薪期只需起訖日。
- 在 JRP 最終評估階段，有明確通知日期可填寫或從 `JRFA 12-month Milestone Date: 2025-12-31` 這種已標記的日期帶入。請核實日期並留意發信日與實際節點的差異。未提供通知日期則顯示本地全職等值試算日。填寫最後完整月須涵蓋薪期結束日。跨月薪期可涵蓋工作完成日。遇到日期衝突、月級工作日期、休假或不明雇主，保留本人核對。文件可省略，薪期比對不能自動核實文件。日期比對結果不改寫已核算的工作年資。
- `node scripts/test-job-final.mjs ../Migration/validation/RewardSchool-JRFA-pay.csv` 檢查 138 筆與表單報告。`node scripts/test-final-pay-matrix.mjs ../Migration/validation/RewardSchool-JRFA-matrix.csv` 逐一核對 134 筆適用職業的 12 組變體。每組重跑 3 次。輸入欄位須同時測整段填入及鍵盤輸入，變更後舊的最終薪資證明勾選應失效。


## 醫師輪轉和全職比例

- 依 [Medical Board of Australia 的 AMC 持證人指引](https://www.medicalboard.gov.au/documents/default.aspx?chksum=m7Wy3lneNVV40o5RtYH%2Bzw%3D%3D&dbid=AP&record=WD18%2F24901#page=1)，標準醫院組合分開核對內科、外科和急診。只有選擇該組合時才顯示三項達標日期。[主管機關途徑](https://www.medicalboard.gov.au/Registration/International-Medical-Graduates/Competent-Authority-Pathway)另核 12 個月及最低 47 全職等值週。
- 例如 `2025-01-01 - 2025-03-11 Medical practitioner in Australia, Internal medicine rotation, 0.8 FTE` 可帶入內科和 80%。可用 `內科輪轉，全職比例：80%`。不按職業代碼或單一週工時推定輪轉科別及全職比例。保留手填欄位，變更所在段落後須重新核實。遇到重疊或未核實項目不帶入試算結果。
- 執行 `node scripts/test-med-rotation.mjs ../Migration/validation` 比對 34 個職業、4 種版式和兩條途徑。查看 RewardSchool-med-rotations.csv。另用 test-medical-service.mjs 核對日期、兼職、休假、重疊和年度邊界。

## 數值欄位的輸入規格與門檻

- 表單與規則共用 pr/number-limits.js。輸入上限用於檢查輸入範圍。各途徑所需的最低數值仍依個別評估規則判斷。遇到未列的數值間隔時，先補檢查函式與測試，避免直接套用四捨五入。
- RewardSchool-numeric-scan.csv 每行為一個職業、機構及數值欄位的測試輸入。錯誤間隔、負數及超過上限時，檢查報告提示並與空白情境比較，確保無效的數字不影響已核實的材料、判定明細或途徑。合法刻度只代表允許輸入。
- RewardSchool-numeric-minima.csv 覆蓋有明示正下限的一般數值欄位，另測 JRP 階段、IML 學歷、CWA 類別、工料測量途徑、WA 與 SID 培訓差異。正下限以剛好達標及低一個輸入間隔核對。這項檢查驗證程式執行與欄位設定一致。分支組合、法規來源、例外及主管機關個案認定仍須另外核實。


### 未滿財年的主申請人核簽

[內政部 DA 26/06/00293](https://www.homeaffairs.gov.au/foi/files/data-request-2026/da-260600293-document-released.PDF)（2025-07-01 至 2026-05-31，暫定）。下載原始 PDF 後，在專案目錄執行下列核對。

```
uv run --with pymupdf==2.2 --with pillow --with numpy scripts/import-interim.py report.pdf
node scripts/test-discovery.mjs ../Migration/validation
```

匯入器只接受已核實雜湊的原件。預設比對現有資料。加上 `--apply` 會重建 grants.json 的 interim 區塊。先確認 18–36、36–54 頁兩份表格的職業代碼、簽證與數量一致，排除未指定職業的合計。491 單列臨時簽證。186 提名核准不能填入簽證核簽數。新報表須另核期間、表頭、申請人範圍、職業版本及頁碼後更新匯入器和測試。更新資料後同步規則版本及校驗清單。


每週工作流程會執行 `node scripts/check-grant-sources.mjs --live`。它核對 2025 年起內政部資料公開清單中同時涉及職業、核簽及指定簽證的公告標題與連結。公告內容異動或清單無法取得時會提示檢查。另比對已收錄兩份 PDF 的完整檔案指紋。未涵蓋其他 PDF 同網址替換、標題無關鍵字或其他入口發布的資料。人工查閱變更後，才使用 `node scripts/check-grant-sources.mjs --record` 更新清單指紋。此動作不會改動網站數字。


### VETASSESS 工作資格期、技能認定日與計分期間

每週執行 `node scripts/check-vet-qualification.mjs --live`，檢查[官方通則與算例](https://www.vetassess.com.au/nominate-an-occupation)的 13 處依據。文字變更請核對通則及相關職業專頁。職業專頁的最近五年門檻、較早可用的資格工作期間和其後可供核對的任職期間分開測試。超過十年的連續任職早期部分留待個案確認。續評及重新評估請使用新遞件日期，復核或上訴改判時填原申請日期。

執行 `node scripts/test-vet-qualification.mjs ../Migration/validation` 對照 Marketing Specialist 公開案例與 1,182 條途徑。在積分建議時段試算中，僅納入單一崗位已符合每週工時門檻的資料。若只有月份，按完整曆月估算，不能當成實際認定日。未取得完整紀錄時，請核對機構結果信。

學歷測試涵蓋 1,182 條途徑。選取 Graduate Diploma 作為主要學歷卻申報本科時，檢查分支警示、停止回填年資及停止計分試算。複數學歷須選定一組，另核明確連結的完成證明。另測六條諮商與心理治療分支能獨立採用指定本科及補充文憑。境外等值、未識別的標題及未提供的材料仍需當事人核對。CSV 的「以研究生文憑申報本科」一欄是刻意製造表單與材料衝突的測試，不能推論每條分支都要求本科。


### 一般相關經驗和高度相關經驗

[通則](https://www.vetassess.com.au/nominate-an-occupation)對先前經驗和近期一年使用不同描述。[Marketing Specialist 第四條途徑](https://www.vetassess.com.au/check-my-occupation/professional-occupations/marketing-specialist)在六年要求之後又列出高度相關。核對 272 份含此類途徑的專頁時，check-vet-paths.mjs 會檢查完整措辭。若其中一份變更，須按該職業核對規則。

每段工作可選「一般相关」作為前段經驗的試算資料。125 條途徑先試算 60 個月，147 條先試算 36 個月。其後只從近五年的高度相關工作分配另一段 12 個月。試算不會回填一般相關月數、核准途徑或產生技能認定日。檢查 test-vet-qualification.mjs 產出的 CSV 最後一欄，以及報告中的分支逐月分配明細。

### 分支 2 額外學歷

主學歷用於工作起算。額外學歷須在遞交時具備，當事人選擇獨立的相關學歷組後才會建議帶入層級。未關聯其他組時按表單聲明核對。已關聯的資料若有時間或層級衝突，僅暫停該分支。注意切換主學歷時會重置補充組別，手填項仍須重新確認。

[Marketing Specialist 專頁](https://www.vetassess.com.au/check-my-occupation/professional-occupations/marketing-specialist)和 [Program or Project Administrator 專頁](https://www.vetassess.com.au/check-my-occupation/professional-occupations/program-or-project-administrator)分別提供較晚取得第二份學歷的工作起算範例。[Careers Counsellor](https://www.vetassess.com.au/check-my-occupation/professional-occupations/careers-counsellor) 須另核限定的 Graduate Diploma。Interior Designer 的範例與分支學歷層級不同，Photographer 缺少同類起算示例，已另列複核。

執行 node scripts/test-vet-qualification.mjs ../Migration/validation 產生 RewardSchool-VET-supplement.csv。222 條分支均以模擬學歷和經歷比對。測試中的專業相關性由模擬使用者確認，測試報表所示文憑名稱僅為格式樣本，不代表該職業認可該專業。

### 補充學歷的專業、課程與工作線索

執行 node scripts/test-vet-qualification.mjs ../Migration/validation，同時產生 RewardSchool-VET-extra-study.csv。此表按職業選取一個已登錄的專業範例或職業方向作為正例，測試選定組別、已通過課程、科目去重、否定詞、手動排除、成績衝突及採用和忽略大綱。測試本身不能證實職業專頁列舉的例子完整或真實成績單上所有科目均能辨識。

主學歷和額外學歷分開計算。專業名稱、科目、大綱及工作方向是可回查的初篩線索。學分加總僅限有明確及格成績與學分的課程，同一科目有兩個方向線索仍只計一次。沒有足夠證據時不設自動通過比例。參照 [VETASSESS 對主修深度和廣度的說明](https://www.vetassess.com.au/nominate-an-occupation)。

### 專業清單的來源核對

執行 `uv run scripts/build-evidence.py ../Migration/validation --audit-majors --check`。產生 RewardSchool-VET-source-labels.csv，保留 541 條原清單項目、處理方式、對應詞、網址和專頁雜湊。此表限直接出現於專業清單的條目。完整職業清冊另見 RewardSchool-vet-study.csv，包括職業專頁說明文字、另行核對的 PDF 與沒有固定主修範例的職業。

更新資料前須檢視清單中的換行、括號、嵌入的定義、教學或銷售職務條件。無法分類的條目會中止產生。專業詞為初篩線索，含義有限制時須保留限定詞或在職業條件中呈現。新詞不得讓課程直接改寫當事人申報的專業等值。以 `node scripts/test-vet.mjs` 核對 1,057 筆專業詞、18 個已修正的職業和 10 個需結合工作情境的方向。

### 主修名稱搜尋和提交推薦

執行 `node scripts/test-major-search.mjs ../Migration/validation`，輸出 RewardSchool-VET-major-search.csv。1,057 筆專業與職業對應來自 324 個職業，607 種原文寫法統一大小寫和標點後為 589 個查詢鍵。使用者可在「找職業」輸入「主修：Shipping and Logistics」作精確查詢，也可只輸入專業名稱保留一般搜尋。精確專業查詢只列已核對的 VETASSESS 範例。當查詢字串與職業名稱相同，普通搜尋保留職業名稱優先。

推薦只在提交時執行。對每個原文用三次相同提交逐項核對，並比對主修對應的完整職業序號集合、全部匹配按鈕及導向的查詢。原文學歷名稱不能推算職級、年資或通過率。另測否定、撤銷、輔修、分檔、過期來源、實際工作優先與 714 個中英文名稱及代碼。
