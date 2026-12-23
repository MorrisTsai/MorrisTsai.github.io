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
import {programs,percentages} from '../pr/imaging.js'
import {radiation,sonography} from '../pr/imaging-programs.js'
const occupations=all.filter(x=>x.authorities.includes('ASMIRT'))
assert.equal(occupations.length,3)
const profile=o=>({authority:'ASMIRT',...Object.fromEntries(Object.entries({submission:'2026-01-01',award:'2015-12-31',route:'over',...o}).map(([k,v])=>['gate_ASMIRT_'+k,String(v)]))})
const records=[['code','route','months','fiveYears','threeYears','fte','replays']]
const [D,T,U]=['251211','251212','251214'].map(code=>occupations.find(x=>x.codes['2013']===code))
const fixtures=[
 [D,'D','Diagnostic Radiographer','Radiography','CT 30%, radiography 70%'],
 [T,'T','Radiation Therapist','Radiation Therapy','planning 30%, delivery 70%'],
 [U,'U','Sonographer','Ultrasound','cardiac 30%, vascular 70%']
]
for(const [x,imRole,title,topic,split] of fixtures){
 const study=`Academic Transcript
Bachelor of Medical Radiation Science
Course Code: IBRS
RADI101 Anatomy 6 credits HD
RADI202 ${topic} 6 credits PASS
RADI303 ${topic} 6 credits FAIL`
 const jobs=`2014-01 - 2025-12 ${title} in Australia paid 18 hours per week
Modalities: ${split}
2025-01 - 2025-12 ${title} in Australia paid 36 hours per week
Modalities: ${split}
CPD Year 1: 20 hours
CPD Year 2: 21 hours
CPD Year 3: 19 hours`
 if(x===D&&process.argv[2]?.endsWith("RewardSchool-ASMIRT.csv"))for(const [k,v] of Object.entries({study,jobs}))writeFileSync(process.argv[2].replace(/RewardSchool-ASMIRT.csv$/,'demo-asmirt-'+k+'.txt'),v)
 const run=(g={},d={},body=jobs)=>{
  const good={base:36,imRole,imLetter:'yes',imBasis:'yes',imPay:'yes',imOrigin:'yes',paid:'yes',relevant:'yes',proof:'yes',...d}
  return analyse(x,profile(g),prepare(study,body),{asOf:'2026-06',decisions:[good,good]}).imaging
 }
 for(const route of x===U?['over']:['over','nz','au','renew']){
  const r=run({route})
  assert.deepEqual(run({route}),r)
  assert.deepEqual(run({route}),r)
  assert.equal(r.timeline.length,route==='au'?0:120,JSON.stringify(r.rows))
  for(const [i,m] of r.timeline.entries()){
   const month=new Date(Date.UTC(2016,i,1)).toISOString().slice(0,7)
   assert.deepEqual(m,{month,source:i<108?1:2,sources:i<108?[1]:[1,2],hours:i<108?18:36,fraction:i<108?0.5:1,five:i>=60,three:i>=84})
  }
  assert.equal(r.fte,route==='au'?0:route==='nz'?66:36)
  assert.deepEqual(r.courses.map(c=>c.candidate),[true,true,false])
  assert.deepEqual(r.cpd.map(c=>c.values),[[20],[21],[19]])
  if(route==='over')assert.equal(r.inputs.gate_ASMIRT_five,x===U?undefined:60)
  records.push([x.codes['2013'],route,r.timeline.length,r.count,r.lastThree,r.fte,3])
 }
 assert.equal(run({submission:'2026-01-02'}).count,59)
 assert.equal(run({award:'2024-01-15'}).count,23)
 for(const d of [{imRole:'other'},{base:''},{imBasis:''},{proof:'no'},{imPay:'no'},{imLetter:'no'},{imSplit:'other 100%'},{imSplit:'CT 20%, planning 40%, cardiac 40%'}])assert.equal(run({},d).count,0)
 assert.equal(run({}, {},jobs+'\nCPD Year 1: 20 hours').inputs.gate_ASMIRT_cpd1,undefined)
 assert.equal(run({route:'nz'},{imOrigin:''}).timeline.length,0)
}
assert.deepEqual(percentages('CT 30%, 放射摄影 70%'),{CT:30,radiography:70})
for(const v of ['CT -30%, MRI 130%','CT 40%, ct 60%','CT 90%','unknown 100%','CT 20% + MRI 80%'])assert.equal(percentages(v),null)
const check=(v,x=D)=>evaluate(x,profile(v),evidence)[0]
const errors=(v,x)=>check(v,x).issues.join(' ')
assert.match(errors({five:24,award:'2024-01-01'}),/超过毕业/)
assert.match(errors({five:23}),/近五年/)
assert.doesNotMatch(errors({five:24}),/近五年/)
assert.doesNotMatch(errors({},U),/近五年/)
assert.match(errors({route:'nz',origin:11}),/原执业地/)
assert.match(errors({route:'au',spp:'temp',registration:'general'}),/SPP/)
assert.match(errors({route:'au',english:'pte'}),/未列/)
assert.match(errors({route:'over',english:'ielts',testDate:'2023-12-31'}),/超过两年/)
assert.doesNotMatch(errors({route:'over',english:'ielts',testDate:'2024-01-01'}),/超过两年/)
assert.match(errors({cpd1:19,cpd2:21,cpd3:20}),/CPD/)
for(const n of [65,66,67]){
 const v={english:'pte',pte0:66,pte1:n,pte2:67,pte3:67,pte4:67}
 assert.equal(errors({...v,route:'nz'}).includes('严格高于'),n<=66)
 assert.doesNotMatch(errors(v),/严格高于/)
}
for(const [i,[s,t,r,c]] of radiation.entries())for(const role of ['D','T'])for(const nz of [true,false]){
 assert.equal(Object.hasOwn(programs(role,nz),'r'+i),r.includes(role)&&nz===[25,32].includes(i))
}
for(const [i,row] of sonography.entries()){
 const v={registry:'local',asar:'s'+i,first:'2007-01-01',clinical:100,outside:40}
 const result=check(v,U)
 assert.match(result.details.join(' '),/达到 40%/)
 assert.equal(result.details.join(' ').includes('间断期'),[42,44].includes(i))
 assert.deepEqual(result.issues,check({registry:'skip'},U).issues)
}
assert.equal(records.length,10)
if(process.argv[2])writeFileSync(process.argv[2],records.map(r=>r.join(',')).join('\n')+'\n')
console.log('ASMIRT · 9 routes × 3, 42 Ahpra + 46 ASAR, CPD, English, documents and monthly checks passed')
