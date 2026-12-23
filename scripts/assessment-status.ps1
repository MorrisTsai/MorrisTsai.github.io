param([Parameter(Mandatory)][string]$Directory)
$ErrorActionPreference='Stop'
$rows=Import-Csv (Join-Path $Directory 'RewardSchool-714.csv')
$fields=Import-Csv (Join-Path $Directory 'RewardSchool-field-summary.csv')
$study=Import-Csv (Join-Path $Directory 'RewardSchool-vet-study.csv') | Group-Object 清冊序號 -AsHashTable -AsString
if($rows.Count -ne 714 -or $fields.Count -ne $rows.Count -or $study.Count -ne 362){throw 'Incomplete inventory'}
$controls=@{}
$materials=@{}
foreach($pair in @(@('fields',$controls),@('materials',$materials))){
 $index=$pair[1]
 foreach($entry in (Import-Csv (Join-Path $Directory ('RewardSchool-'+$pair[0]+'.csv')))){
  $key=$entry.清冊序號
  if([int]$key -lt 1 -or [int]$key -gt $rows.Count){throw "Unknown row $key"}
  $ref=$rows[[int]$key-1]
  if($entry.版本 -ne $ref.規則版本 -or $entry.英文名稱 -ne $ref.英文名稱 -or $entry.'2013' -ne $ref.'2013' -or $entry.'2022' -ne $ref.'2022'){throw "Mismatched field at $key"}
  if(!$index.ContainsKey($key)){$index[$key]=[System.Collections.Generic.List[object]]::new()}
  $index[$key].Add($entry)
 }
}
$split=Import-Csv (Join-Path $Directory 'RewardSchool-TRA-split-228.csv')
if($split.Count -ne 228 -or ($split|Where-Object {$_.版本 -ne $rows[0].規則版本 -or $_.職業 -notin $rows.英文名稱 -or $_.比例折算 -ne $_.門檻 -or [int]$_.少一天 -ne ([int]$_.門檻-1)})){throw 'Missing or stale TRA interruption checks'}
$trades=$split|Group-Object 職業 -AsHashTable -AsString
$out=for($i=0;$i -lt $rows.Count;$i++){
 $r=$rows[$i]
 $f=$fields[$i]
 $id=[string]($i+1)
 $v=$study[$id]
 foreach($item in (@($f)+@($v) | Where-Object {$_})){
  if($item.清冊序號 -ne $id -or $item.版本 -ne $rows[0].規則版本 -or $item.版本 -ne $r.規則版本 -or $item.英文名稱 -ne $r.英文名稱 -or $item.'2013' -ne $r.'2013' -or $item.'2022' -ne $r.'2022'){throw "Mixed versions or codes at $id"}
 }
 $items=$controls[$id]
 $proof=$materials[$id]
 $expected=[int]$f.證據核對+[int]$f.其他是非+[int]$f.日期+[int]$f.數值+[int]$f.選單+[int]$f.文字
 if([int]$items.Count -ne $expected){throw "Incomplete fields at $id"}
 $quant=@($items|Where-Object {$_.類型 -in '日期','數值'}|ForEach-Object {$_.機構+' · '+$_.核對內容})
 $checks=@($items|Where-Object 類型 -eq '證據核對'|ForEach-Object {$_.機構+' · '+$_.核對內容})
 $cases=@($trades[$r.英文名稱]|Where-Object {$_}|ForEach-Object {@{msa='MSA';os1='OSAP 1';os2='OSAP 2'}[$_.路徑]+@{lf=' 持牌有培訓';ln=' 持牌無培訓';nf=' 非持牌有培訓';nn=' 非持牌無培訓'}[$_.培訓]+' '+$_.門檻+' 個月'})
 $focus=switch($r.對照方式){
 'VETASSESS 分支初篩' {if(!$v){throw "Missing study page $id"}; '核對主修、工作職責及適用分支'}
 '部分量化初篩' {
  if($cases.Count){'先核對適用途徑、護照與培訓，再分開核算累計和近期年資。跨過門檻若依賴不足整月的折算，須另核'}
  elseif($checks.Count){$checks -join ' ｜ '}
  else{'依途徑核對資格及證據'}
 }
 '資格及證據核對' {
  switch($r.英文名稱){
   'Acupuncturist' {'核對針灸分區、一般註冊證明、效期與邀請日'}
   'Traditional Chinese Medicine Practitioner' {'核對中藥執業或調劑分區與提名範圍、一般註冊及效期'}
   'Podiatrist' {'核對足病一般註冊、證書有效期、邀請與續證紀錄'}
   'Osteopath' {'區分 Form 1A 移民結果與註冊考試進度，核對結果函及邀請日期'}
   {$_ -in 'Barrister','Solicitor'} {'核對澳洲准入與執業證書、邀請日及效期。另提供 NSW 逐日年資、境外督導及 PLT 預審'}
   default {throw "Missing credential scope at $id"}
  }
 }
 '历史清单 · 187 直接申请已关闭' {'歷史紀錄，排除一般推薦'}
 '仅限 DAMA 专项评估' {'專項評估，排除一般推薦'}
 '407 培训与宗教行业协议' {'專項途徑，排除一般推薦'}
 default {throw "Unclassified at $id"}
 }
 if($r.'2022' -eq '394112'){$focus+='。TRA 清單代碼差異，勿直接套用 394111'}
 [pscustomobject]@{
 清冊序號=$id;職業=$r.職業;英文名稱=$r.英文名稱;'2013'=$r.'2013';'2022'=$r.'2022';機構=$r.機構;對照方式=$r.對照方式
 核對重點=$focus
 '各途徑日期與數值欄位（含條件顯示）'=$quant -join ' ｜ '
 '本人核實材料欄位數（含不同途徑）'=[int]$proof.Count
 '本人核實材料項目'=($proof|Where-Object {$_}|ForEach-Object {$_.機構+' · '+$_.材料核對項目}) -join ' ｜ '
 'TRA 中斷年資測試門檻（另核途徑適用性）'=$cases -join ' ｜ '
 獨立註冊及准入試算=$r.獨立註冊及准入試算;專業對照方式=($v.專業名稱來源 -join ' ｜ ');核簽統計=$r.核簽統計;邀請輪數=$r.邀請輪數
 '核對項目摘錄（完整內容見714清冊）'=(($r.'需確認的證據與選項' -split '\r?\n'|Select-Object -First 3) -join ' ｜ ')
 完整證據與選項=$r.需確認的證據與選項;來源=$r.來源;規則版本=$r.規則版本
 }
}
$out|Export-Csv (Join-Path $Directory 'RewardSchool-714-status.csv') -Encoding utf8BOM
$out|Group-Object 規則版本,對照方式|Select-Object Count,Name

