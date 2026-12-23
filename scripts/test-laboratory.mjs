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
initialise(all,index,evidence)
import {labTopics,labPrograms,labChecks,labSources} from '../pr/laboratory.js'
const study=`Academic Transcript
Bachelor of Medical Laboratory Science
Course Code: WMLSC1
CHEM101 Chemistry 6 credits HD
STAT102 Statistics 6 credits PASS
PATH204 Histopathology 6 credits FAIL
PATH208 Chemical Pathology 6 credits HD
PATH301 Advanced Haematology 6 credits HD
PATH302 Advanced Haematology 6 credits PASS
PATH305 Advanced Transfusion Science 6 credits HD`,jobs=`2014-01 - 2025-12 Medical Laboratory Scientist in Australia paid 17.5 hours per week
Clinical chemistry and diagnostic laboratory reporting
2025-01 - 2025-12 Medical Laboratory Scientist in Australia paid 35 hours per week`
const roles=Object.fromEntries(all.filter(v=>v.authorities.includes('AIMS')).map(x=>[x.codes['2013'],x]))
const gates=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>['gate_AIMS_'+k,String(v)]))
const profile=o=>({authority:'AIMS',...gates({submission:'2026-01-01',award:'2015-12-31',post:'phd',...o})})
const issues=(o,c='234611')=>evaluate(roles[c],profile(o),evidence)[0].issues.join('\n')
const cases=[['234611','acc','scientist'],['234611','science','scientist'],['234611','special','scientist'],['234611','ivfPG','ivf'],['234611','ivfExam','ivf'],['311213','diploma','tech'],['311213','nz','tech'],['311216','local','collector'],['311216','equivalent','collector']]
const report=([c,route,labType],g={},d={},body=jobs)=>{
 const good={labType,labIncome:'yes',labLetter:'yes',labBasis:'yes',labPay:'bank',labCount:2,paid:'yes',relevant:'yes',proof:'yes',...d}
 return analyse(roles[c],profile({route,claim:'yes',...g}),prepare(study,body),{asOf:'2026-06',decisions:[good,good]}).lab
}
const records=[['code','route','verifiedTotal','fiveYears','tenYears','first','last','monthlyChecks','replays']]
assert.equal(labPrograms.length,101)
assert.equal(Object.keys(labSources).length,6)
for(const x of Object.values(roles)){
 const f=rules(x,evidence)[0].fields
 assert.equal(f.length,new Set(f.map(v=>v.key)).size)
 assert.deepEqual(Object.keys(f.find(f=>f.key==='gate_AIMS_route').values),cases.filter(([c])=>c===x.codes['2013']).map(r=>r[1]))
}
for(const v of labPrograms){
 assert.ok(v.school&&v.title&&v.from<=v.to)
 const raw=(date,extra={})=>{
  const p=profile({route:'acc',program:v.key,award:date,enrol:v.from,rmit:'yes',submission:'2039-01-01',...extra})
  const out=[]
  labChecks(roles['234611'],p,k=>p['gate_AIMS_'+k],out,[])
  return out.join('\n')
 }
 for(const d of [v.from,v.to])assert.equal(raw(d),'',v.label)
 const prior=new Date(Date.parse(v.from)-86400000).toISOString().slice(0,10)
 if(v.i!==47)assert.match(raw(prior),/早于认可/)
 if([71,99].includes(v.i)){
  assert.match(raw('2019-12-31',{enrol:'2017-01-01'}),/入学日/)
  assert.equal(raw('2019-12-31'),'')
  assert.match(raw('2020-01-01'),/过渡认可/)
 }
 if(v.i===47){assert.equal(raw('2018-01-01'),'');assert.match(raw('2025-01-01'),/过渡认可/)}
 if(v.i===10)assert.match(raw('2032-01-01'),/过渡认可/)
}
for(const row of cases){
 const [c,route,role]=row,one=report(row)
 for(let i=0;i<2;i++)assert.deepEqual(report(row),one)
 assert.equal(one.total,66)
 assert.equal(one.recent,36)
 assert.equal(one.decade,66)
 assert.equal(one.timeline.length,120)
 for(let i=0;i<120;i++){
  const month=new Date(Date.UTC(2016,i,1)).toISOString().slice(0,7)
  const full=i>=108
  assert.deepEqual(one.timeline[i],{month,source:full?2:1,sources:full?[1,2]:[1],hours:full?35:17.5,fraction:full?1:0.5,recent:i>=60,decade:true})
 }
 const moved=report(row,{submission:'2026-01-02'})
 assert.equal(moved.recent,35.5)
 assert.equal(moved.decade,65.5)
 for(const k of ['labType','labIncome','labLetter','labBasis','labPay','labCount','proof','paid','relevant'])assert.equal(report(row,{},{[k]:k==='labCount'?1:'no'}).total,0,k)
 const double=report(row,{},{hours:35})
 assert.equal(double.conflicts.length,12)
 assert.equal(double.total,108)
 assert.equal(report(row,{},{hours:35,labOverlap:'yes'}).total,120)
 assert.equal(report(row,{},{labPay:'self',labCount:1}).total,0)
 assert.equal(report(row,{award:''}).total,0)
 assert.equal(report(row,{submission:''}).total,0)
 if(['nz','acc'].includes(route))assert.equal(report(row,{claim:'skip'}).total,0)
 if(route==='special')assert.equal(report(row,{post:'master'}).total,0)
 const targets={science:{all:66,recent:36},special:{all:66,recent:36},ivfPG:{all:66},ivfExam:{ivfRecent:36},diploma:{tech:36},local:{collection:36},equivalent:{collection:36}}
 assert.deepEqual(one.inputs,Object.fromEntries(Object.entries(targets[route]||{}).map(([k,v])=>['gate_AIMS_'+k,v])))
 records.push([c,route,one.total,one.recent,one.decade,one.timeline[0].month,one.timeline.at(-1).month,one.timeline.length,3])
}
const science=report(cases[1])
assert.equal(science.courses.find(v=>v.code==='PATH204').candidate,false)
assert.equal(science.courses.filter(v=>v.advanced&&v.candidate).length,3)
const advanced=science.topics.filter(v=>v.key==='discipline4')
assert.equal(advanced.length,1)
const signature={discipline4:advanced[0].signature}
const verified=structuredClone(science)
labTopics(verified,signature)
assert.equal(verified.inputs.gate_AIMS_discipline4,'advanced')
const different=structuredClone(science)
different.courses.find(v=>v.code==='PATH301').candidate=false
labTopics(different,signature)
assert.equal(different.inputs.gate_AIMS_discipline4,undefined)
assert.ok(science.matches.includes('a10'))
assert.equal(report(cases[1],{}, {},'2025-01-03 - 2025-12-27 Medical Laboratory Scientist paid 35 hours per week').total,10)
assert.match(issues({route:'acc',program:'a57',rmit:'no'}),/BP147P12A/)
assert.match(issues({route:'science',discipline0:'advanced',discipline4:'advanced'}),/进阶领域尚差 1/)
assert.doesNotMatch(issues({route:'science',discipline7:'advanced',discipline4:'advanced'}),/进阶领域尚差/)
assert.match(issues({route:'special',post:'master'}),/博士后/)
assert.match(issues({route:'nz',mscExpiry:'2025-12-31'},'311213'),/已过期/)
assert.match(issues({route:'local',aidEnd:'2025-12-31'},'311216'),/急救证明已过期/)
assert.match(issues({route:'equivalent',...Object.fromEntries(Array.from({length:14},(_,i)=>['aidTopic'+i,i<7?'covered':'absent'])),stage:'scores',percent:49},'311216'),/至少 8 项/)
assert.doesNotMatch(issues({route:'local',...Object.fromEntries(Array.from({length:14},(_,i)=>['aidTopic'+i,i<8?'covered':'absent']))},'311216'),/至少 8 项/)
const score=(route,values)=>issues({route,stage:'scores',...Object.fromEntries(values.map((v,i)=>[route+i,v]))})
const passing=[7,15,8,15,7,13,10]
assert.doesNotMatch(score('science',passing),/未达 50|总正确题数|至少一项/)
for(const i of [0,1,3,5,6]){
 const a=[14,30,16,30,14,26,20];a[i]=passing[i]-1
 assert.match(score('science',a),/未达 50/)
}
assert.match(score('science',[14,30,7,30,6,26,20]),/至少一项/)
assert.match(score('science',[7,15,8,15,6,13,10]),/总正确题数/)
assert.doesNotMatch(score('ivfExam',[10,10,13,15]),/总正确题数|第四部分/)
assert.match(score('ivfExam',[16,20,20,14]),/第四部分/)
assert.match(score('ivfExam',[10,10,12,15]),/总正确题数/)
assert.match(issues({route:'special',stage:'scores',percent:49.9}),/考试总成绩 尚差/)
for(const [test,old,now] of [['ielts',[7,7,7,7],[7,7,7,7]],['pte',[65,65,65,65],[58,59,69,76]],['toefl',[24,24,27,23],[22,22,26,24]],['c1',[185,185,185,185],[175,179,193,194]],['oet',null,[350,360,380,360]]]){
 for(const [date,limits] of [['2025-08-06',old],['2025-08-07',now]]){
  if(!limits)continue
  const good={date,test,submission:'2026-06-01',...Object.fromEntries(limits.map((n,i)=>[test+i,n]))}
  assert.doesNotMatch(issues(good),/(听力|阅读|写作|口语) 至少/)
  for(let i=0;i<4;i++){
   const step=test==='oet'?10:test==='ielts'?0.5:1
   assert.match(issues({...good,[test+i]:limits[i]-step}),/(听力|阅读|写作|口语) 至少/)
   assert.match(issues({...good,[test+i]:limits[i]-step/2}),/数值无效/)
   if(test==='oet')assert.match(issues({...good,[test+i]:limits[i]-1}),/分值无效/)
  }
 }
}
assert.match(issues({test:'oet',date:'2025-08-06',grade0:'pending'}),/低于 B/)
assert.match(issues({date:'2024-05-04',test:'toefl'}),/不在内政部/)
assert.match(issues({date:'2023-03-11',submission:'2026-03-12',single:'no'}),/三年内/)
if(process.argv[2])writeFileSync(process.argv[2],records.map(r=>r.join(',')).join('\n')+'\n')
console.log('AIMS',ruleVersion,'9 routes, 101 programs, 1080 monthly checks, 5 English tests and 4 exam branches passed')
for(const [c,route] of cases){
 const x=roles[c]
 const p=profile({route,claim:'skip',award:'2024-01-01',submission:'2026-05-01',program:'a57',test:'ielts',date:'2026-04-01',photo:'2026-01-01',source:'au',stage:'passed',stageOne:'2026-06-01',check:'2026-08-01',aidDate:'2025-06-01',aidEnd:'2027-06-01',mscExpiry:'2027-01-01',timing:'no',post:'phd',science:'standard',discipline1:'advanced',discipline2:'advanced',discipline0:'basic',all:24,recent:12})
 for(const f of rules(x,evidence)[0].fields){
  if(f.branchOnly||f.when&&!f.when(p)||p[f.key]!=null)continue
  p[f.key]=f.values?Object.keys(f.values)[0]:f.date?'2026-01-01':f.unit?String(f.key.startsWith('gate_AIMS_ielts')?7:f.min??0):'yes'
 }
 const gaps=evaluate(x,p,evidence)[0].issues
 assert.deepEqual(gaps,[],route)
 for(const k of ['single','registration','testamur','scan']){
  assert.ok(evaluate(x,{...p,...gates({[k]:'no'})},evidence)[0].issues.length,route+k)
 }
}
