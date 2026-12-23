import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
import {analyse,prepare,initialise} from '../pr/assessment-record.js'
initialise(all,index,evidence)
const keys=['survey','quantity','physio','physics','aopa','ot','speech','dietitian','veterinary','architecture','nuclear','flying','dental','pharmacy','naati','imaging','lab','psych','care','social','cwa','iml']
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {ruleVersion} from '../pr/rules.js'
import {submittedEvidence} from '../pr/submitted.js'
import {documentBreak} from '../pr/course-ledger.js'
const titles='Anatomy|Human Physiology|Biomechanics|Musculoskeletal Practice|Medical Physics|Clinical Placement|Quantum Mechanics|Treatment Planning|Radiation Dosimetry|Lower Limb Prosthetics|Spinal Orthotics|Activity Analysis|Occupational Therapy Practice|Phonetics|Dysphagia|Clinical Nutrition|Nutritional Biochemistry|Veterinary Surgery|Veterinary Anatomy|Architectural Design|Building Technology|Nuclear Medicine|Radiopharmacy|Air Law|Flight Planning|Periodontics|Dental Materials|Pharmacology|Pharmaceutics|Translation Practice|Simultaneous Interpreting|Intercultural Communication|Diagnostic Radiography|Radiation Therapy|Medical Imaging|Sonography|Haematology|Clinical Chemistry|Pathology Collection|Psychological Assessment|Developmental Psychology|Social Psychology|Early Childhood Development|Child Development|Social Work Practice|Community Development|Social Policy|Case Management|Business Administration|Corporate Governance|Marketing|Advertising|Public Relations|Human Resources|Engineering Management|Supply Chain Management|Procurement|Cadastral Surveying|Geodesy|Construction Cost Estimating|Tendering Process|Data Mining|Statistical Modelling|Machine Learning|Data Analytics|Statistics|Data Visualisation|Software Development|Mathematics|English Literature|Blood Collection|Infection Prevention|Specimen Handling'.split('|')
const asOf='2026-11'
const lines=titles.map((t,i)=>'TST'+(i+101)+' '+t+' 6 credits HD')
const study=lines.join('\n')
const parsed=prepare(study,'')
const output=[['版本','職業','機構','模組','直接線索學分','主題線索學分','去重合計','三次逐項比對','逐科主題（跨領域測試樣本）']]
const seen=new Set()
for(const x of all)for(const authority of x.authorities){
 const run=(data=parsed,courses={})=>analyse(x,{authority},data,{asOf,courses})
 const report=run()
 const k=keys.find(key=>report[key])||(report.dataStudy?'data':null)
 if(!k)continue
 seen.add(k)
 const rows=report.education.rows,subject=rows.filter(c=>c.subjects?.length)
 assert.equal(rows.length,titles.length)
 assert(subject.length,x.name)
 const s=report.education.summaries[0]
 const matches=submittedEvidence([x],{study,work:[]},asOf)[0].branches.find(b=>b.authority===authority).programs[0]
 const annotated=subject.map(c=>({code:c.code,labels:c.subjects,credit:c.credit}))
 assert.deepEqual(matches.subjects,annotated)
 for(let i=0;i<2;i++){
  const second=run()
  assert.deepEqual(second.education,report.education)
  assert.deepEqual(second[k==='data'?'dataStudy':k],report[k==='data'?'dataStudy':k])
 }
 const distinct=new Set([...matches.codes,...subject.map(c=>c.code)])
 assert.equal(matches.relevant,distinct.size*6)
 assert.equal(s.relevant,matches.relevant)
 assert.equal(s.subjectCredits,subject.length*6)
 assert.equal(s.directCredits,matches.codes.length*6)
 assert(s.relevant<=s.total)
 assert(!subject.some(c=>c.title==='English Literature'))
 const first=subject[0],sample=lines.find(line=>line.startsWith(first.code+' '))
 const target=(input,courses={},outline='')=>run(prepare(input,'',outline),courses).education
 const duplicated=target(sample+'\n'+sample)
 assert.equal(duplicated.summaries[0].relevant,6)
 for(const invalid of [target(sample.replace(' HD',' FAIL')),target(sample,{0:{related:'no'}}),target(sample,{},'Unit code: '+first.code+'\nTopics: not taught'),target(sample+'\n'+sample.replace(' HD',' P'))]){
  assert(!invalid.rows.some(c=>c.subjects?.length),authority)
  assert.equal(invalid.summaries[0].relevant,0,authority)
 }
 if(k!=='data'){
  const grouped=target(sample+'\n'+documentBreak+'\nABC111 English Literature 6 credits HD')
  assert.deepEqual(grouped.summaries.map(s=>s.relevant),[6,0],authority)
 }
 if(['psych','speech'].includes(k))assert(!subject.some(c=>c.title==='Diagnostic Radiography'))
 if(k==='naati')assert(!subject.some(c=>c.title==='Medical Physics'))
 if(k==='lab'){
  assert.equal(subject.some(c=>c.title==='Blood Collection'),x.name==='Pathology Collector')
  assert.equal(subject.some(c=>c.title==='Haematology'),x.name!=='Pathology Collector')
 }
 output.push([ruleVersion,x.name,authority,k,s.directCredits,s.subjectCredits,s.relevant,'逐欄一致',JSON.stringify(annotated)])
}
assert.equal(output.length,55)
assert.equal(seen.size,23)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-subjects.csv','\ufeff'+output.map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('54 pathways ×3, 23 modules, '+titles.length+' courses, manual exclusions, failed grades, retakes, conflicting outlines and grouped degrees passed')

