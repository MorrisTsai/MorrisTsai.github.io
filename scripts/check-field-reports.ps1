param([Parameter(Mandatory)][string]$Directory)
$ErrorActionPreference='Stop'
function Read-ReportRows($Name) {
  Import-Csv -Encoding UTF8 (Join-Path $Directory "RewardSchool-$Name.csv")
}
function Get-ReportKeys($Rows) {
  $keys=[Collections.Generic.HashSet[string]]::new()
  foreach($r in $Rows){
    $key=if($r.職業序號){"$($r.版本)|$($r.職業序號)|$($r.評估機構)|$($r.欄位)"}else{"$($r.版本)|$($r.清冊序號)|$($r.機構)|$($r.欄位)"}
    if(!$keys.Add($key)){throw "Duplicate $key"}
  }
  return ,$keys
}
$fields=Read-ReportRows fields
$branch=@($fields | Where-Object { $_.適用性標記 -eq '分支' -and $_.欄位 -notin 'preOrder','specialAward' })
$all=Get-ReportKeys $fields
$texts=Get-ReportKeys @($fields | Where-Object 類型 -eq '文字')
$testedTexts=Read-ReportRows multiline
if(!$texts.SetEquals((Get-ReportKeys $testedTexts))){throw 'Text coverage mismatch'}
foreach($t in $testedTexts){
 if($t.有效格式 -ne '4' -or $t.錯值數 -ne '6' -or $t.與留白逐項比對 -ne '通過'){throw "Incomplete text check $($t.欄位)"}
}
Write-Output "$($texts.Count) text controls checked against the field inventory"
$choices=Get-ReportKeys @($fields | Where-Object { $_.類型 -in '選單','證據核對','其他是非' })
$testedChoices=Read-ReportRows choices
if(!$choices.SetEquals((Get-ReportKeys $testedChoices))){throw 'Selection coverage mismatch'}
foreach($c in $testedChoices){
 if([int]$c.選項數 -lt 1 -or $c.錯值數 -ne '9' -or $c.與留白逐項比對 -ne '通過'){throw "Incomplete choice check $($c.欄位)"}
}
Write-Output "$($choices.Count) choice controls checked against the field inventory"
$calendar=Get-ReportKeys @($fields | Where-Object 類型 -eq '日期')
$dates=Read-ReportRows calendar
if(!$calendar.SetEquals((Get-ReportKeys $dates))){throw 'Calendar coverage mismatch'}
foreach($d in $dates){
 if($d.有效日期 -ne '4' -or $d.無效日期 -ne '13' -or $d.重跑一致 -ne '通過'){throw "Incomplete calendar check $($d.欄位)"}
}
Write-Output "$($calendar.Count) calendar controls checked against the field inventory"
$numeric=Get-ReportKeys @($fields | Where-Object 類型 -eq '數值')
$testedNumbers=Read-ReportRows numeric-scan
if(!$numeric.SetEquals((Get-ReportKeys $testedNumbers))){throw 'Numeric validation coverage mismatch'}
foreach($n in $testedNumbers){
    if(!$n.表單上限 -or !$n.輸入間隔 -or !$n.錯誤間隔 -or !$n.超出上限 -or !$n.負數 -or !$n.合法刻度){
        throw "Incomplete numeric check $($n.欄位)"
    }
}
Write-Output "$($numeric.Count) numeric controls checked against the field inventory"
$timing=Read-ReportRows invitation-timing
$timed=Get-ReportKeys @($fields | Where-Object { $_.欄位 -match '^gate_.+_timing$' })
foreach($r in $timing){
  $authority=($r.機構 -split ' ')[0]
  $key="$($r.版本)|$($r.清冊序號)|$($r.機構)|gate_$($authority)_timing"
  if(!$timed.Remove($key) -or !$r.期限核對依據 -or !$r.官方來源.Contains('/visa-listing/')){throw "Invitation mismatch $key"}
}
if($timed.Count){throw "Missing invitation checks $($timed.Count)"}
$scenarios=Get-ReportKeys (Read-ReportRows field-scenarios)
$tested=Get-ReportKeys (Read-ReportRows field-outcomes)
$materials=Get-ReportKeys (Read-ReportRows materials)
$answers=Read-ReportRows material-branches
if(!$all.SetEquals($scenarios)){throw 'Scenario coverage mismatch'}
if(!$materials.SetEquals((Get-ReportKeys $answers)) -or !$materials.IsSubsetOf($all)){throw 'Materials mismatch'}
foreach($r in $answers){if($r.確認 -ne '符合（本人已核實）'){throw $r.材料項目}}
$special=Get-ReportKeys $branch
$effects=Read-ReportRows branch-effects
if(!$special.SetEquals((Get-ReportKeys $effects))){throw 'Branch coverage mismatch'}
foreach($r in $effects){
  if(!$r.結果位置 -or !$r.改值 -or $r.原結果 -ceq $r.新結果){throw "No branch effect for $($r.欄位)"}
}
if($tested.Overlaps($special)){throw 'Overlapping results'}
Write-Output "$($all.Count) fields, $($tested.Count) outcomes, $($special.Count) branch fields, $($materials.Count) confirmations"
$tested.UnionWith($special)
if(!$all.SetEquals($tested)){throw 'Outcome coverage mismatch'}
$branch | Export-Csv (Join-Path $Directory 'RewardSchool-branch-fields.csv') -Encoding utf8BOM
