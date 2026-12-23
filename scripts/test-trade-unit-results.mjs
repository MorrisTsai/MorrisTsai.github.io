import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {packages} from '../pr/tra-units.js'
import {trainingEvidence,trainingSummary} from '../pr/trade-evidence.js'
import {psaEvidence} from '../pr/provisional.js'
import {ruleVersion} from '../pr/rules.js'

const table=[['規則版本','資格代碼','單元代碼','類型','通過','未通過','通過並撤回','直接認列','轉學分','經認列轉入']]
const tests=[['C','passed'],['Not yet competent','excluded'],['Withdrawn','conflict'],['RPL','pending'],['CT','pending'],['CT based on RPL','pending']]
for(const [id,pack] of Object.entries(packages)){
 const keys=Object.keys(pack.units)
 const core=new Set(keys.filter(k=>Object.hasOwn(pack.units[k].groups,'core')))
 const ref={options:[[id]]}
 for(const [result,state] of tests){
  const body=[id,...keys.flatMap(k=>state==='conflict'?[k+' C',k+' '+result]:[k+' '+result])].join('\n')
  const sample=()=>{
   const check=trainingEvidence(ref,body,'1')
   const rows=check.documents[0].packs[0].rows
   const brief=trainingSummary(check)[0]
   const credit=psaEvidence(body,id)
   return {status:Object.fromEntries(rows.map(v=>[v.id,v.status])),brief,credit}
  }
  const expected=sample()
  assert.deepEqual(sample(),expected)
  assert.deepEqual(sample(),expected)
  const {status,brief,credit}=expected
  assert.equal(Object.keys(status).length,keys.length,id)
  const failed=new Set(brief.conflicts.filter(v=>v.startsWith('核心单元')).flatMap(v=>v.split(' · ')[1].split('、')))
  const rpl=new Set(credit.confirmed.map(v=>v.unit))
  for(const [i,k] of keys.entries()){
   const label=id+' '+k+' '+result
   assert.equal(status[k],state,label)
   assert.equal(brief.passed.includes(k),state==='passed',label)
   assert.equal(failed.has(k),core.has(k)&&['excluded','conflict'].includes(state),label)
   assert.equal(rpl.has(k),result.endsWith('RPL'),label)
   assert.equal(credit.flags.ct.includes(i+2),result.startsWith('CT'),label)
  }
 }
 for(const k of keys)table.push([ruleVersion,id,k,core.has(k)?'核心':'非核心','計入','排除','衝突排除','RPL','CT','CT from RPL'])
}
assert.equal(table.length-1,7024)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-TRA-unit-results.csv','\ufeff'+table.map(row=>row.join(',')).join('\r\n')+'\r\n')
console.log(Object.keys(packages).length,'qualifications',table.length-1,'unit mappings ×',tests.length,'statuses × 3')

