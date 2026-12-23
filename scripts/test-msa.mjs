import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {msaCues,msaSources,msaRoute} from '../pr/msa.js'
import {initialise,analyse,prepare,recommendInputs} from '../pr/assessment-record.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const rows=all.filter(x=>x.authorities.some(v=>v.startsWith('TRA')))
assert.equal(rows.length,138)
const p={gate_TRA_visa:'ordinary',gate_TRA_passport:'other',authority:'TRA',traPath:'msa',gate_TRA_submission:'2026-01-01'}
const base={msaType:'employee',region:'au',relevant:'yes',proof:'yes',msaSource:'yes',msaPay:'yes',msaDocs:{auEmployee:{period:{tax:true,slips:3}}}}
const run=(x,d=[base],profile={},span='2023-01 - 2025-12',hours=38)=>analyse(x,{...p,authority:x.authorities.find(v=>v.startsWith('TRA')),...profile},prepare('',d.map(()=>span+' '+x.name+' paid '+hours+' hours per week').join('\n')),{asOf:'2025-12',decisions:d})
import {tradeAward} from '../pr/trade.js'
const chef=rows.find(x=>x.name==='Chef')
const certificate='SIT40521 Certificate IV in Kitchen Management'
assert.equal(tradeAward(chef,certificate).choice,'1')
for(const invalid of [certificate+'\nIncomplete',certificate+'\nSIT40821','SIT40521 Certificate IV in Commercial Cookery','SIT40521'])assert.equal(tradeAward(chef,invalid),null)
assert.equal(recommendInputs(analyse(chef,p,prepare(certificate),{asOf:'2025-12'}),p).gate_TRA_course,'1')
const business={registration:true,bank:true,tax:true}
const self={...base,msaType:'self',region:'off',base:40,msaDocs:{offSelf:{2023:business,2024:{bank:true,tax:true},2025:business}}}
const report=[['版本','代码','职业','MSA 范围','受雇累计','受雇近三年','海外自雇累计','海外自雇近三年','排除年份','逐月比对']]
const expected=Array.from({length:36},(_,i)=>2023+Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0'))
for(const x of rows){
 const a=run(x),b=run(x,[self])
 assert.equal(a.msa.total,36,x.name)
 assert.equal(a.msa.currency,36)
 assert.deepEqual(a.msa.timeline,expected.map(month=>({month,total:1,recent:1,job:1,recentJob:1,overlap:false})))
 assert.deepEqual(b.msa.timeline,expected.filter(m=>!m.startsWith('2024')).map(month=>({month,total:38/40,recent:1,job:1,recentJob:1,overlap:false})))
 assert.deepEqual(b.entries[0].msa.rows.map(v=>[v.key,v.count,v.eligible]),[['2023',3,true],['2024',2,false],['2025',3,true]])
 assert.equal(b.msa.total,22)
 assert.equal(b.periods.checked,22)
 assert.equal(b.msa.currency,24)
 if(a.msa.route.blocked){
  assert.deepEqual(recommendInputs(a,p),{})
  assert.deepEqual(recommendInputs(b,p),{})
 }else{
 assert.deepEqual(recommendInputs(a,p),{fte:36,currency:36,gate_TRA_employee:'yes',gate_TRA_employeeDocs:2,gate_TRA_pay:'yes',gate_TRA_template:'yes',gate_TRA_auSelf:'no',gate_TRA_offSelf:'no'})
 assert.deepEqual(recommendInputs(b,p),{fte:22,currency:24,gate_TRA_offSelf:'yes',gate_TRA_offSelfDocs:3})
 }
 assert.deepEqual(run(x,[self]).msa,b.msa)
 assert(msaRoute(x,{gate_TRA_visa:'v482'}).blocked)
 assert(msaRoute(x,{gate_TRA_visa:'v485'}).blocked)
 assert(evaluate(x,{...p,authority:a.authority,gate_TRA_visa:'v485',fte:'36',currency:'12'},evidence)[0].branches[0].issues.some(v=>v.includes('485')))
 assert.equal(run(x,[{...base,msaDocs:{auEmployee:{period:{tax:true,slips:2,government:true}}}}]).msa.total,0)
 report.push([ruleVersion,x.codes['2013']||x.codes['2022'],x.name,a.msa.route.blocked?'不适用，仅试算':a.msa.route.issues.join('、')||'另核资格',a.msa.total,a.msa.currency,b.msa.total,b.msa.currency,2024,'OK'])
}
assert.equal(rows.filter(x=>msaRoute(x,p).blocked).length,4)
assert(msaRoute(chef,{...p,gate_TRA_passport:'China'}).blocked)
assert(!msaRoute(chef,p).blocked)
for(const key of ['msaType','region','relevant','proof','msaSource','msaPay','paid'])assert.equal(run(chef,[{...base,[key]:'no'}]).msa.total,0,key)
const overseas={...base,region:'off',base:40,msaDocs:{offEmployee:{period:{government:true,bank:true}}}}
const au={...base,msaType:'self',msaDocs:{auSelf:{period:{financial:true,abn:true,invoice:true}}}}
assert.equal(run(chef,[au]).msa.total,36)
assert.equal(run(chef,[overseas]).msa.total,34)
assert.equal(run(chef,[{...overseas,base:''}]).msa.total,0)
assert.equal(run(chef,[{...base,msaPay:'cash'}]).msa.total,0)
assert.equal(run(chef,[base,base]).msa.total,36)
assert(run(chef,[base,base]).msa.timeline.every(v=>v.overlap&&v.job===1))
assert.equal(run(chef,[base],{gate_TRA_submission:'2025-01-01'}).msa.total,24)
assert.equal(run(chef,[base],{gate_TRA_submission:'2026-01-15'}).msa.currency,35)
assert.equal(run(chef,[base],{gate_TRA_submission:'2029-01-01'}).msa.currency,0)
assert.equal(run(chef,[base],{},'2020-01 - 2025-12',19).msa.total,36)
assert.equal(run(chef,[base],{},'2020-01 - 2025-12',19).msa.currency,18)
assert.equal(run(chef,[base],{traPath:'os1'}).msa,null)
assert.equal(msaCues('No payslips · bank statements · ABN · superannuation','auEmployee').length,2)
assert.equal(msaCues('ABN · BAS · bank statements','auSelf').length,3)
assert.deepEqual(['auEmployee','offEmployee','auSelf','offSelf'].map(t=>Object.keys(msaSources(t)).length),[4,5,8,7])
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+report.map(row=>row.map(v=>'"'+v+'"').join(',')).join('\r\n')+'\r\n')
console.log('TRA MSA · 138 occupations · per-month domestic wages, overseas self-employment, missing years, 4 evidence classes, mixed denominators and date windows passed')
