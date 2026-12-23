import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {profiles,relevance} from '../pr/relevance.js'

import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {stabilise} from '../pr/structure.js'
import {writeFileSync} from 'node:fs'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
import {buildFinder} from '../pr/search.js'
const search=buildFinder(all,index)
initialise(all,index,evidence)
import {local,overseas,specialties} from '../pr/dental-programs.js'
const [D,S]=['Dentist','Dental Specialist'].map(n=>all.find(x=>x.name===n))
assert.equal(D.codes['2013'],'252312')
assert.equal(S.codes['2013'],'252311')
const base={timing:'no',submission:'2026-01-01',award:'2010-05-01',photo:'2025-10-01',passport:'2029-01-01',good:'2025-10-01',received:'2025-12-01',ref1:'2025-01-01',ref2:'2025-02-01',author1:'boss',author2:'boss',recent:'worked',initialDate:'2016-01-01',writtenDate:'2018-06-01',result:'2018-07-01',practical:'2022-12-31',pass:'2023-02-01',specialty:'s2',specPath:'held'}
const profile=(v={})=>({authority:'ADC',...Object.fromEntries(Object.entries({...base,route:'exam',...v}).map(([k,w])=>['gate_ADC_'+k,String(w)]))})
const check=(v,x=D)=>evaluate(x,profile(v),evidence)[0].issues.join('\n')
const csv=[['code','route','basis','specialty','replays']]
function replay(x,v){
 const p=profile(v)
 const fields=rules(x,evidence)[0].fields.filter(f=>!f.when||f.when(p))
 for(const f of fields)if(!p[f.key]&&!f.optional)p[f.key]=f.values?Object.keys(f.values)[0]:f.date?'2025-01-01':f.unit?String(f.min):'yes'
 const r=evaluate(x,p,evidence)
 assert.deepEqual(r[0].issues,[],JSON.stringify([v,r[0].issues]))
 assert.deepEqual(r,evaluate(x,p,evidence));assert.deepEqual(r,evaluate(x,p,evidence))
 csv.push([x.codes['2013'],v.route,v.program||v.local||v.foreign||v.specPath||v.basis||'',v.specialty||'',3])
}
for(const x of [D,S]){
 for(const v of [{route:'exam'},{route:'direct',basis:'nz'},{route:'direct',basis:'ca'},{route:'renew',old:'2024-01-01'},{route:'copy',old:'2021-01-01'}])replay(x,v)
 for(const [i,row] of overseas.entries()){
  const year=+(row[4].match(/from (\d{4}) onwards/)?.[1]||2001)
  const o={route:'direct',basis:'list',foreign:'o'+i}
  replay(x,{...o,award:year+'-01-01'})
  if(year>2001)assert.match(check({...o,award:(year-1)+'-12-31'},x),/年起授予/)
 }
}
for(const [i,r] of local.entries()){
 const n=specialties.indexOf(r[8].replace('Dental Specialist in ',''))
 assert(n>=0)
 const date=new Date(r[4]+' UTC').toISOString().slice(0,10)
 const o={submission:'2029-01-01',photo:'2028-12-01',ref1:'2028-12-01',ref2:'2028-12-01',received:'2028-12-10',good:'2028-12-01'}
 if(!n)for(const x of [D,S])replay(x,{...o,route:'direct',basis:'au',local:'a'+i,award:date})
 else{
  replay(S,{...o,route:'exam',specPath:'local',program:'a'+i,specialty:'s'+n,specialDate:date})
  assert.match(check({specPath:'local',program:'a'+i,specialty:n===2?'s1':'s2'},S),/分科不符/)
 }
}
for(let i=1;i<=13;i++){
 const args={route:'exam',specialty:'s'+i,specialStart:'2012-01-01',specialDate:'2016-01-01'}
 replay(S,{...args,specPath:i===6?'college':'equiv'})
 if([7,10].includes(i))assert.match(check({...args,specPath:'nz'},S),/共同承认/)
 else replay(S,{...args,specPath:'nz'})
}
for(const [v,re] of [
 [{award:'2010-03-31',route:'direct',basis:'ca'},/2010-03-31/],
 [{duration:47},/尚差 1个月/],[{initialDate:'2015-12-31'},/实操时初评有效期/],
 [{initialDate:'2011-06-01'},/笔试时初评有效期/],
 [{practical:'2023-07-01',pass:'2023-09-01',newInitial:'2023-01-01'},/实操时笔试有效期/],
 [{ref1:'2024-12-31'},/推荐信 1 · 须/],[{author1:'peer'},/自雇/],[{author2:'teacher',teacher:'pending'},/超过两年/],
 [{good:'2025-09-30'},/提前送达/],[{photo:'2025-09-30'},/照片 · 须/],
 [{specPath:'college'},/仅对应/],[{specPath:'equiv',specialty:'s6'},/College 评审/],[{specPath:'equiv',advanced:49},/超出输入范围/],
 [{route:'copy',old:'2024-01-01'},/尚未到三周年/],[{route:'renew',old:'2023-01-01'},/已达三周年/]
])assert.match(check(v,S),re)
assert.doesNotMatch(check({initialDate:'2015-12-31',newInitial:'2022-06-01'}),/实操时初评有效期/)
for(let i=0;i<4;i++)assert.match(check({['grade'+i]:'pending'}),/未达 A/)
const study=`Academic Transcript
Bachelor of Dental Surgery
Completion date: 2010-05-01
DENT101 Anatomy 6 credits PASS
DENT102 Biochemistry 6 credits HD
DENT103 Physiology 6 credits PASS
DENT104 Pathology 6 credits PASS
DENT105 Endodontics 6 credits PASS
DENT106 Oral Surgery 6 credits PASS
DENT107 Orthodontics 6 credits HD
DENT108 Paediatric Dentistry 6 credits PASS
DENT109 Periodontology 6 credits PASS
DENT110 Pharmacology and Therapeutics 6 credits PASS
DENT111 Radiology 6 credits PASS
DENT112 Restorative Dentistry 6 credits PASS
DENT113 Orthodontics 6 credits FAIL`
for(const x of [D,S]){
 const sp=x===S,role=sp?'s2':'general'
 const jobs=`2014-01 - 2020-12 General Dentist in Australia paid 18 hours per week
Dental registration from: 2016-01-01
Dental registration until: 2020-12-31
2020-01 - 2025-12 ${sp?'Dental Specialist Orthodontist':'General Dentist'} in Australia paid 35 hours per week
牙醫註冊起始日：2020-01-01
牙醫註冊覆蓋至：2025-12-31`
 const doc=study+'\n'+jobs
 assert.deepEqual(search(doc,true).map(m=>m.row.name).sort(),sp?['Dental Specialist','Dentist']:['Dentist'])
 assert(search(doc+'\nDental Hygienist',true).some(m=>m.row.name==='Dental Hygienist'))
 const run=(g={},d={},body=jobs)=>{
  const good={relevant:'yes',proof:'yes',adEvidence:'yes',adLicence:'yes',...d}
  return analyse(x,profile({specPath:'equiv',...g}),prepare(study,body),{asOf:'2026-06',decisions:[{...good,adRole:'general'},{...good,adRole:role}]}).dental
 }
 const r=run()
 assert.deepEqual(r,run());assert.deepEqual(r,run())
 assert.equal(r.timeline.length,120,JSON.stringify(r.rows))
 assert.deepEqual(r.topics.map(t=>t.courses.length),Array(12).fill(1))
 assert.equal(r.inputs.gate_ADC_generalMonths,sp?60:undefined)
 assert.deepEqual([r.nominated,r.general,r.recent,r.paid],[sp?72:120,sp?60:120,60,72])
 for(const [i,m] of r.timeline.entries())assert.deepEqual(m,{month:new Date(Date.UTC(2016,i,1)).toISOString().slice(0,7),source:i<48?1:2,sources:i<48?[1]:i<60?[1,2]:[2],general:!sp||i<60,nominated:!sp||i>=48,paid:i>=48,recent:i>=60,conflict:false})
 assert.equal(run({submission:'2026-01-02'}).recent,59)
 assert.equal(run({},{adFrom:'2024-01-02'}).recent,23)
 assert.equal(run({},{adLicence:'no'}).timeline.length,0)
 assert.equal(run({},{region:'off'}).general,0)
 assert.equal(run({},{region:'off',adBoard:'yes'}).general,r.general)
 assert.equal(run({},{paid:'no'}).paid,0)
 assert.equal(run({},{paid:'no'}).timeline.length,120)
 const invalid={recent:'none',author1:'teacher'},dental=run(invalid)
 assert.equal(dental.conflicts.length,2)
 assert.deepEqual(evaluate(x,profile(invalid),evidence,{dental})[0].issues.slice(-2),dental.conflicts)
 assert.deepEqual(run({...invalid,route:'copy'}).conflicts,[])
 if(process.argv[2])for(const [k,v] of Object.entries({study,jobs}))writeFileSync(process.argv[2]+'/demo-adc-'+role+'-'+k+'.txt',v)
}
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-ADC.csv',csv.map(r=>r.join(',')).join('\n')+'\n')
console.log('ADC · '+(csv.length-1)+' variants × 3, 13 specialties, 12 subjects and 240 individual months passed')
