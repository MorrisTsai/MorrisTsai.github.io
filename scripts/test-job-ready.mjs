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
import {jobDates} from '../pr/job-ready.js'
import {mask} from '../pr/mask.js'
const dates=mask('PSA Outcome Date: 2024-01-01\nJRE Application Date: 1 January 2025\nJRP Start Date: 01/01/2025')
assert.deepEqual(jobDates([dates,dates]).values,{psaDate:'2024-01-01',jreDate:'2025-01-01',jrpStart:'2025-01-01'})
for(const d of ['2025-02-29','02/03/2025','2025-04-20','pending'])assert.deepEqual(jobDates([dates,'JRP Start Date: '+d]).unresolved,['jrpStart'])
assert.deepEqual(jobDates(['Unsuccessful\n'+dates]).values,{})
assert.deepEqual(jobDates(['Expected JRP Start Date: 2025-01-01']).hits,[])
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const trades=all.filter(x=>x.authorities.some(a=>a.startsWith('TRA')))
assert.equal(trades.length,138)
const chef=trades.find(x=>x.name==='Chef')
const profile=g=>({traPath:'jrp',psa:'yes',...Object.fromEntries(Object.entries({psaDate:'2024-01-01',jreDate:'2025-01-01',jrpStart:'2025-01-01',jrpAt:'2025-12-31',leave:0,prior:0,stage:'final',...g}).map(([k,v])=>['gate_TRA_'+k,String(v)]))})
const confirmed={jrId:'1',jrKind:'employee',jrRegistered:'2025-01-01',jrApproved:'yes',jrWeeks:3,jrPay:'yes',jrNet:'yes',jrEvr:'yes',relevant:'yes',proof:'yes'}
const line=(x,h=19,span='2025-01-01 - 2025-12-31')=>span+' '+x.name+' paid '+h+' hours per week in Australia'
const run=(d=[confirmed],g={},lines=d.map(()=>line(chef)),x=chef)=>analyse(x,{...profile(g),authority:x.authorities.find(a=>a.startsWith('TRA'))},prepare('',lines.join('\n')),{asOf:'2026-11',decisions:d})
const report=[['版本','职业','代码','JRP 适用性','并行合计','同单位最长','六个月参考日','十二个月参考日','同单位重复记录合计','五周带薪后六个月','五周带薪后十二个月','逐单位 SPR']]
const both=[confirmed,{...confirmed,jrId:'2',jrHost:'yes'}]
for(const x of trades){
 const lines=[line(x),line(x)]
 const a=run(both,{},lines,x),jr=a.jrp
 const same=run([confirmed,confirmed],{},lines,x)
 const holiday=run([{...confirmed,jrLeave:'带薪 2025-05-01 至 2025-06-04'}],{leave:5,leaveReview:'yes',jrpAt:'2026-01-07'},[line(x,38,'2025-01-01 - 2026-01-07')],x).jrp
 if(tradeRef(x).excluded){
  assert.match(jr.issues.join(),/不适用/)
  assert.deepEqual(recommendInputs(a,profile()),{})
  assert.equal(a.offsets.length,0)
 }else{
  assert.equal(holiday.blocked,false,JSON.stringify(holiday.issues))
  assert.equal(holiday.six,'2025-07-07')
  assert.equal(holiday.twelve,'2026-01-07')
  assert.equal(holiday.employers[0].days,337)
  assert.deepEqual(jr.spr.map(s=>s.id),['1','2'])
  assert.equal(jr.blocked,false,x.name+JSON.stringify(jr))
  assert.equal(jr.total,12)
  assert.deepEqual(jr.employers.map(e=>[e.id,e.fte,e.days]),[['1',6,365],['2',6,365]])
  assert.equal(jr.host,12)
  assert.equal(jr.six,'2025-06-30')
  assert.equal(jr.twelve,'2025-12-31')
  assert.deepEqual(jr.timeline,Array.from({length:12},(_,i)=>({start:'2025-'+String(i+1).padStart(2,'0')+'-01',end:new Date(Date.UTC(2025,i+1,0)).toISOString().slice(0,10),credit:1,duplicate:false,concurrent:true,parts:{1:0.5,2:0.5}})))
  assert.deepEqual(recommendInputs(a,profile()),{jrpMonths:12,gate_TRA_single:6,gate_TRA_employers:2,gate_TRA_payWeeks:3,gate_TRA_evr:'yes',gate_TRA_registered:'yes',gate_TRA_pays:'yes',gate_TRA_host:12,gate_TRA_sub:'no'})
  assert.equal(same.jrp.total,6)
  assert(same.jrp.timeline.every(r=>r.duplicate&&!r.concurrent&&r.credit===0.5))
  assert.equal(same.jrp.employers.length,1)
  assert.deepEqual(jr,run(both,{},lines,x).jrp)
  assert.deepEqual(a.offsets.map(o=>o.cut),[12,12])
 }
 report.push([ruleVersion,x.name,x.codes['2013']||x.codes['2022'],tradeRef(x).excluded?'持牌排除':'仍核个人资格',jr.total,jr.best,jr.six,jr.twelve,same.jrp.total,holiday.six,holiday.twelve,jr.spr?.length||0])
}
assert.equal(trades.filter(x=>tradeRef(x).excluded).length,4)
for(const key of ['jrId','jrKind','jrRegistered','jrApproved','jrWeeks','jrPay','jrNet','jrEvr','relevant','proof','paid','region']){
 const a=run([{...confirmed,[key]:'no'}])
 assert.equal(a.jrp.total,0,key)
 assert.deepEqual(recommendInputs(a,profile()),{})
}
assert.equal(run([{...confirmed,jrWeeks:2}]).jrp.total,0)
assert.equal(run([{...confirmed,jrKind:'self'}]).jrp.total,0)
assert.equal(run([{...confirmed,jrKind:'sub'}]).jrp.total,0)
const sub=run([{...confirmed,jrKind:'sub',jrSign:'yes'}])
assert.equal(recommendInputs(sub,profile()).gate_TRA_contract,6)
assert.equal(run(both,{},[line(chef,38),line(chef,38)]).jrp.total,12)
assert(run([confirmed,confirmed],{},[line(chef,19),line(chef,38)]).jrp.blocked)
assert(run(both,{employers:1}).jrp.blocked)
assert(run(both,{pays:'no'}).jrp.blocked)
assert(run(both,{},[line(chef,100),line(chef,100)]).jrp.blocked)
const half=run([confirmed],{jrpAt:'2025-06-30'},[line(chef,38)])
assert.equal(half.jrp.total,6)
assert.equal(half.jrp.host,0)
assert.equal(run([confirmed],{jrpAt:'2025-06-29'},[line(chef,38)]).jrp.total,5)
const late=run([confirmed,{...confirmed,jrId:2,jrHost:'yes',jrRegistered:'2025-12-02'}],{},[line(chef,38),line(chef)])
assert.equal(late.jrp.host,0)
assert.equal(late.jrp.employers[1].days,30)
assert.equal(run(both,{leave:4}).jrp.blocked,true)
assert.equal(run(both,{leave:4.1}).jrp.blocked,true)
assert.equal(run(both,{leave:4.1,leaveReview:'yes'}).jrp.blocked,true)
const vacation=(jrLeave,leave=4)=>run([{...confirmed,jrLeave}],{leave,leaveReview:'yes'},[line(chef,38)]).jrp
assert.equal(vacation('带薪 2025-05-01 至 2025-05-28').total,12)
assert.equal(vacation('paid 2025-05-01 - 2025-05-29',4.1).total,11)
assert.equal(vacation('无薪 2025-05-01',0.1).six,'2025-07-01')
assert.equal(vacation('无薪 2025-05-01',0.1).total,11)
assert.equal(vacation('paid 2025-02-29',0).blocked,true)
assert.equal(vacation('paid 2025-01-01\nunpaid 2025-01-01',0.1).blocked,true)
assert.equal(vacation('paid 2025-05-01 至 2025-05-28\npaid 2025-05-14').leave.days,28)
assert.equal(run([{...confirmed,jrLeave:'unpaid 2025-01-01 至 2025-01-07'},both[1]],{leave:1},[line(chef,38),line(chef,38)]).jrp.total,12)
assert.deepEqual(half.jrp.spr,[])
assert.equal(run([{...confirmed,jrRequested:'yes',jrSpr:'yes'}],{jrpAt:'2025-05-31'}).jrp.spr[0].confirmed,true)
assert.deepEqual(run(both,{onsite:'yes'}).jrp.spr,[])
assert.equal(run([confirmed],{},[line(chef,38,'2025-01-01 - 2025-04-30')]).jrp.spr[0].confirmed,false)
assert.equal(run(both,{psaDate:'2022-01-01'}).jrp.blocked,true)
assert.equal(run(both,{psaDate:'2022-01-02'}).jrp.blocked,false)
const many=n=>run(Array.from({length:n},(_,i)=>({...confirmed,jrId:i+1}))).jrp
assert(!many(5).blocked)
assert(many(6).blocked)
assert(run([confirmed,{...confirmed,jrRegistered:'2025-03-01'}]).jrp.blocked)
const back=(date,proof='yes',flag='yes')=>run([{...confirmed,jrPrior:flag}],{prior:3,priorProof:proof,jrpStart:date},[line(chef,38,'2024-09-01 - 2025-12-31')]).jrp
assert.equal(back('2024-10-01').total,15)
assert.equal(back('2024-10-01').twelve,'2025-09-30')
assert(back('2024-09-30').blocked)
assert(back('2024-10-01','no').blocked)
assert(back('2024-10-01','yes','no').blocked)
const leap=run([{...confirmed,jrRegistered:'2024-02-29'}],{jrpStart:'2024-02-29',jreDate:'2024-02-29',jrpAt:'2025-02-27'},[line(chef,38,'2024-02-29 - 2025-02-27')])
assert.equal(leap.jrp.total,12)
assert.equal(leap.jrp.twelve,'2025-02-27')
const mixed=run([confirmed,{...confirmed,jrId:'2',jrWeeks:2}])
assert.equal(mixed.jrp.total,6)
assert(mixed.jrp.blocked)
assert.deepEqual(recommendInputs(mixed,profile()),{})
const separate=run([{...confirmed,jrSpr:'yes'},both[1]])
const outcome=evaluate(chef,{...profile(),jrpMonths:12},evidence,separate)[0]
assert.match(outcome.details.join(),/单位 1 .*SPR 符合/)
assert.match(outcome.issues.join(),/单位 2 .*SPR 待本人核实/)
assert.doesNotMatch(outcome.issues.join(),/单位 1 .*SPR 待本人核实/)
const incomplete=run([confirmed],{leave:5,leaveReview:'yes'},[line(chef,38)])
assert.equal(incomplete.periods.checked,0)
assert.deepEqual(recommendInputs(incomplete,profile()),{})
assert.equal(incomplete.jrp.twelve,'')
const test=(g={},extra={})=>evaluate(chef,{...profile(g),jrpMonths:12,...extra},evidence)[0].issues.join('\n')
assert.doesNotMatch(test({visa:'ordinary',passport:'China'}),/命中 OSAP|日期跨度/)
assert.match(test({single:5}),/同一登记雇主.*尚差 1个月/)
assert.match(test({stage:'final'}),/进入最终评估前/)
assert.doesNotMatch(test({stage:'entry'}),/现场评估单位|工作场所评估|完成前置阶段/)
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+report.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('JRP · 138 records, 4 exclusions, 134 complete monthly replays, employer identities, split hours, prior employment, leave and proof checks passed')
