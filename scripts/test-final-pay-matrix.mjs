import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {tradeRef} from '../pr/trade.js'
import {recommendInputs} from '../pr/assessment-record.js'
import {serviceRecords} from '../pr/report-audit.js'
import {ruleVersion,trades,profile,line,run,correct,late,withPay} from './job-final-fixture.mjs'

const matrix=[['版本','職業','情境','核對日','十二個月試算日','薪期依據','核對節點','對應單位','日期覆蓋','全職等值月數','重播次數']]
const annual='2025-01-01 - 2026-01-31'
const cases=[
 ['無薪假延後',38,annual,{leave:1},{jrLeave:'无薪 2025-05-01 至 2025-05-07'},late,'2026-01-07',true],
 ['休假後誤用原日期',38,annual,{leave:1},{jrLeave:'无薪 2025-05-01 至 2025-05-07'},correct,'2026-01-07',false],
 ['通知晚一天',38,annual,{milestone:'2026-01-01'},{},late,'2026-01-01',true],
 ['通知日不在薪期',38,annual,{milestone:'2026-01-06'},{},correct,'2026-01-06',false],
 ['月底只列月份',38,'2025-01 - 2026-01',{},{},correct,'2025-12-31',false],
 ['兼職滿等值',28.5,'2025-01-01 - 2026-06-30',{jrpAt:'2026-06-30'},{},'2026-04-30 至 2026-05-13','2026-04-30',true],
 ['兼職只滿日曆年',28.5,'2025-01-01 - 2026-06-30',{jrpAt:'2026-06-30'},{},correct,'2026-04-30',false],
 ['缺件',38,annual,{},{jrPay:'no'},correct,'',false],
 ['節點當日帶薪休假',38,annual,{leave:1},{jrLeave:'带薪 2025-12-25 至 2025-12-31'},correct,'2025-12-31',false],
 ['閏日開始',38,'2024-02-29 - 2025-02-27',{jreDate:'2024-02-29',jrpStart:'2024-02-29',jrpAt:'2025-02-27'},{jrRegistered:'2024-02-29'},'2025-02-27 至 2025-02-28','2025-02-27',true],
 ['換雇主舊單位',38,annual,{},{},correct,'2025-12-31',false],
 ['換雇主新單位',38,annual,{},{},correct,'2025-12-31',true]
]
for(const x of trades.filter(x=>!tradeRef(x).excluded)){
 for(const [title,h,period,g,o,pay,target,expected] of cases){
  const config={jrpAt:'2026-01-31',...g}
  const moved=title.startsWith('換')
  const jobs=moved?[withPay(expected?'':pay),{...withPay(expected?pay:''),jrId:'2',jrRegistered:'2025-07-01'}]:[{...withPay(pay),...o}]
  const lines=moved?[line(x,38,'2025-01-01 - 2025-06-30'),line(x,38,'2025-07-01 - 2025-12-31')]:[line(x,h,period)]
  const f=()=>{
   const a=run(jobs,config,lines,x)
   return {jr:a.jrp,periods:a.periods,inputs:recommendInputs(a,profile(config)),records:serviceRecords(a)}
  }
  const ref=f()
  for(let i=1;i<3;i++)assert.deepEqual(f(),ref)
  const q=ref.jr.finalPayroll
  assert.equal(q.date,target,title+' '+x.name)
  assert.equal(q.matched,expected,title+' '+x.name)
  assert(!Object.hasOwn(ref.inputs,'gate_TRA_finalPay'))
  if(moved&&expected)assert.deepEqual(q.covered,['2'])
  matrix.push([ruleVersion,x.name,title,config.jrpAt,ref.jr.twelve,q.source,q.date,q.covered.join('/'),q.matched?'涵蓋':'待核',ref.jr.total,3])
 }
}
assert.equal(matrix.length-1,134*cases.length)
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+matrix.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(ruleVersion,matrix.length-1,'JRFA scenarios ×3 all applicable occupations')

