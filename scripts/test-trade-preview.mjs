import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
import {analyse,prepare,initialise} from '../pr/assessment-record.js'
initialise(all,index,evidence)
import {trainingSummary,trainingEvidence} from '../pr/trade-evidence.js'
import {tradeRef,tradeAward} from '../pr/trade.js'
import {packages} from '../pr/tra-units.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {submittedRank,submittedEvidence} from '../pr/submitted.js'
import {buildFinder} from '../pr/search.js'
import {documentBreak} from '../pr/course-ledger.js'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
const trades=all.filter(x=>x.authorities.some(v=>v.startsWith('TRA')))
const search=buildFinder(all,index)
const asOf='2026-11'
const report=[['版本','職業','課程代碼','核心測試單元','撤回或未通過','重複衝突','未提供資料','重播']]
let options=0,tested=0
for(const role of trades){
 const ref=tradeRef(role)
 if(!ref.options?.length)report.push([ruleVersion,role.name,'未列資格','—','—','—','—','未套用相似職業'])
 for(const [i,[id,title]] of (ref.options||[]).entries()){
  options++
  const header=id+' '+title,choice=String(i+1)
  const profile={authority:role.authorities.find(v=>v.startsWith('TRA')),traPath:'msa',gate_TRA_course:choice}
  const test=study=>evaluate(role,{...profile,study},evidence)[0]
  const flagged=s=>s.issues.some(v=>v.includes('核心单元未通过'))
  assert(!flagged(test('')))
  assert(!flagged(test(header)))
  assert(test(header+'\nAward status: Revoked').issues.some(v=>v.includes('未获证')),role.name)
  const core=Object.entries(packages[id]?.units||{}).find(([,v])=>Object.hasOwn(v.groups,'core'))?.[0]
  if(!core){report.push([ruleVersion,role.name,id,'無固定核心','—','—','無衝突','僅核資格']);continue}
  tested++
  const pass=header+'\n'+core+' Competent'
  const fail=header+'\n'+core+' Not yet competent'
  const conflict=pass+'\n'+core+' Withdrawn'
  for(const study of [pass,fail,conflict]){
   const sample=()=>trainingSummary(trainingEvidence(ref,study,choice))
   const expected=sample()
   assert.deepEqual(sample(),expected)
   assert.deepEqual(sample(),expected)
   const r=expected.find(t=>t.id===id)
   assert.equal(r.passed.length,study===pass?1:0)
   assert.equal(flagged(test(study)),study!==pass,role.name+' '+id)
   if(study!==pass)assert.equal(tradeAward(role,study),null)
  }
  const separated=trainingSummary(trainingEvidence(ref,pass+'\n'+documentBreak+'\n'+fail,choice))
  assert.equal(separated.length,2)
  assert.equal(separated[0].conflicts.length,0)
  assert(separated[1].conflicts.length)
  report.push([ruleVersion,role.name,id,core,'提醒核對','提醒核對','無衝突','三次相同'])
 }
}
assert.equal(trades.length,138)
assert(tested>100)
const kitchen=readFileSync(new URL('demo-trade-kitchen.txt',import.meta.url),'utf8')
const chef=trades.find(x=>x.name==='Chef')
const rank=study=>submittedRank(all,search,evidence,{study},asOf).find(m=>m.row===chef)?.tradeSupport
assert.equal(rank(kitchen).code,'SIT40521')
assert(!rank(kitchen+'\nRevoked'))
assert.deepEqual(rank('Unrelated qualification cancelled\n'+documentBreak+'\n'+kitchen),rank(kitchen))
const preview=study=>submittedEvidence([chef],{study,work:[]},asOf)[0].branches[0]
const short=preview(kitchen)
assert.equal(short.trainingRows[0].core,27)
assert.equal(short.trainingRows[0].total,33)
const bad=preview(kitchen+'\nSITHCCC023 Not yet competent')
assert(!bad.awardCue)
assert.equal(bad.trainingRows[0].total,32)
assert(bad.trainingRows[0].conflicts.some(t=>t.includes('SITHCCC023')))
assert.match(bad.signal,/冲突/)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-TRA-preview.csv','\ufeff'+report.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log({jobs:trades.length,options,tested})


const msaCases=[['版本','職業','代碼','途徑','澳洲全職條件試算','近三年條件試算','已核實','待核','三次逐項比對']]
const previewWork=(x,...work)=>submittedEvidence([x],{work},'2025-12')[0].branches.find(b=>b.trade)
const shift=(x,h=38,region='in Australia')=>'2023-01 - 2025-12 '+x.name+' paid '+h+' hrs/week '+region
const groups={blocked:0,scope:0,conditional:0}
for(const x of trades){
 const text=shift(x)
 const out=previewWork(x,text)
 assert.deepEqual(previewWork(x,text),out,x.name)
 assert.deepEqual(previewWork(x,text),out,x.name)
 const t=out.trade
 const blocked=['342111','341111','341112','334111'].includes(x.codes['2013'])
 const listed=x.lists.some(v=>['MLTSSL','STSOL'].includes(v))
 const group=blocked?'blocked':listed?'conditional':'scope'
 groups[group]++
 assert.equal(t.blocked,blocked,x.name)
 assert.equal(t.available,group==='conditional',x.name)
 assert.equal(out.previewMonths,null)
 assert.equal(out.checked,0)
 assert.equal(out.months,0)
 if(t.available){
  assert.deepEqual([t.total.months,t.recent.months,t.total.missing,t.recent.missing],[36,36,0,0],x.name)
  const part=previewWork(x,shift(x,19)).trade
  assert.deepEqual([part.total.months,part.recent.months,part.total.missing,part.recent.missing],[18,18,18,0],x.name)
  const abroad=previewWork(x,shift(x,19,'overseas employment')).trade
  assert.equal(abroad.total,null)
  assert.equal(abroad.recent.months,18)
  assert.equal(previewWork(x,text.replace(' paid ',' unpaid ')).trade.total,null)
 }else assert(!t.total&&!t.recent)
 msaCases.push([ruleVersion,x.name,x.code,group,t.total?.months??'',t.recent?.months??'',out.checked,t.issues.join(' / '),'一致'])
}
assert.deepEqual(groups,{blocked:4,scope:52,conditional:82})
const calc=(...work)=>previewWork(chef,...work).trade
const past='2020-01 - 2022-12 Chef paid 38 hrs/week in Australia'
const old=calc(past)
assert.deepEqual([old.total.months,old.recent.months,old.recent.missing],[36,0,12])
const part=shift(chef,19),full=shift(chef)
for(const work of [[part,full],[full,part]]){
 const out=calc(...work)
 assert.equal(out.total.months,36)
 assert.equal(out.total.rows[0].job,work.indexOf(full)+1)
 assert.deepEqual(out.total.rows[0].sources,[1,2])
}
const exact=full.replace('2023-01 - 2025-12','2023-01-01 - 2025-12-31')
const leave=calc(exact+'\nUnpaid leave: 2024-01-01 to 2024-12-31')
assert.deepEqual([leave.total.months,leave.recent.months],[24,24])
for(const text of [full.replace('38','15-38'),full.replace('2025-12','Present'),full.replace('2025-12','2026-03'),full.replace('2023-01','2023-01-10'),full+'\nUnpaid leave: 2024-01-01 to 2024-12-31']){
 assert(!calc(text).recent,text)
}
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-TRA-MSA-scenario.csv','\ufeff'+msaCases.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('TRA submission scenarios, total, recency, days, exclusions and overlap',groups)
