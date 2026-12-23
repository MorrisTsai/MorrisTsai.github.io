import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {tradeRef} from '../pr/trade.js'
import {recommendInputs} from '../pr/assessment-record.js'
import {evaluate} from '../pr/rules.js'
import {evidence,ruleVersion,trades,chef,profile,confirmed,line,run,correct,early,late,withPay} from './job-final-fixture.mjs'
import {localDraft} from '../pr/intake-transfer.js'
import {parseJobs} from '../pr/work-ledger.js'
import {documentBreak} from '../pr/course-ledger.js'
import {jobDates} from '../pr/job-ready.js'
import {serviceRecords} from '../pr/report-audit.js'
import {mask} from '../pr/mask.js'
const fields=(...text)=>localDraft({normal:text.map(s=>mask(s)),categories:text.map(()=>'duties'),local:[]},false).fields
const rows=[['版本','職業','JRP 適用','試算日','跨月涵蓋','少一天','勾選後本人核實','重播次數']]
for(const x of trades){
 const go=()=>{
  const w=fields(line(x,38)+'\nPay period: 2024-12-11 - 2024-12-31\nJRFA pay period: '+correct+'\n最終薪期：'+correct)
  const a=run([confirmed],{},[w.duties],x)
  const b=run([withPay(early)],{},[w.duties],x)
  const c=run([withPay('')],{},[w.duties],x)
  const check=(r,v)=>evaluate(x,{...profile({finalPay:v}),authority:r.authority,jrpMonths:12},evidence,r).find(g=>g.name===r.authority)
  const no=check(a,''),yes=check(a,'yes'),miss=check(b,'yes')
  assert.equal(a.entries.length,1)
  const f=a.jrp.finalPayroll
  if(tradeRef(x).excluded){
   assert.equal(f,undefined)
   assert.match(a.jrp.issues.join(),/不适用/)
  }else{
   assert.equal(a.jrp.payroll[0].weeks,3)
   assert.equal(f.matched,true,JSON.stringify(f))
   assert.equal(f.items[0].periods.length,1)
   assert.equal(f.date,'2025-12-31')
   assert.equal(b.jrp.finalPayroll.matched,false)
   assert.equal(c.jrp.finalPayroll,undefined)
   assert.deepEqual(a.periods,b.periods)
   assert.deepEqual(a.periods,c.periods)
   assert(!Object.hasOwn(recommendInputs(a,profile()),'gate_TRA_finalPay'))
   assert.equal(no.materials.find(m=>m.key==='gate_TRA_finalPay').state,'pending')
   assert.equal(yes.materials.find(m=>m.key==='gate_TRA_finalPay').state,'yes')
   assert(yes.details.includes(f.label))
   assert(miss.issues.includes(b.jrp.finalPayroll.label))
  }
  return {f,no,yes,miss,a:serviceRecords(a),b:serviceRecords(b),c:serviceRecords(c)}
 }
 const first=go()
 for(let i=1;i<3;i++)assert.deepEqual(go(),first)
 const f=first.f
 rows.push([ruleVersion,x.name,f?'是':'否',f?.date||'',f?'涵蓋':'排除',f?'待核':'排除',f?'是':'排除',3])
}
const trial=(period,g={},extra={},span='2025-01-01 - 2026-01-31',hours=38)=>run([{...withPay(period),...extra}],{jrpAt:'2026-01-31',...g},[line(chef,hours,span)]).jrp.finalPayroll
assert.equal(trial(late,{milestone:'2026-01-01'}).matched,true)
assert.equal(trial(late,{milestone:'2026-01-01'}).estimate,'2025-12-31')
for(const milestone of ['2025-12-30','2026-01-32','2026-02-01','invalid'])assert(!trial(correct,{milestone}).matched)
for(const s of ['bad',early,late,correct+'\nbad','2025-12-31 至 2025-12-01','2025-12-31 至 2026-12-31'])assert(!trial(s).matched,s)
for(const stage of ['work','entry'])assert(!trial(correct,{stage}))
assert(!trial(correct,{}, {jrApproved:'no'}).matched)
assert(!trial(correct,{}, {},'2025-01 - 2026-01').matched)
assert(!trial(correct,{leave:1},{jrLeave:'无薪 2025-05-01 至 2025-05-07'}).matched)
const holiday=trial(late,{leave:1},{jrLeave:'无薪 2025-05-01 至 2025-05-07'})
assert.equal(holiday.date,'2026-01-07')
assert(holiday.matched)
const part=trial('2026-05-01 至 2026-05-31',{jrpAt:'2026-06-30'}, {},'2025-01-01 - 2026-06-30',28.5)
assert.equal(part.estimate,'2026-04-30')
assert(!part.matched)
assert(trial('2026-04-30 至 2026-05-01',{jrpAt:'2026-06-30'}, {},'2025-01-01 - 2026-06-30',28.5).matched)
const move=(a,b)=>run([withPay(a),{...withPay(b),jrId:'2',jrRegistered:'2025-07-01'}],{},[line(chef,38,'2025-01-01 - 2025-06-30'),line(chef,38,'2025-07-01 - 2025-12-31')]).jrp.finalPayroll
assert(!move(correct,'').matched)
assert.deepEqual(move('',correct).covered,['2'])
const leap=run([{...withPay('2025-02-27 至 2025-02-28'),jrRegistered:'2024-02-29'}],{jrpStart:'2024-02-29',jreDate:'2024-02-29',jrpAt:'2025-02-27'},[line(chef,38,'2024-02-29 - 2025-02-27')]).jrp.finalPayroll
assert.equal(leap.date,'2025-02-27')
assert(leap.matched)
const notice='JRFA 12-month Milestone Date: 2025-12-31'
for(const s of [notice,'TRA JRP 12 months employment milestone: 31 December 2025','JRFA 十二個月節點日期：2025年12月31日'])assert.equal(jobDates([mask(s)]).values.milestone,'2025-12-31',s)
for(const s of ['pending\n'+notice,'已取消\n'+notice,notice.replace('31','30'),notice.replace('2025-12-31','10/12/2025')])assert.deepEqual(jobDates([notice,s]).unresolved,['milestone'])
assert(!jobDates(['Estimated '+notice]).hits.length)
const split=parseJobs(line(chef)+'\n'+documentBreak+'\nJRFA pay period: '+correct)
assert.equal(split.jobs.length,1)
assert(!split.jobs[0].finalPayDraft)
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(ruleVersion,rows.length-1,'TRA records × 3, final payroll, leave, partial, changed employer, notice and attestation boundaries passed')

