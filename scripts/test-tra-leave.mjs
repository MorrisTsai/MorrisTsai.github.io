import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {initialise,analyse,prepare,recommendInputs} from '../pr/assessment-record.js'
import {osap} from '../pr/osap.js'
import {osapCode} from '../pr/offshore.js'
import {tradeRef} from '../pr/trade.js'
import {tradeLeaveDraft} from '../pr/employment-leave.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const trades=all.filter(x=>x.authorities.some(a=>a.startsWith('TRA')))
const csv=[['版本','職業','路徑','休假日數','扣除後月數','當期月數','驗證方式']]
const employee={msaType:'employee',region:'au',relevant:'yes',proof:'yes',msaSource:'yes',msaPay:'yes',msaDocs:{auEmployee:{period:{tax:true,slips:3}}}}
const nominated={osRole:'nominated',base:38,relevant:'yes',proof:'yes',osWritten:'yes'}
const confirmed={jrId:'1',jrKind:'employee',jrRegistered:'2025-01-01',jrApproved:'yes',jrWeeks:3,jrPay:'yes',jrNet:'yes',jrEvr:'yes',relevant:'yes',proof:'yes'}
const leave='Unpaid leave: 2024-02-01 to 2024-02-29\n無薪假：2024-02-29'
let cases=0
for(const x of trades){
 const authority=x.authorities.find(a=>a.startsWith('TRA'))
 const line='2023-01-01 - 2025-12-31 '+x.name+' paid 38 hours per week in Australia'
 for(const traPath of ['msa',...(osap[osapCode(x)]?['os1','os2']:[])]){
  const profile={authority,traPath,gate_TRA_visa:'ordinary',gate_TRA_passport:'other',gate_TRA_osBasis:'vet',gate_TRA_osVersion:'yes',osType:osap[osapCode(x)]==='*'?'lf':'nf',gate_TRA_submission:'2026-01-01',gate_TRA_osDate:'2026-01-01'}
  const d=traPath==='msa'?employee:nominated
  function check(text=leave,details={},second='',work=line){
   const parsed=prepare('',work+'\n'+text+(second?'\n'+second:''))
   const get=()=>{
    const report=analyse(x,profile,parsed,{asOf:'2025-12',decisions:[{...d,...details},d]})
    const result=evaluate(x,profile,evidence,report).find(r=>r.name===authority)
    return {report,result,fields:recommendInputs(report,profile),s:report.msa||report.offshore}
   }
   const r=get()
   for(let i=0;i<2;i++)assert.deepEqual(get(),r)
   cases++
   return r
  }
  const {s,report,result,fields}=check()
  assert.equal(report.entries[0].tradeBreaks.days,29,x.name)
  assert.equal(s.total,35,x.name)
  assert.equal(s.currency,35)
  assert.equal(s.daily.total.days,1067)
  assert.equal(s.daily.recent.days,1067)
  assert(!s.timeline.some(v=>v.month==='2024-02'))
  assert(result.details.some(t=>t.includes('不计薪期间合并后 29 天')))
  if(!s.route.blocked)assert.equal(fields.fte,35)
  assert.deepEqual(check('',{tradeLeave:'2024-02-01 至 2024-02-29'}).s,s)
  assert.equal(check(leave,{tradeLeave:''}).s.total,36)
  assert.equal(check('Fully paid leave: 2024-02-01').s.total,36)
  const gap=check('Half-pay leave: 2024-02-01')
  assert.equal(gap.s.total,0)
  assert(gap.result.issues.some(v=>v.includes('薪资性质待核')))
  assert.equal(gap.fields.fte,undefined)
  assert.equal(check('Unpaid leave: 2024-02-30').s.total,0)
  const cover=check(leave,{},line.replace('38 hours','19 hours')).s
  assert.equal(cover.daily.total.days,1096)
  assert.equal(cover.daily.total.amount,35.5)
  assert.equal(cover.daily.total.rows.find(v=>v.from==='2024-02-01').job,2)
  assert.equal(check(leave,{},line).s.total,36)
  assert.equal(check('LWOP: 2024-02-29',{},'',line.replace('2023-01-01 - 2025-12-31','2023-01 - 2025-12')).s.total,0)
  if(traPath==='msa'){
   const offSelf={2023:{tax:true,annual:true,bank:true},2024:{tax:true,bank:true},2025:{registration:true,invoice:true,tax:true}}
   const off=check(leave+'\nLWOP: 2025-02-01 to 2025-02-28',{...employee,region:'off',base:38,msaType:'self',msaDocs:{offSelf}})
   assert.equal(off.s.total,23)
   assert.equal(off.s.daily.total.days,702)
  }
  csv.push([ruleVersion,x.name,traPath,29,s.total,s.currency,'日數、重疊、無法確認、撤回及手填一致'])
 }
 const p={authority,traPath:'jrp',psa:'yes',gate_TRA_psaDate:'2024-01-01',gate_TRA_jreDate:'2025-01-01',gate_TRA_jrpStart:'2025-01-01',gate_TRA_jrpAt:'2025-12-31',gate_TRA_leave:'5',gate_TRA_leaveReview:'yes',gate_TRA_stage:'final',gate_TRA_prior:'0'}
 const job=line.replace('2023-01-01','2025-01-01')
 const go=(text,extra={})=>analyse(x,p,prepare('',job+'\n'+text),{asOf:'2025-12',decisions:[{...confirmed,...extra}]})
 const text='Fully paid leave: 2025-03-01 to 2025-03-28\nLWOP: 2025-05-01 to 2025-05-07'
 const j=go(text)
 for(let i=0;i<2;i++)assert.deepEqual(go(text),j)
 assert.deepEqual(j.jrp,go('',{jrLeave:'带薪 2025-03-01 至 2025-03-28\n无薪 2025-05-01 至 2025-05-07'}).jrp)
 if(tradeRef(x).excluded){assert(j.jrp.blocked);continue}
 assert.deepEqual([j.jrp.leave.days,j.jrp.leave.paid,j.jrp.leave.unpaid],[35,28,7])
 assert.equal(j.jrp.leave.paused,7)
 assert(!j.jrp.blocked)
 assert(go('Half-pay leave: 2025-03-01').jrp.unresolvedLeave)
 assert(!go(text,{jrLeave:''}).jrp.leave)
 assert.equal(tradeLeaveDraft(prepare('',job+'\nPaid leave: 2025-03-01').employment.jobs[0],true),'带薪 2025-03-01')
 csv.push([ruleVersion,x.name,'jrp',35,j.jrp.total,'','带薪与无薪、手填、撤回'])
}
assert.equal(trades.length,138)
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-tra-leave.csv'),'\ufeff'+csv.map(row=>row.map(x=>JSON.stringify(x)).join(',')).join('\r\n'))
console.log(ruleVersion,cases,csv.length-1,'TRA leave routes ×3',csv.filter(r=>r[2]==='jrp').length,'JRP')


// Cross-check overlapping leave against independent day masks, without using
// the production date parser, interval merger or ledger to build expectations.
const chef=trades.find(x=>x.name==='Chef')
const iso=n=>new Date(Date.UTC(2024,0,1+n)).toISOString().slice(0,10)
let seed=904
const rand=n=>{seed=(1664525*seed+1013904223)>>>0;return seed%n}
let samples=0
for(const path of ['msa','os1','os2'])for(let test=0;test<32;test++){
 const cap=120+rand(246)
 const jobs=Array.from({length:4},(_,i)=>{
  const hours=12+rand(30),base=35+rand(10)
  const role=path==='os2'&&i===2?'related':'nominated'
  const periods=Array.from({length:7},()=>{
   const start=rand(350)
   return [start,Math.min(start+rand(60),365)]
  })
  periods.push([58,60],periods[0])
  const days=Array.from({length:366},(_,n)=>!periods.some(([a,b])=>a<=n&&n<=b))
  const tradeLeave=periods.map(([a,b])=>iso(a)+' 至 '+iso(b)).join('\n')
  return {base,hours,role,tradeLeave,days}
 })
 for(const list of [jobs,jobs.toReversed()]){
  const p={authority:'TRA',traPath:path,gate_TRA_visa:'ordinary',gate_TRA_passport:'other',gate_TRA_osBasis:'vet',gate_TRA_osVersion:'yes',osType:'nf',gate_TRA_submission:iso(cap),gate_TRA_osDate:iso(cap)}
  const parsed=prepare('',list.map(j=>'2024-01-01 - 2024-12-31 Chef paid '+j.hours+' hours per week in Australia').join('\n'))
  const decisions=list.map(j=>({...path==='msa'?employee:nominated,base:j.base,osRole:j.role,tradeLeave:j.tradeLeave}))
  const report=analyse(chef,p,parsed,{asOf:'2024-12',decisions})
  const service=(report.msa||report.offshore).daily
  for(const metric of ['total','recent']){
   const actual=Array(366).fill(0)
   for(const row of service[metric].rows){
    const a=Date.parse(row.from)/86400000-Date.UTC(2024,0,1)/86400000
    const b=Date.parse(row.to)/86400000-Date.UTC(2024,0,1)/86400000
    for(let d=a;d<=b;d++){
     assert.equal(actual[d],0)
     assert(list[row.job-1].days[d])
     actual[d]=row.fraction
    }
   }
   const expected=Array.from({length:366},(_,n)=>n>=cap?0:Math.min(1,Math.max(0,...list.filter(j=>j.days[n]&&(metric==='total'||j.role==='nominated')).map(j=>j.hours/(metric==='recent'&&path==='msa'?38:j.base)))))
   assert.deepEqual(actual,expected)
   assert.equal(service[metric].days,expected.filter(Boolean).length)
   samples+=expected.length
  }
 }
}
console.log(samples,'daily fractions including absences, partial cutoff, both orders and both denominators')

