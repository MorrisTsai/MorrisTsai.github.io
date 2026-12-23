param([Parameter(Mandatory)][string]$Directory)
$ErrorActionPreference='Stop'
$items=Import-Csv -Encoding UTF8 (Join-Path $Directory 'RewardSchool-materials.csv')
$tests=Import-Csv -Encoding UTF8 (Join-Path $Directory 'RewardSchool-material-actions.csv')
function Get-MaterialActionKey($Row) {
    "$($Row.版本)|$($Row.清冊序號)|$($Row.機構)|$($Row.欄位)"
}
$pending=[Collections.Generic.Dictionary[string,object]]::new([StringComparer]::Ordinal)
foreach($item in $items){
    $pending.Add((Get-MaterialActionKey $item),$item)
}
if(!$pending.Count){throw 'Missing material fields'}
foreach($test in $tests){
    $id=Get-MaterialActionKey $test
    $item=$pending[$id]
    if(!$pending.Remove($id)){throw "Duplicate or unexpected material action $id"}
    if($test.職業 -cne $item.英文名稱 -or $test.核對內容 -cne $item.材料核對項目 -or
       $test.勾選 -cne $item.本人勾選後 -or $test.勾選 -cne '符合（本人已核實）' -or
       $item.'預設顯示（尚未核實）' -cne '默認有，不提供材料' -or
       $test.取消 -cne '恢復原判定' -or $test.缺件 -cne '缺件或不符合' -or
       $test.取消缺件 -cne '恢復原判定' -or $test.批量代勾 -cne '無'){throw "Unverified state $id"}
}
if($pending.Count){throw "Missing material actions $($pending.Count)"}
Write-Output "$($tests.Count) controls reconciled by version, occupation, authority, field, label and state"

