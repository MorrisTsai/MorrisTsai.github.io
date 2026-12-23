import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {ruleVersion} from '../pr/rules.js'
const root=process.argv[2]||'../Migration/validation'
const read=label=>JSON.parse(readFileSync(join(root,'RewardSchool-vetSplit-'+label+'-'+ruleVersion.split('-').at(-1)+'.json'),'utf8'))
const online=read('chain'),offline=read('injected')
assert.equal(online.length,7)
assert.equal(offline.length,6)
const [baseline]=online
const keys=['labels','fields','cards','ledger','report']
const raw=baseline.raw
const alternatives=[
 [{key:'study',line:1,text:'Graduate in Melbourne'},{key:'study',line:3,text:'[学校]'},...raw],
 [],raw.map(e=>({...e,key:e.key==='study'?'duties':'study'})),raw.filter((_,i)=>i%2===0),raw.slice().reverse(),raw.concat(raw)
]
const names=['重播首次差異（背景及校名遮罩歸入學歷）','無摘錄','學歷和工作全部對調','隔行缺失','完全逆序','全部重複']
const rows=[['版本','來源','格式','摘錄是否相同','草稿','表格','匹配','明細','報告','報告字元']]
for(const [i,r] of online.concat(offline).entries()){
 const j=i-online.length
 if(j>=0)assert.deepEqual(r.raw,alternatives[j])
 for(const k of keys)assert.deepEqual(r[k],baseline[k],k)
 rows.push([ruleVersion,j>=0?names[j]:'連續線上測試 '+(i+1),r.kind,JSON.stringify(r.raw)===JSON.stringify(raw)?'一致':'有差異',...keys.map(()=>'一致'),r.report.length])
}
writeFileSync(join(root,'RewardSchool-cqv-stability.csv'),'\ufeff'+rows.map(r=>r.join(',')).join('\r\n'))
console.log(ruleVersion,'7 live and 6 varied model suggestions, all 5 downstream outputs compared')

