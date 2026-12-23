param([Parameter(Mandatory)][string]$Directory)
$ErrorActionPreference='Stop'
$catalog=Get-Content -Raw -Encoding utf8 (Join-Path $PSScriptRoot '../pr/catalog.json') | ConvertFrom-Json
$programs=Import-Csv -Encoding utf8 (Join-Path $Directory 'RewardSchool-program-selection.csv')
$version=$programs[0].版本
if(!(Get-Content -Raw -Encoding utf8 (Join-Path $PSScriptRoot '../pr/rules.js')).Contains("export const ruleVersion='$version'")){throw "Stale rule version $version"}
$credits=Import-Csv -Encoding utf8 (Join-Path $Directory "RewardSchool-credit-reconciliation-$($version.Split('-')[-1]).csv")
$awards=Import-Csv -Encoding utf8 (Join-Path $Directory 'RewardSchool-award-selection.csv')
$certificates=[Collections.Generic.HashSet[string]]::new()
$expected=[Collections.Generic.HashSet[string]]::new()
$choices=[Collections.Generic.HashSet[string]]::new()
$index=0
foreach($job in $catalog.occupations){
 $index++
 if($job.conflict){continue}
 foreach($authority in $job.authorities){
  $key="$version|$index|$($job.name)|$authority"
  if(!$expected.Add($key)){throw "Duplicate authority $key"}
  [void]$certificates.Add($key)
  foreach($group in 1,2){[void]$choices.Add("$key|$group")}
 }
}
foreach($r in $awards){
 $key="$($r.版本)|$($r.序號)|$($r.英文名稱)|$($r.機構)"
 if(!$certificates.Remove($key) -or $r.僅學位證書 -ne '無學分比率' -or $r.獨立成績單 -ne '未帶入證書日期' -or $r.本人確認配對 -ne '2021-07-01' -or $r.跨組隔離 -ne '一致'){throw "Award isolation failed $key"}
}
if($certificates.Count){throw "Missing $($certificates.Count) certificate checks"}
foreach($r in $credits){
 $key="$($r.版本)|$($r.序號)|$($r.英文名稱)|$($r.機構)"
 if(!$expected.Remove($key) -or $r.第一組學分差額 -ne '9' -or $r.第二組核對 -ne '相符' -or $r.三次逐項比對 -ne '一致'){throw "Credit check failed $key"}
}
foreach($r in $programs){
 $key="$($r.版本)|$($r.序號)|$($r.職業)|$($r.機構)|$($r.學歷組)"
 $last=[int]$r.學歷組*6
 if(!$choices.Remove($key) -or [int]$r.原文起行 -ne ($last-5) -or [int]$r.原文末行 -ne $last -or $r.逐項比對 -ne '一致' -or $r.替換未選學歷後核算結果 -ne '一致'){throw "Program binding failed $key"}
}
if($choices.Count -or $expected.Count){throw "Missing checks for $($expected.Count) branches and $($choices.Count) program selections"}
Write-Output "$version verified $($awards.Count) award tests, $($credits.Count) credit checks and $($programs.Count) program selections against the catalog"

