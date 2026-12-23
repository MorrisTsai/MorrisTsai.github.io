import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {initialise,analyse,prepare,recommendInputs} from '../pr/assessment-record.js'
import {localDraft} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'
import {serviceRecords} from '../pr/report-audit.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const rows=[['版本','職業','機構','個案','逐次比對','扣除後日數','核對結果']]
const employee={proof:'yes',relevant:'yes',eaType:'employee',eaPay:'yes',eaScope:'yes',eaRef:'yes',eaGov:'yes',eaDuties:5,eaRole:'engineer'}
const doc=(...jobs)=>localDraft({normal:jobs.map(j=>mask(j)),categories:jobs.map(()=>'duties'),local:[]},false).fields.duties
let trials=0
function run(x,profile,work,decisions){
 const parsed=prepare('',work)
 const f=()=>{
  const r=analyse(x,profile,parsed,{asOf:'2025-12',qualification:'2018-12',decisions})
  return {r,inputs:recommendInputs(r,profile),criteria:evaluate(x,profile,evidence,r),audit:serviceRecords(r)}
 }
 const a=f()
 for(let i=1;i<3;i++)assert.deepEqual(f(),a)
 trials++
 return a
}
for(const x of all){
 if(x.authorities.includes('Engineers Australia')){
  const start=trials
  const profile={authority:'Engineers Australia',gate_Engineers_employment:'yes'}
  const job='2024-01-01 - 2024-12-31 '+x.name+' paid 38 hours per week in Australia'
  const check=(leave,decision=employee)=>run(x,profile,doc(job+'\n'+leave),[decision]).r.engineering
  const expected=check('',{...employee,eaLeave:'2024-02-01 至 2024-02-29\n2024-02-29'})
  assert.equal(expected.professional.days,337,x.name)
  assert.equal(expected.engineer,11)
  assert.equal(check('進修假：2024-02-01 至 2024-02-29').professional.days,337)
  for(const name of ['Study leave','Parental leave','Paid parental leave','Fully paid study leave','Long-term unpaid leave','Extended unpaid leave','學習假','育兒假','帶薪產假','長期無薪假']){
   const v=check(name+': 2024-02-01 to 2024-02-29\n進修假：2024-02-29')
   assert.deepEqual(v,expected,name+' '+x.name)
  }
  for(const label of ['Unpaid leave: 2024-02-01','Study leave: 2024-02-30','育兒假：2023-01-01','Half-pay leave: 2024-02-29']){
   const a=check(label)
   assert.equal(a.professional.days,0,label)
   assert(a.rows[0].issues.length)
   assert.equal(check(label,{...employee,eaLeave:''}).professional.days,366)
  }
  const mixed=run(x,profile,doc(job+'\nStudy leave: 2024-02-01 to 2024-02-29',job),[employee,employee]).r
  assert.equal(mixed.engineering.professional.days,366)
  assert.deepEqual(mixed.engineering.timeline.find(t=>t.from==='2024-02-01').ids,[2])
  assert.equal(mixed.entries[1].used,1)
  rows.push([ruleVersion,x.name,profile.authority,trials-start,3,337,'11 個完整月'])
 }
 if(x.authorities.includes('MedBA')){
  const start=trials
  const job='2025-01-01 - 2025-12-31 '+x.name+' in Australia'
  const act={mbKind:'medicine',mbProof:'yes',mbPercent:'100'}
  const profile={reg:'other',authority:'MedBA',gate_MedBA_entry:'standard',gate_MedBA_mix:'core'}
  const text='Annual leave: 2025-09-01 to 2025-10-06\nFully paid leave: 2025-10-06'
  const base=run(x,profile,doc(job+'\n'+text),[act])
  const result=base.r.med
  assert.deepEqual(result,run(x,profile,doc(job),[{...act,mbLeave:'2025-09-01 至 2025-10-06\n2025-10-06'}]).r.med)
  assert.deepEqual([result.total,result.absent,result.rows[0].used,base.inputs.gate_MedBA_medicine],[47,36,329,47])
  assert.equal(run(x,profile,doc(job+'\n'+text),[{...act,mbLeave:''}]).r.med.absent,0)
  for(const label of ['年假','病假','Study leave','Paid parental leave','LWOP','personal leave']){
   const r=run(x,profile,doc(job+'\n'+label+': 2025-09-01 to 2025-10-07'),[act])
   assert.equal(r.r.med.total,46.85,label)
  }
  const ca=run(x,{...profile,gate_MedBA_entry:'competent'},doc(job+'\n'+text),[act])
  assert.equal(ca.inputs.gate_MedBA_supervision,47)
  assert(!ca.inputs.gate_MedBA_medicine)
  const cover=job.replace('2025-01-01 - 2025-12-31','2025-09-01 - 2025-10-06')
  const other={...act,mbKind:'surgery',mbPercent:'50'}
  const merged=run(x,profile,doc(job+'\n'+text,cover),[act,other]).r.med
  assert.deepEqual([merged.absent,merged.overlap,merged.rows[0].absence,merged.rows[1].used],[0,0,36,36])
  assert.equal(merged.parts.surgery,2.57)
  for(const v of [run(x,profile,doc(job+'\n'+text,cover,cover),[act,other,{mbKind:'leave',mbProof:'yes'}]),run(x,profile,doc(cover,job+'\n'+text,cover),[other,act,{mbKind:'leave',mbProof:'yes'}])]){
   assert.equal(v.r.med.absent,36)
   assert.equal(v.r.med.total,47)
   assert.equal(v.r.med.overlap,0)
  }
  for(const leave of ['Annual leave: 2025-02-29','Annual leave: 2024-01-01','年假：2025-01-01 至 2025-12-31']){
   const v=run(x,profile,doc(job+'\n'+leave),[act])
   assert(v.r.med.issues.length)
   assert.deepEqual(v.inputs,{})
  }
  rows.push([ruleVersion,x.name,profile.authority,trials-start,3,329,'47 全職等值週'])
 }
}
assert.equal(rows.length,66)
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-role-leave.csv'),'\ufeff'+rows.map(r=>r.map(v=>JSON.stringify(v)).join(',')).join('\r\n'))
console.log(ruleVersion,rows.length-1,trials,'cases ×3')

