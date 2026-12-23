import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate} from '../pr/rules.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {localDraft} from '../pr/intake-transfer.js'
import {engineerExam} from '../pr/engineering.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i)),authority='Engineers Australia'
initialise(rows,index,evidence)
const jobs=rows.filter(x=>x.authorities.includes(authority))
assert.equal(jobs.length,31)
const normal=['b','a'].map(i=>readFileSync(new URL('demo-ea-english-'+i+'.txt',import.meta.url),'utf8').trim())
const english=localDraft({normal,categories:['proof','proof'],local:[]},true).fields.english
const p={authority,english,gate_Engineers_submission:'2026-02-01'}
const scenarios=[
 ['IELTS Academic','ielts',[6,6,6,6]],['IELTS General Training','ielts',[6,6,6,6]],['PTE Academic','pte',[47,48,51,54]],
 ['Cambridge C1 Advanced','cam',[169,169,169,169]],['TOEFL iBT','toefl',[16,16,19,19]],['LANGUAGECERT Academic','cert',[57,60,64,70]],
 ['Michigan English Test','met',[56,55,57,48]],['CELPIP General','celpip',[7,7,7,7]]]
const text=([k,,a],date='2026-01-20')=>k+' | '+date+' | Reading '+a[1]+' | Writing '+a[2]+' | Listening '+a[0]+' | Speaking '+a[3]
for(const x of jobs){
 const run=opts=>analyse(x,{...p,...opts},prepare('',''),{asOf:'2025-12'})
 const a=run().engineering.exam
 assert.deepEqual(run().engineering.exam,a)
 assert.deepEqual(run().engineering.exam,a)
 assert.deepEqual(a.issues,[])
 assert.deepEqual(a.coverage.map(c=>c.dates),[['2025-08-06'],['2025-08-06'],['2025-08-07'],['2025-08-07']])
 assert.deepEqual(a.rows.map(r=>r.bands.map(b=>b.gap)),[[0,0,1,1],[1,1,0,0]])
 assert.equal(recommendInputs(run(),p).gate_Engineers_language,'combined')
 assert.match(evaluate(x,{...p,...a.inputs},evidence)[0].issues.join(' '),/个案确认/)
 assert.equal(run({gate_Engineers_language:'passport'}).engineering.exam,null)
 for(const row of scenarios){
  const english=text(row),r=run({english})
  const v=recommendInputs(r,{...p,english})
  assert.equal(v.gate_Engineers_language,row[1])
  assert.equal(v.gate_Engineers_testDate,'2026-01-20')
  for(let j=0;j<4;j++)assert.equal(v['gate_Engineers_band'+j],String(row[2][j]))
  assert.deepEqual(r.engineering.exam.issues,[])
  assert(r.engineering.exam.rows[0].bands.every(b=>b.gap===0))
  const edited=run({english,...v,gate_Engineers_band1:1}).engineering.exam
  assert.deepEqual(edited.inputs,{})
  assert.deepEqual(edited.retained,v)
  assert.match(edited.issues.join(' '),/阅读/)
 }
}
for(const english of [text(scenarios[4],'2026-01-21'),text(scenarios[5],'2025-08-06'),normal[0]+' · '+normal[0],text(scenarios[0])+' · '+text(scenarios[1],'2025-06-01'),normal[0].replace('Reading 47',''),normal[0]+' · '+text(scenarios[0]),text(scenarios[3]).replace('C1 Advanced','C2 Proficiency')]){
 const report=engineerExam({...p,english})
 assert.deepEqual(report.inputs,{},english)
 assert(report.issues.length)
}
for(const [date,why] of [['2025-08-06','晚于递交日'],['2028-08-06','正好三年'],['2028-08-08','超过三年']]){
 const r=engineerExam({...p,gate_Engineers_submission:date})
 assert(r.issues.some(t=>t.includes(why)))
 assert(r.coverage.some(t=>!t.dates.length))
}
console.log('EA English 31 ×3 · 248 single reports, 2025-08-06/07 per-skill thresholds, 3-year limits, duplicates, version and provider conflicts passed')
