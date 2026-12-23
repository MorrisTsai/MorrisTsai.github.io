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
import {development,activities,sources,naatiFigures} from '../pr/naati.js'
const [T,I]=['Translator','Interpreter'].map(t=>all.find(x=>x.name===t))
const profile=o=>({authority:'NAATI',...Object.fromEntries(Object.entries({cert:'cert',timing:'no',start:'2024-01-01',end:'2026-12-31',submission:'2026-01-01',claim:'yes',...o}).map(([k,v])=>['gate_NAATI_'+k,String(v)]))})
const issues=(x,p)=>evaluate(x,profile(p),evidence)[0].issues.join('\n')
assert.equal(sources.length,19)
assert.match(issues(T,{end:'2025-12-31'}),/不在有效/)
assert.match(issues(I,{level:'ct'}),/目标或已获/)
assert.match(issues(T,{level:'cpi'}),/目标或已获/)
const csv=[['occupation','credential','path','activeFields','replays']]
for(const [k,levels] of Object.entries({ct:['ct'],cpi:['cpi','aus','deaf'],ci:['ci','cia'],special:['health','healthA','law','lawA'],conf:['conf','confA']})){
 const x=k==='ct'?T:I
 for(const level of levels)for(let path=1;path<=(['special','conf'].includes(k)?5:4);path++){
  const p=profile({cert:'plan',level,['path'+k]:path,lang:'ielts',award:'2023-01-01'})
  const fields=rules(x,evidence)[0].fields.filter(f=>!f.when||f.when(p))
  for(const f of fields)if(!p[f.key])p[f.key]=f.values?Object.keys(f.values)[0]:f.date?'2025-01-01':f.unit?String(f.max||100):'yes'
  const result=evaluate(x,p,evidence)
  assert.deepEqual(result,evaluate(x,p,evidence))
  assert.deepEqual(result,evaluate(x,p,evidence))
  assert.equal(result[0].issues.length,1,JSON.stringify([p,result[0].issues]))
  for(const f of fields.filter(f=>f.unit&&f.min>0)){
   assert.ok(evaluate(x,{...p,[f.key]:String(f.min-1)},evidence)[0].issues.length>1,f.key)
  }
  if(path===1){
   const y=k==='special'?2019:2022
   assert.match(issues(x,{cert:'plan',level,['path'+k]:path,award:y+'-12-31'}),/超过本路径/)
  }
  csv.push([x.name,level,path,fields.map(f=>f.key).join('|'),3])
 }
}
assert.equal(csv.length,55)
const bands={ct:[[0,0,6,6],[0,0,18,17],[0,0,3,3],[0,0,76,76]],cpi:[[6,6],[18,18],[3,3],[51,59]],ci:[[7,7,7,6],[22,25,24,21],[4,4,4,3],[76,76,76,59]],conf:[[7.5,7.5,7,6],[24,27,24,21],[0,4,4,3],[76,76,76,59]]}
for(const [level,tests] of Object.entries(bands))for(const [i,arr] of tests.entries()){
 const lang=['ielts','toefl','islpr','pte'][i],x=level==='ct'?T:I
 const p={cert:'plan',level,['path'+level]:2,lang}
 arr.forEach((s,j)=>p[lang+j+'Min'+String(s).replace('.','_')]=s)
 assert.doesNotMatch(issues(x,p),/[听说读写]（至少/)
 for(const [j,v] of arr.entries())if(v)assert.match(issues(x,{...p,[lang+j+'Min'+String(v).replace('.','_')]:v-1}),/[听说读写]（至少/)
}
const pd=(s,ct=true)=>development(s,'2024-01-01','2026-12-31','2026-10-01',ct)
const line=(k,q,id=1,d='2026-07-01')=>[d,k,q,id,'已核'].join(' | ')
const sample=[['A1',2],['B1',21],['B8',6],['C1',1],['D1',21]].map(([k,n],i)=>line(k,n,i)).join('\n')
assert.equal(pd(sample).total,120)
assert.deepEqual(pd(sample).sums,{A:10,B:60,C:20,D:30})
const list=[[2,10],[1,10],[1,10],[1,30],[4,10],[21,30],[5,20],[7,20],[3,40],[6,20],[3,10],[3,10],[6,30],[1,20],[1,10],[2,10],[1,20],[3,10],[3,10],[1,20],[1,10],[1,10],[1,10],[1,5],[1,10],[2,40],[1,20],[2,10],[30,10],[6,20],[1,10],[21,30],[50001,10],[5,20],[1,10],[2,10],[1,10],[1,20],[1,10],[1,10]]
assert.equal(Object.keys(activities).length,40)
for(const [i,k] of Object.keys(activities).entries()){
 const [q,n]=list[i],s=line(k,q)
 assert.equal(pd(s).total,n,k)
 assert.equal(pd(s+'\n'+s).total,0,k)
 assert.equal(pd(line(k,q,1,'2023-12-31')).total,0,k)
 assert.equal(pd(line(k,q,1,'2026-10-02')).total,0,k)
 assert.equal(pd(s.replace('已核','待核')).total,0,k)
}
for(const [k,q,n] of [['D2',50000,0],['D2',250001,25],['D3',4,0],['D7','term',10],['B1','cert',30],['B1',20,0],['C10','1000w',10],['C10','999w',0],['D1',20,0]])assert.equal(pd(line(k,q)).total,n)
assert.equal(pd(line('D2',251),false).total,15)
assert.equal(pd([1,2,3].map(i=>line('A2',1,i)).join('\n')).total,20)
assert.equal(pd(line('B5',6)+'\n'+line('B5',6,2,'2025-01-01')).total,20)
for(const [x,naRole,topic] of [[T,'ct','Translation'],[I,'ci','Interpreting']]){
 const study=`Academic Transcript
Advanced Diploma of ${topic}
LANG101 ${topic} Practice 6 credits PASS
LANG201 Professional Ethics 6 credits HD
LANG301 ${topic} Theory 6 credits FAIL`
 const jobs=`2014-01 - 2020-12 ${x.name} overseas employment paid 40 hours per week
Professional ${topic} in legal settings
2021-01 - 2025-12 ${x.name} in Australia paid 40 hours per week
Professional ${topic} in medical settings`
 const run=(p={},d={},body=jobs)=>{
  const yes={naRole,naMinimum:20,naShare:50,naContinuous:'yes',naCompany:'yes',naDates:'yes',naTasks:'yes',naSigner:'yes',naPay:'yes',relevant:'yes',proof:'yes',...d}
  return analyse(x,profile(p),prepare(study,body),{asOf:'2026-06',decisions:[yes,yes,yes]}).naati
 }
 const labelled=jobs.replaceAll('Professional ',topic+' duties: 50%\n'+topic+' minimum weekly hours: 20\nProfessional ')
 if(process.argv[2])writeFileSync(process.argv[2]+'/demo-naati-'+naRole+'-proof.txt',labelled)
 const inferred=run({},{naMinimum:undefined,naShare:undefined},labelled)
 assert.equal(inferred.timeline.length,120,JSON.stringify(inferred.rows))
 assert.equal(naatiFigures(topic+' duties: 60%;'+topic+' duties: 50%',naRole).conflict,true)
 assert.equal(naatiFigures(topic+' duties: 50%',naRole==='ci'?'ct':'ci').naShare,undefined)
 assert.equal(naatiFigures(topic+' average weekly hours: 20',naRole).naMinimum,undefined)
 assert.equal(naatiFigures('\u7b46\u8b6f\u6bcf\u9031\u6700\u4f4e\u5c0f\u6642\uff1a21','ct').naMinimum,21)
 const r=run()
 assert.equal(r.timeline.length,120,JSON.stringify(r.rows))
 assert.deepEqual(r,run());assert.deepEqual(r,run())
 assert.deepEqual(r.courses.map(c=>c.candidate),[true,true,false])
 for(const [i,m] of r.timeline.entries()){
  const source=i<60?1:2
  assert.deepEqual(m,{month:new Date(Date.UTC(2016,i,1)).toISOString().slice(0,7),source,sources:[source],hours:40,minimum:20,share:50,region:source===1?'off':'au'})
 }
 assert.deepEqual([r.au,r.off,r.domestic,r.overseas,r.points],[60,60,15,10,20])
 assert.equal(r.inputs.gate_NAATI_hours,20)
 assert.equal(run({submission:'2026-01-02'}).off,59)
 assert.equal(run({claim:'no'}).timeline.length,0)
 assert.equal(run({}, {},jobs.replace('2021-01','2020-01')).timeline.length,108)
 assert.equal(run({}, {},jobs.replace('2021-01','2020-01')).conflicts.length,12)
 assert.equal(run({}, {},jobs.replace('2021-01','2020-01').replace('overseas employment','in Australia')).timeline.length,120)
 for(const d of [{naMinimum:19.5},{naShare:49},{naRole:naRole==='ct'?'ci':'ct'},...['naContinuous','naCompany','naDates','naTasks','naSigner','naPay','relevant','proof'].map(k=>({[k]:'no'}))])assert.equal(run({},d).timeline.length,0,JSON.stringify(d))
 if(process.argv[2])for(const [k,v] of Object.entries({study,jobs}))writeFileSync(process.argv[2]+'/demo-naati-'+naRole+'-'+k+'.txt',v)
}
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-NAATI.csv',csv.map(r=>r.join(',')).join('\n')+'\n')
console.log('NAATI · 12 credentials, 54 paths x3, 40 PD categories, English bands and 240 individual months passed')
