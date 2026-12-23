import {serviceRecords} from '../pr/report-audit.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,analyse,prepare,recommendInputs} from '../pr/assessment-record.js'
import {sidWork} from '../pr/sid-work.js'
import {specialChecks} from '../pr/special-routes.js'
const rows=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const parsed=prepare('',readFileSync(new URL('demo-sid-work.txt',import.meta.url),'utf8'))
const p={authority:'TRA',sidReview:'yes',sidApplication:'2026-05-01',sidPassport:'India',sidClaim:'none',sidStatus:'prepare',sidBasis:'none',sidTraining:'yes'}
const ok={proof:'yes',relevant:'yes',sidFull:38,sidVerified:'yes'}
const cfg={asOf:'2026-04',decisions:[ok,ok,ok]}
let count=0
for(const x of rows){
 const expected=sidWork(x,p,parsed.employment,cfg,cfg.asOf)
 if(!expected)continue
 count++
 const run=(args={},opts={})=>analyse(x,{...p,...args},parsed,{...cfg,...opts})
 const r=run()
 assert.deepEqual(r.sid,expected)
 assert.deepEqual(run().sid,r.sid)
 assert.deepEqual(run().sid,r.sid)
 assert.deepEqual(r.sid.rows.map(j=>[j.used,j.overlap]),[[24,12],[24,0],[0,0]])
 assert.deepEqual(r.sid.rows[2].reasons,['未确认带薪'])
 assert.equal(r.sid.total,36)
 assert.equal(r.sid.timeline.length,48)
 const records=serviceRecords(r)
 assert.equal(Object.keys(records).length,52)
 for(const t of r.sid.timeline)assert.deepEqual(records['482工作/月'+'份/'+t.month],t)
 assert(r.sid.timeline.every((t,i)=>t.share===(i<24?.5:1)&&t.index===(i<24?1:2)))
 const licensed=['341111','341112'].includes(x.codes['2022'])
 assert.equal(r.sid.gap,licensed?12:0)
 const values=recommendInputs(r,p)
 assert.equal(values.sidMonths,36)
 const check=specialChecks(x,{...p,...values}).find(v=>v.name.startsWith('482'))
 assert.equal(check.issues.some(v=>v.includes('尚差 12个月')),licensed)
 assert.equal(run({sidTraining:'no'}).sid.gap,licensed?36:24)
 const pending={sidStatus:'pending',sidStarted:'2023-07-10'}
 assert.equal(run(pending).sid.total,30)
 assert.equal(run(pending).sid.last,'2023-06')
 assert.equal(run({traPath:'msa',gate_TRA_submission:'2021-05-01'}).sid.total,36)
 for(const change of [{sidBasis:'vet'},{sidClaim:'study'},{sidPassport:'other'},{sidStatus:'positive'},{sidReview:'no'}])assert.equal(run(change).sid,null)
 for(const change of [{sidApplication:''},{sidStatus:'pending'},{sidStatus:'pending',sidStarted:p.sidApplication}]){
  const t=run(change)
  assert(!t.sid.timeline.length)
  assert(!('sidMonths' in recommendInputs(t,{...p,...change})))
 }
 for(const bad of [{sidFull:''},{sidFull:169},{hours:0},{paid:'no'},{proof:''},{relevant:'no'},{sidVerified:''},{start:'2024-01'}]){
  const t=run({},{decisions:[{...ok,...bad}]})
  assert(!t.sid.total)
  assert(!('sidMonths' in recommendInputs(t,p)))
 }
}
assert.equal(count,23)
const chef=rows.find(x=>x.name==='Chef')
const test=(duties,d)=>sidWork(chef,p,prepare('',duties).employment,{decisions:[{...ok,...d}]},cfg.asOf)
assert.equal(test('2020-01-15 - 2021-01-29 Chef paid 38 hours per week').total,11)
assert.equal(test('2020-01 - Present Chef paid 38 hours per week').total,0)
assert.equal(test('2020-01 - Present Chef paid 38 hours per week',{current:true}).total,76)
assert.equal(test('2020-01 - 2020-12 Chef paid 76 hours per week').total,12)
assert.equal(test('2020-01 - 2020-12 Chef paid 20 hours per week',{sidFull:39}).total,6)
console.log('SID paid employment · 23 trades ×3 · 48 months individually checked, overlaps, part-time, unpaid, partial months, ongoing roles, evidence and route isolation passed')
