import assert from 'node:assert/strict'

import {writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {evaluate,ruleVersion} from '../pr/rules.js'
import {documentBreak} from '../pr/course-ledger.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
import {acsCourseCheck} from '../pr/acs-credits.js'
import {rules} from '../pr/rules.js'
import {join} from 'node:path'
const table=[['版本','職業','代碼','途徑','等值學分','ICT','相關 ICT','課程比例判定','一致次數']]
const sample='Bachelor of Computing\nSubject Credits Grade\nFIT1001 Software Engineering 10 HD\nBUS1002 Business Law 10 P\nBUS1003 Business Law 10 P'
let skipped=0
for(const x of rows){
 const authority=x.authorities.find(a=>a.startsWith('ACS'))
 if(!authority)continue
 const code=x.codes[2022]||x.codes[2013]
 const fields=rules(x,evidence).flatMap(g=>g.fields).filter(f=>f.key.startsWith('gate_ACS_equivalent'))
 if(['224114','224115','224999'].includes(code)){assert.equal(fields.length,0);skipped++;continue}
 assert.equal(fields.length,2)
 for(const acsPath of ['general','post']){
 const profile={authority,acsPath,degree:'Bachelor',aus:'yes',field:'related',ict:'major',gate_ACS_study:'bLong',gate_ACS_research:'none',gate_ACS_equivalentTotal:'100',gate_ACS_equivalentProof:'yes'}
 assert(fields.every(f=>f.when(profile)&&!f.when({...profile,acsPath:'rpl'})&&!f.when({...profile,gate_ACS_research:'thesis'})))
 for(const [credit,direct,band,close] of [[33,65,'主修',true],[32.99,65,'辅修',true],[22,65,'辅修',true],[21.99,65,'低于此项参考线',true],[50,64.99,'主修',false],[50,65.01,'主修',true]]){
  const run=(extra={},p=profile,source=sample,choice='')=>analyse(x,p,prepare(source),{asOf:'2026-05',choice,courses:{
   0:{equivalent:credit,split:'yes',itPct:'100',jobPct:direct,splitProof:'yes'},
   1:{equivalent:(100-credit).toFixed(2),ict:'unlikely',related:'no'},
   2:{equivalent:'0',ict:'unlikely',related:'no',...extra}}})
  const check=()=>{
   const r=run(),fill=recommendInputs(r,profile),p={...profile,...fill}
   const result=evaluate(x,p,evidence,r)[0]
   return {fill,education:r.education,report:result,course:acsCourseCheck(p,r)}
  }
  const a=check()
  assert.deepEqual(check(),a);assert.deepEqual(check(),a)
  assert.equal(a.fill.gate_ACS_ratio,credit)
  assert.equal(a.fill.gate_ACS_related,direct)
  assert.equal(a.fill.gate_ACS_equivalentProof,undefined)
  assert(a.report.details.includes('ICT 课程比例初筛 · '+band))
  assert.equal(a.course.issues.some(t=>t.includes('不足 65%')),!close)
  assert.equal(a.course.issues.some(t=>t.includes('主辅修不符')),band!=='主修')
  table.push([ruleVersion,x.name,code,acsPath,100,credit,direct,band,3])
  if(credit!==33)continue
  for(const v of ['',undefined,'-1','0.005','1','100001']){
   const bad=run({equivalent:v})
   assert(acsCourseCheck(profile,bad).issues.length)
   assert.equal(recommendInputs(bad,profile).gate_ACS_ratio,undefined)
   assert(!bad.offsets.length)
  }
  const good=run()
  assert.equal(good.acsSummary.total,30)
  assert.equal(good.acsSummary.equivalent.total,100)
  assert.equal(good.acsSummary.equivalent.specific,21.45)
  if(acsPath==='general')assert.equal(good.offsets.filter(o=>o.label.startsWith('ACS')).length,2)
  const held=run({},profile,sample+'\nAward status: revoked')
  assert.equal(recommendInputs(held,profile).gate_ACS_ratio,undefined)
  assert(!held.offsets.length)
  const unconfirmed=run({},{...profile,gate_ACS_equivalentProof:''})
  assert(!unconfirmed.offsets.length)
  assert(evaluate(x,{...profile,gate_ACS_equivalentProof:''},evidence,unconfirmed)[0].courseHold)
  for(const patch of [{gate_ACS_equivalentProof:''},{gate_ACS_equivalentTotal:'99'},{gate_ACS_ratio:34},{gate_ACS_research:'thesis'}]){
   assert(acsCourseCheck({...profile,...patch},good).issues.length)
  }
  const multi=run({},profile,sample+'\n'+documentBreak+'\n'+sample)
  assert(acsCourseCheck(profile,multi).issues.length)
  assert.equal(recommendInputs(multi,profile).gate_ACS_ratio,undefined)
  const manual=acsCourseCheck({...profile,gate_ACS_ratio:33,gate_ACS_related:65},null)
  assert.deepEqual(manual.issues,[])
 }
 }
}
assert.equal(skipped,3)
assert.equal(table.length,385)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-ACS-equivalent.csv'),'\ufeff'+table.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(ruleVersion,'384 ACS long bachelor scenarios ×3, 3 data exclusions, multiple awards and missing evidence passed')

