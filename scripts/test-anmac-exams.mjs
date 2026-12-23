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
import {nurseExam} from '../pr/anmac-exams.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const jobs=rows.filter(x=>x.authorities.includes('ANMAC'))
assert.equal(jobs.length,20)
const files=[2,1].map(i=>readFileSync(new URL('demo-anmac-oet-'+i+'.txt',import.meta.url),'utf8').trim())
const english=localDraft({normal:files,categories:['proof','proof'],local:[]},true).fields.english
const p={authority:'ANMAC',nurse:'other',english,gate_ANMAC_submitted:'2026-01-22'}
const demo=[
 ['IELTS Academic','ielts','7',[7,7,6.5,7]],
 ['PTE Academic','pte','66',[66,66,56,66]],
 ['Cambridge C1 Advanced','cam','185',[185,185,176,185]],
 ['Cambridge C2 Proficiency','cam2','185',[185,185,176,185]],
 ['TOEFL iBT','toefl','95',[24,24,24,23]]]
const pack=([name,key,total,v])=>name+' | 2025-11-12 | Total '+total+' | Listening '+v[0]+' | Reading '+v[1]+' | Writing '+v[2]+' | Speaking '+v[3]
for(const x of jobs){
 const run=opts=>analyse(x,{...p,...opts},prepare('',''),{asOf:'2026-08'})
 const a=run().nursing.exam
 assert.deepEqual(run().nursing.exam,a)
 assert.deepEqual(run().nursing.exam,a)
 assert.equal(run({nurse:'local'}).nursing.exam,null)
 assert.equal(a.inputs.gate_ANMAC_test1,'2025-08-12')
 assert.equal(a.inputs.gate_ANMAC_test2,'2026-01-21')
 assert.deepEqual(Object.values(a.rows[1].scores),['360','350','320','340'])
 assert.equal(Object.keys(a.inputs).length,12)
 assert.deepEqual(recommendInputs(run(),p),a.inputs)
 const test=extra=>evaluate(x,{...p,...a.inputs,...extra},evidence)[0].issues.join(' ')
 assert.doesNotMatch(test({}),/低于合并|未达到|总分|分值无效|考试须在|表单与材料/)
 assert.match(test({gate_ANMAC_score10:290}),/低于合并底线 300/)
 assert.match(test({gate_ANMAC_score13:340}),/口语未达到 350/)
 assert.match(test({gate_ANMAC_score12:315}),/分值无效/)
 assert.match(test({gate_ANMAC_submitted:'2027-08-12'}),/未满两年/)
 assert.match(test({gate_ANMAC_test2:'2026-08-13'}),/不超过 12 个月/)
 const changed=run({...a.inputs,gate_ANMAC_score21:'290'}).nursing.exam
 assert.deepEqual(changed.inputs,{})
 assert.deepEqual(changed.retained,a.inputs)
 assert.deepEqual(run({...a.inputs,gate_ANMAC_language:'ielts'}).nursing.exam.retained,{})
 assert.match(test({gate_ANMAC_score11:350}),/表单与材料不一致/)
 for(const row of demo){
  const english=pack(row),exam=run({english}).nursing.exam
  assert.equal(exam.inputs.gate_ANMAC_language,row[1])
  assert.equal(exam.inputs.gate_ANMAC_overall1,row[2])
  assert.deepEqual(exam.issues,[])
  const result=evaluate(x,{...p,english,...exam.inputs},evidence)[0]
  assert.doesNotMatch(result.issues.join(' '),/低于合并|未达到|总分|分值无效|考试须在|表单与材料/)
 }
}
for(const input of [
 english+' · '+files[1],files[0]+' · '+files[0],files[0]+' · '+pack(demo[0]),
 english.replace('Reading 350','Reading 355'),english.replace('Reading 350',''),english.replace('2026-01-21','01/02/2026'),
 pack(demo[4]).replace('2025-11-12','2026-01-21'),pack(demo[2]).replace('Writing 176','Writing 215'),
 pack(demo[0]).replace('Total 7',''),pack(demo[1]).replace('Writing 56','Writing 55.5')]){
 const r=nurseExam({...p,english:input})
 assert.deepEqual(r.inputs,{},input)
 assert(r.issues.length)
}
assert.equal(nurseExam({...p,gate_ANMAC_sittings:'one'}).issues.length,1)
console.log('ANMAC · 20 ×3 · reverse-order OET files, 12 confirmed fields, scores, 5 single report formats, dates, duplicates, missing data and conflicting forms passed')
