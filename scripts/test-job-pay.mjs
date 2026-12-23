import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {tradeRef} from '../pr/trade.js'
import {initialise,analyse,prepare,recommendInputs} from '../pr/assessment-record.js'
import {localDraft} from '../pr/intake-transfer.js'
import {parseJobs} from '../pr/work-ledger.js'
import {documentBreak} from '../pr/course-ledger.js'
import {payroll} from '../pr/job-pay.js'
import {mask} from '../pr/mask.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const trades=all.filter(x=>x.authorities.some(a=>a.startsWith('TRA')))
assert.equal(trades.length,138)
const chef=trades.find(x=>x.name==='Chef')
const profile=g=>({traPath:'jrp',psa:'yes',...Object.fromEntries(Object.entries({psaDate:'2024-01-01',jreDate:'2025-01-01',jrpStart:'2025-01-01',jrpAt:'2025-12-31',leave:0,prior:0,stage:'final',...g}).map(([k,v])=>['gate_TRA_'+k,String(v)]))})
const confirmed={jrId:'1',jrKind:'employee',jrRegistered:'2025-01-01',jrApproved:'yes',jrWeeks:3,jrPay:'yes',jrNet:'yes',jrEvr:'yes',relevant:'yes',proof:'yes'}
const line=(x,h=19,span='2025-01-01 - 2025-12-31')=>span+' '+x.name+' paid '+h+' hours per week in Australia'
const run=(d=[confirmed],g={},lines=d.map(()=>line(chef)),x=chef)=>analyse(x,{...profile(g),authority:x.authorities.find(a=>a.startsWith('TRA'))},prepare('',lines.join('\n')),{asOf:'2026-11',decisions:d})

const auto={...confirmed,jrWeeks:''}
const span='2024-12-11 至 2024-12-31', early='2024-12-11 - 2024-12-24', late='2024-12-25 to 2024-12-31'
const output=[['版本','职业','JRP适用','最近连续天数','完整周数','20天能否带入','重播']]
for(const x of trades){
 const normal=[mask(line(x,38)+'\nPay period: '+late+'\n薪期：'+early+'\nPayroll period: '+early)]
 const {fields}=localDraft({normal,categories:['duties'],local:[]},false)
 const one=()=>{
  const a=run([auto],{},[fields.duties],x)
  const b=run([{...auto,jrPayPeriods:'2024-12-12 至 2024-12-31'}],{},[line(x,38)],x)
  assert.equal(a.entries.length,1)
  assert.deepEqual(recommendInputs(b,profile()),{})
  const excluded=tradeRef(x).excluded
  if(excluded)assert.match(a.jrp.issues.join(),/不适用/)
  else {
   assert.equal(a.jrp.blocked,false,JSON.stringify([x.name,fields,a.jrp.rows]))
   assert.equal(a.jrp.payroll[0].days,21)
   assert.equal(a.jrp.payroll[0].periods.length,2)
   assert.equal(recommendInputs(a,profile()).gate_TRA_payWeeks,3)
   assert.equal(b.jrp.payroll[0].days,20)
   assert.equal(b.periods.checked,0)
  }
  return [a.jrp,b.jrp,recommendInputs(a,profile())]
 }
 const first=one()
 for(let i=1;i<3;i++)assert.deepEqual(one(),first)
 const p=first[0].payroll?.[0]
 output.push([ruleVersion,x.name,p?'是':'否',p?.days??'',p?.weeks??'','否',3])
}
const go=(s,extra={})=>run([{...auto,jrPayPeriods:s,...extra}]).jrp
for(const s of [span,late+'\n'+early,early+'\n'+late,span+'\n'+span,'2024-12-01 — 2024-12-31'])assert.equal(go(s).blocked,false,s)
for(const s of ['2024-12-12 至 2024-12-31',early+'\n2024-12-26 至 2024-12-31',span+'\n2025-02-29 至 2025-03-09',span+'\n2025-01-02 至 2025-01-12','2024-12-31 至 2024-11-30','2024-11-01 至 2024-11-30\n'+late,'bad'])assert(go(s).blocked,s)
assert(go(span,{jrWeeks:4}).blocked)
assert(go(span,{jrWeeks:0}).blocked)
assert(go(span,{jrPay:''}).blocked)
assert(go(span,{jrPay:'no'}).blocked)
const pair=[{...auto,jrPayPeriods:early},{...auto,jrPayPeriods:late}]
assert(!run(pair).jrp.blocked)
assert(run([pair[0],{...pair[1],jrId:'2'}]).jrp.blocked)
assert(run([pair[0],{...pair[1],relevant:'no'}]).jrp.blocked)
const prior=(jrPayPeriods,jrWeeks=3)=>run([{...confirmed,jrPrior:'yes',jrPayPeriods,jrWeeks}],{jrpStart:'2024-10-01',prior:3,priorProof:'yes'},[line(chef,38,'2024-10-01 - 2025-12-31')]).jrp
const begin='2024-09-30 至 2024-10-06',middle='2024-11-01 至 2024-11-07'
assert(!prior([begin,middle,late].join('\n')).blocked)
for(const slips of [[begin,late],[middle,late],[begin,begin,late],[begin,late,late]])assert(prior(slips.join('\n')).blocked)
assert(prior([begin,middle,late].join('\n'),'').blocked)
const isolated=parseJobs(line(chef)+'\n'+documentBreak+'\nPay period: '+span)
assert.equal(isolated.jobs.length,1)
assert(!isolated.jobs[0].payDraft)
assert(isolated.warnings.some(s=>s.includes('薪期')))
const reg=Date.parse('2024-03-15')/86400000,day=n=>new Date((reg-n)*86400000).toISOString().slice(0,10)
let cases=0
for(let a=0;a<45;a++)for(let b=0;b<30;b++){
 const days=new Set(),spans=[]
 for(const [i,j] of [[a,a+7],[b,b+13],[0,6],[a,a+7]]){
  for(let k=i;k<=j;k++)days.add(k)
  spans.push(day(j)+' 至 '+day(i))
 }
 let n=0
 while(days.has(n))n++
 const trial=()=>payroll([{id:'1',reg,i:1,weeks:0}],[{jrPayPeriods:spans.join('\n')}],reg)
 const v=trial()
 assert.equal(v.days,n)
 assert.equal(v.issues.length===0,n>=21)
 spans.reverse()
 assert.deepEqual(trial(),v)
 cases++
}
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+output.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(ruleVersion,trades.length,'TRA ×3',cases,'calendar comparisons, duplicate, split, conflicting, prior and excluded evidence passed')

