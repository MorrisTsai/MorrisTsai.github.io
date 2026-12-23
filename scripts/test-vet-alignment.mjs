import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {ruleVersion} from '../pr/rules.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const covered=rows.filter(x=>x.pages.some(p=>evidence.pages[p.slug].alignment))
assert.equal(covered.length,37)
const out=[['版本','職業','代碼','ANZSCO 版本','官方原詞','核對方向','課程搜尋詞（本地）','工作搜尋詞（本地）','來源','來源檔 SHA256']]
let trials=0
for(const job of covered){
 const ref=evidence.pages[job.pages[0].slug].alignment
 const p={authority:job.authorities.find(a=>a.startsWith('VETASSESS'))}
 const proof={proof:'yes',relevant:'yes',vetEligible:'yes',region:'au'}
 const run=(study,duty,opts={},outline='')=>{
  const docs=prepare(study,'2022-01 - 2022-12 '+job.name+' paid 20 h/week\n'+duty,outline)
  return analyse(job,p,docs,{asOf:'2024-12',qualification:'2021-01',decisions:[proof],...opts})
 }
 for(const [idx,t] of ref.topics.entries()){
  const result=r=>r.vet.study.alignment.rows[idx]
  const term=t.study[0],work=t.duty[0],line='TOP101 '+term+' 6 credits HD'
  const first=run(line,work)
  const label=job.name+' '+t.label
  assert(result(first).paired,label)
  for(let i=1;i<3;i++){
   const copy=run(line,work)
   assert.deepEqual([copy.vet,copy.offsets,copy.periods],[first.vet,first.offsets,first.periods],label)
  }
  assert.equal(recommendInputs(first,p).field,undefined)
  assert.deepEqual(first.periods,run('',work).periods,label)
  for(const s of t.study){assert(result(run('Major: '+s,work)).paired,label+' '+s);trials++}
  for(const w of t.duty){assert(result(run(line,w)).paired,label+' '+w);trials++}
  for(const no of ['Not responsible for ','Never ','未負責','未负责'])assert(!result(run(line,no+work)).paired,label)
  for(const no of ['Minor: ','Not ','辅修: '])assert(!result(run(no+term,work)).paired,label)
  assert(!result(run(line.replace(' HD',' F'),work)).paired)
  assert(!result(run(line,'')).paired)
  assert(!result(run(line,work,{decisions:[{...proof,relevant:'no'}]})).paired)
  assert(!result(run(line,work,{decisions:[{...proof,hours:19}]})).paired)
  assert(!result(run(line,work,{decisions:[{...proof,vetScope:'close'}]})).paired)
  const outline='Course outline: TOP101\nDescription: '+term
  assert(result(run('TOP101 Special Topics 6 credits HD',work,{},outline)).paired,label)
  assert(!result(run('TOP101 Special Topics 6 credits HD',work,{courses:{0:{outline:'ignore'}}},outline)).paired)
  assert(!result(run('TOP101 Special Topics 6 credits HD',work,{},outline.replace('TOP101','TOP102'))).paired)
  out.push([ruleVersion,job.name,ref.code,ref.edition,t.source,t.label,t.study.join(' ｜ '),t.duty.join(' ｜ '),ref.url,ref.sha256])
 }
 if(job.name==='Mixed Crop and Livestock Farmer'){
  const mixed=run('Major: Agronomy','raised livestock')
  assert(mixed.vet.study.alignment.rows.every(r=>!r.paired))
  const both=run('Major: Agronomy','raised livestock\n2023-01 - 2023-12 Farm paid 20 h/week\ngrew crops',{decisions:[proof,proof]})
  assert.deepEqual(both.vet.study.alignment.rows.map(r=>r.work.map(w=>w.job)),[[2],[1]])
 }
}
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+out.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('VETASSESS duties',covered.length,'roles',out.length-1,'topics ×3',trials,'terms and negative cases')


import {courses} from '../pr/course-ledger.js'
for(const [line,title,expected] of [
 ['Stage Effects 6 credits HD','Stage Effects',6],
 ['Selected Projects 10 ECTS HD','Selected Projects',10],
 ['Special Effects ECTS: 5 HD','Special Effects',5],
 ['Credit Risk 6 credit points HD','Credit Risk',6],
 ['Credit Risk\n6 credits HD','Credit Risk',6],
 ['Digital Projects 6學分 HD','Digital Projects',6],
 ['Applied Projects 6 HD','Applied Projects',null]
]){
 const parsed=courses('AAA100 '+line).rows[0]
 assert.deepEqual([parsed.title,parsed.credit],[title,expected])
}

