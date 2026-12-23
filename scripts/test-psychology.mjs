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
import {psychPlacements,psychSources} from '../pr/psychology.js'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const jobs=`2014-01 - 2025-12 Clinical Psychologist in Australia paid 20 hours per week
Psychological assessment, case formulation and intervention
2025-01 - 2025-12 Clinical Psychologist in Australia paid 30 hours per week`,study=`Academic Transcript
Master of Clinical Psychology
PSYC101 Social Psychology 6 credits HD
PSYC102 Clinical Assessment 6 credits HD
PSYC103 Research Methods 6 credits FAIL
PSYC104 Clinical Psychology 6 credits HD
Placement 1: 180 hours, direct client 70 hours, supervision 24 hours, individual 12 hours
Placement 2: 820 hours, direct client 330 hours, supervision 55 hours, individual 28 hours`
const roles=all.filter(x=>x.authorities.includes('APS'))
assert.deepEqual(roles.map(v=>v.codes['2013']),['272311','272312','272313','272399'])
const gates=fields=>Object.fromEntries(Object.entries(fields).map(([k,v])=>['gate_APS_'+k,String(v)]))
const base={authority:'APS',psych:'degree',...gates({sequence:'professional',request:'2026-01-01',submission:'2025-12-31',highest:'2022-12-31',researchOnly:'yes'})}
const issues=(x,v,o={})=>evaluate(x,{...base,...gates(v),...o},evidence)[0].issues.join('\n')
const run=(x,type,region,props={},v={},body=jobs,s=study)=>{
 const d={relevant:'yes',paid:'yes',proof:'yes',psyType:type,psyProof:'yes',region,...props}
 return analyse(x,{...base,...gates({work:type,...v})},prepare(s,body),{asOf:'2026-06',decisions:[d,d]}).psych
}
const rows=[['code','route','minimum','actual','first','last','monthlyAssertions','replays']]
for(const x of roles){
 const c=x.codes['2013']
 assert.equal(issues(x,{endorsement:'none'}).includes('请改核 272399'),c!=='272399')
 assert.doesNotMatch(issues(x,{endorsement:'match',verified:'yes'}),/必须有对应/)
 assert.match(issues(x,{sequence:'phd',foundation:'2.5'}),/全职等值学年 尚差/)
 assert.match(issues(x,{general:'no'},{psych:'reg'}),/AHPRA 无条件一般注册/)
 assert.match(issues(x,{sequence:'phd',thesis:'none'}),/PhD 须核对/)
 assert.match(issues(x,{language:'education',country:'sa',submission:'2026-08-01'}),/2026-08-01 起/)
 assert.match(issues(x,{language:'education',country:'sa',submission:'2026-07-31'}),/历史申请/)
 for(const [type,region,m] of [['au','au',12],['off','off',36],['free','off',36],['academicAU','au',12],['academicOff','off',36]]){
  const one=run(x,type,region),n=type==='free'?36:120
  for(let k=0;k<2;k++)assert.deepEqual(run(x,type,region),one)
  assert.equal(one.timeline.length,n)
  assert.equal(one.inputs['gate_APS_'+type],n)
  for(let j=0;j<n;j++){
   const month=new Date(Date.UTC(2026,j-n,1)).toISOString().slice(0,7)
   assert.deepEqual(one.timeline[j],{month,source:1,sources:j>=n-12?[1,2]:[1],region,hours:20})
  }
  assert.equal(run(x,type,region==='au'?'off':'au').timeline.length,0)
  for(const prop of ['proof','relevant','paid','psyType','psyProof','hours'])assert.equal(run(x,type,region,{[prop]:prop==='hours'?19.9:'no'}).timeline.length,0,prop)
  assert.equal(run(x,type,region,{}, {request:'2026-01-02'}).timeline.length,type==='free'?36:119)
  if(type.startsWith('academic'))assert.equal(run(x,type,region,{}, {researchOnly:'no'}).timeline.length,0)
  assert.match(issues(x,{work:type,[type]:m-1}),/合资格月数 尚差 1/)
  assert.doesNotMatch(issues(x,{work:type,[type]:m}),/合资格月数 尚差/)
  assert.equal(one.inputs.gate_APS_total,1000)
  assert.equal(one.inputs.gate_APS_client,400)
  assert.equal(one.inputs.gate_APS_supervision,79)
  assert.equal(one.inputs.gate_APS_individual,40)
  assert.equal(one.missing.length+new Set(one.courses.filter(v=>v.candidate).flatMap(v=>v.matches)).size,44)
  assert.deepEqual(one.courses.find(v=>v.code==='PSYC104').hints,['272311'])
  assert.equal(one.courses.find(v=>v.code==='PSYC103').candidate,false)
  assert.deepEqual(one.rows[0].hints,['272311'])
  rows.push([c,type,m,n,one.timeline[0].month,one.timeline.at(-1).month,n,3])
 }
}
const x=roles[0]
assert.equal(run(x,'skip','au').timeline.length,0)
assert.equal(run(x,'free','off',{}, {highest:''}).timeline.length,0)
assert.equal(run(x,'au','au',{}, {},'2025-01-12 - 2025-12-23 Clinical Psychologist paid 20 hours per week').timeline.length,10)
const placements=study.split('\n').slice(-2)
for(const input of [placements[1],...['failed',' per week'].map(s=>placements[0]+s),placements[0].replace('12 hours','25 hours'),placements.join('\n')+'\n'+placements[0]])assert.deepEqual(psychPlacements(input).inputs,{})
assert.equal(psychPlacements(placements[0].replace('24 hours','23 hours')).rows[0].reasons.length,1)
for(const [test,overall,target,floor,step] of [['ielts',7,[7,7,6.5,7],[6.5,6.5,6.5,6.5],0.5],['pte',63,[58,59,60,76],[53,54,60,66],1]]){
 const a=test+1,b=test+2
 const o={language:test,sittings:'two',submission:'2026-01-01',[a+'date']:'2024-01-01',[b+'date']:'2024-07-01',[a+'overall']:overall,[b+'overall']:overall}
 for(let i=0;i<4;i++){o[a+i]=i%2?floor[i]:target[i];o[b+i]=i%2?target[i]:floor[i]}
 const result=more=>issues(x,{...o,...more}).split('\n').filter(v=>/IELTS|PTE|两次须|两年内|成绩增量/.test(v))
 assert.deepEqual(result({}),[])
 assert.ok(result({[a+'date']:'2023-12-31'}).length)
 assert.ok(result({[b+'date']:'2024-07-02'}).length)
 assert.ok(result({[b+'date']:'2026-01-02'}).length)
 assert.ok(result({sittings:'one'}).length)
 for(const k of [a,b]){
  assert.ok(result({[k+'overall']:overall-step}).length)
  for(let i=0;i<4;i++)assert.ok(result({[k+i]:floor[i]-step}).length)
 }
 for(let i=0;i<4;i++)assert.ok(result({[a+i]:target[i]-step,[b+i]:target[i]-step}).length)
}
if(process.argv[2]){
 const root=process.argv[2]
 const files={'faq.html':'2DF37358B8AEFE04F9AC0015FB3B3EE0869714F938E805856CEDF2EE04835689','guide.pdf':'C127BED6097C17CEB2515D9A5E7EA62D903E33D75CDA147AD0A31D0A64AB4819','standards.pdf':'55450AEE3B88DFC21B430CFACB66EDCF26231DE883C40E39B5DD53C710376D92'}
 for(const [k,v] of Object.entries(files))assert.equal(createHash('sha256').update(readFileSync(root+'/org/APS-'+k)).digest('hex').toUpperCase(),v)
 writeFileSync(root+'/RewardSchool-APS.csv',rows.map(r=>r.join(',')).join('\n')+'\n')
}
assert.equal(Object.keys(psychSources).length,6)
console.log('APS',ruleVersion,rows.length-1,'occupation/routes, 44 topic checks, 2 language schedules, placements and monthly assertions passed')
