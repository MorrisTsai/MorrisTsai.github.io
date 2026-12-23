import {buildFinder} from '../pr/search.js'
import {submittedRank,supportLines} from '../pr/submitted.js'
import {enrich} from '../pr/discover.js'
import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import assert from 'node:assert/strict'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
import {initialise} from '../pr/assessment-record.js'
initialise(rows,index,evidence)
const search=buildFinder(rows,index)
const rank=(study,...work)=>submittedRank(rows,search,evidence,{study,work},'2025-12')
const period='2023-01 - 2024-12 Assistant paid 38 hours per week\n'
const sample='AGR101 Agronomy 6 credits HD'
const farmer='Mixed Crop and Livestock Farmer'
const complete=period+'grew crops and raised livestock'
const first=rank(sample,complete)
assert.equal(first[0]?.row.name,farmer)
assert.match(supportLines(first[0]).join(' '),/AGR101.*grew crops/)
assert.deepEqual(rank(sample,complete),first)
assert(!rank(sample,period+'grew crops').some(m=>m.support?.pairs.length&&!m.support.gap))
assert.deepEqual(rank('',period+'Never grew crops'),[])
for(const t of ['never grew crops','未負責種植作物','reported to someone who grew crops','did not grow crops','raised livestock']){
 assert(!rank(sample,period+t).some(m=>m.support?.pairs.length),t)
}
assert(!rank(sample.replace('HD','F'),period+'grew crops').some(m=>m.support?.pairs.length))
assert(!rank('','never worked as a Software Engineer').length)
assert(!rank('','2022-01 - 2022-12 預計求職 Software Engineer').length)
assert(!rank('TOP101 Software Engineer 6 credits F').length)
assert(!rank(sample).some(m=>m.support?.pairs.length))
assert(!rank(sample,period.replace('38','19')+'grew crops').some(m=>m.support?.pairs.length))
assert(!rank(sample,period.replace('2024','2026')+'grew crops').some(m=>m.support?.pairs.length))
assert.equal(rank('Major: Marketing','2023-01 - 2024-12 Marketing Specialist')[0].support.degrees[0],'Marketing')
const outline=submittedRank(rows,search,evidence,{study:'AGR101 Introduction 6 credits HD',outlines:'Course outline: AGR101\nDescription: Agronomy',work:[complete]},'2025-12')
assert.equal(outline[0].support.pairs[0].type,'大纲')
assert.equal(rank(sample,period+'grew crops','2025-01 - 2025-12 Software Engineer')[0].row.name,'Software Engineer')
let topics=0
for(const row of rows){
 const align=evidence.pages[row.pages[0]?.slug]?.alignment
 for(const t of align?.topics||[]){
  for(const n of [0,-1]){
   const args=['TOP101 '+t.study.at(n)+' 6 credits HD',period+t.duty.at(n)+(row.name===farmer?' and raised livestock and grew crops':'')]
   const a=rank(...args)
   assert(a.some(m=>m.row===row&&m.support?.pairs.some(p=>p.label===t.label)),row.name+' '+args)
   assert.deepEqual(rank(...args),a)
   assert.deepEqual(rank(...args),a)
  }
  topics++
 }
}
console.log(topics,'topics with English and Chinese examples ×3 verified')
let checked=0,skipped=0
for(const row of rows){
 const sample='2022-01 - 2023-12 '+row.name+' paid 38 hours per week'
 const r=rank('',sample)
 if(!row.authorities.length||row.conflict){assert(!r.some(m=>m.row===row));skipped++;continue}
 assert.equal(r[0]?.row.name,row.name,row.name)
 assert.equal(r[0].career.months,24)
 const chinese=rank('',sample.replace(row.name,row.cn))
 assert.equal(chinese[0]?.row.name,row.name,row.cn)
 assert.equal(chinese[0].career.months,24)
 checked++
}
console.log(checked,skipped)


const target=rows.find(r=>r.name===farmer)
const request=work=>submittedRank(rows,search,evidence,{study:sample,work,targets:[target]},'2025-12').find(m=>m.row===target)
const part=request([period+'grew crops'])
assert.match(part.support.gap,/牲畜繁育/)
assert.match(supportLines(part).join(' '),/两方面/)
const split=request([period+'grew crops','2025-01 - 2025-12 Farm paid 20 h/week\nraised livestock'])
assert.match(split.support.gap,/不同工作段/)
assert(!request([complete]).support.gap)
const orth=rows.find(r=>r.name==='Orthoptist')
const negative=submittedRank(rows,search,evidence,{study:'Major: Optometry',targets:[orth]},'2025-12').find(m=>m.row===orth)
assert.match(supportLines(negative).join(' '),/排除项/)


import {suggestionPrompt} from '../pr/recommendation-signals.js'
import {clean} from '../pr/search.js'
const broad=['agricultural','livestock','health','medical','science','education','advertising','marketing','manufacturing','public','information','building','construction','research','communication','sales','clinical','human','transport','financial','hospital','community','care','security','training','primary school','information technology','nursing','registered nurse','aged care worker','nursing assistant','health assistant','computer science','bachelor of business administration','finance','public health','health science','本科 护理','護理','金融','教育','管理','工程','市場營銷','資訊科技']
for(const s of broad){
 const r=rank(s)
 assert.deepEqual(r.map(m=>m.row.name),[],s)
}
for(const [a,b] of [['Software','Engineer'],['Marketing','Specialist'],['financial','statements'],['aged','care'],['civil','engineer']]){
 assert.deepEqual(rank(a,b).map(m=>m.row.code),[],a+' + '+b)
}
for(const [query,code] of [
 ['software design','261313'],['general ledger','221111'],['marketing strategy','225113'],
 ['built dashboards','224114'],['critical care nursing','254415'],['tax returns','221113'],
 ['mental health nursing','254422'],['cost accounting','221112'],['paediatric nursing','254425'],
 ['aged care nurse','254412'],['postoperative nursing','254424'],['做账','221111'],['广告投放','225111'],
 ['写代码','261312'],['数据分析','224114'],['土木工程','233211']
])assert.equal(rank('',query)[0]?.row.code,code,query)
for(const [full,short] of [['Registered Nurse (Medical Practice)','Registered Nurse (Medical)'],['ICT Business Analyst','Business Analyst'],['Post Office Manager','Office Manager'],['Hotel Service Manager','Service Manager']]){
 const longJob='2023-01 - 2023-12 '+full
 const shortJob='2024-01 - 2024-12 '+short
 const nested=rank('',longJob)
 assert(!nested.some(m=>m.titles.includes(clean(short))),full)
 for(const docs of [[shortJob,longJob],[longJob,shortJob]]){
  const both=rank('',...docs)
  assert(both.some(m=>m.titles.includes(clean(short))&&m.career?.months===12),short)
  assert(both.some(m=>m.titles.includes(clean(full))&&m.career?.months===12),full)
 }
}
assert(search('health').length>0)
assert.equal(search('写代码').length,5)
assert.equal(search('').length,714)
assert.match(suggestionPrompt(clean('本科 護理')),/科室/)
assert.match(suggestionPrompt(clean('Bachelor of Computer Science')),/开发接口/)
assert.match(suggestionPrompt(clean('agricultural')),/牲畜/)
console.log(broad.length,'broad terms, cross-document boundaries, detailed duties, nested titles and independent search passed')


for(const text of ['TOP101 Software Engineer 6 credits\nF','TOP101 Software Engineer 6 credits F\nTOP101 Software Engineer 6 credits F','TOP101 Software Engineer 6 credits HD\nTOP101 Software Engineer 12 credits P','TOP101 Software Engineer 6 credits HD\nGrade: FAIL','TOP101 Software Engineer 6 credits\n未通過'])assert.deepEqual(rank(text),[],text)

const subjectRank=(study,outlines='',work=[])=>submittedRank(rows,search,evidence,{study,outlines,work},'2025-12')
const transcript=(...names)=>names.map((name,i)=>'UNI'+(i+101)+' '+name+' 6 credits HD').join('\n')
const choices=[
 ['Pathology Collector','Blood Collection','Medical Terminology','Infection Prevention'],
 ['Physiotherapist','Musculoskeletal Practice','Biomechanics'],
 ['Speech Pathologist','Dysphagia','Phonetics'],
 ['Quantity Surveyor','Construction Cost Estimating','Tendering Process'],
 ['Occupational Therapist','Occupational Therapy Practice','Human Anatomy'],
 ['Physicist','Medical Physics','Radiation Dosimetry'],
 ['Solicitor','Administrative Law','Contracts'],
 ['Barrister','Administrative Law','Contracts'],
 ['Accountant (General)','Financial Accounting','Business Law'],
 ['Taxation Accountant','Australian Taxation Law','Business Law'],
 ['External Auditor','Auditing and Assurance','Financial Accounting']
]
for(const [name,...names] of choices){
 const study=transcript(...names)
 const ranked=subjectRank(study)
 const record=ranked.find(m=>m.row.name===name)
 assert(record?.subjectSupport,name)
 assert.match(supportLines(record).join(' '),/UNI101/)
 assert.deepEqual(subjectRank(study),ranked)
 assert.deepEqual(subjectRank(study),ranked)
 const match=text=>subjectRank(text).find(m=>m.row.name===name)?.subjectSupport
 const [a,b]=study.split('\n')
 for(const text of [a,a+'\n'+a,a+'\n=== 文件分隔 ===\n'+b,a+'\n'+b.replace(' HD',' FAIL'),a+'\n'+b+'\n'+b.replace(' HD',' P')])assert(!match(text),name+' '+text)
}
const genericSubjects=subjectRank(transcript('Human Anatomy','Human Physiology','Clinical Placement'))
assert(!genericSubjects.some(m=>m.subjectSupport))
const outlineOnly=transcript('Foundation Studies','Clinical Skills')
const collector=text=>subjectRank(outlineOnly,text).find(m=>m.row.name==='Pathology Collector')?.subjectSupport
const list='Unit code: UNI101\nLearning outcomes: Blood Collection\nUnit code: UNI102\nMedical Terminology'
assert(collector(list))
assert(!collector(list.replace('Medical Terminology','Medical Terminology not covered')))
assert(!collector(list.replace('UNI102','UNI999')))
assert.equal(subjectRank(transcript('Blood Collection','Medical Terminology'),'', ['2022-01 - 2024-12 Software Engineer paid 38 hours per week'])[0].row.name,'Software Engineer')
console.log('11 course-only routes, 3 replays per route, isolated degrees, failed grades, rejected outlines and employment priority passed')

