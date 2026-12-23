import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {localDraft} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)

import {medDraft,medProgress} from '../pr/med-rotation.js'
import {serviceRecords} from '../pr/report-audit.js'
const base={authority:'MedBA',reg:'other',gate_MedBA_entry:'standard',gate_MedBA_mix:'core'}
const roles=all.filter(x=>x.authorities.includes('MedBA'))
assert.equal(roles.length,34)
const dates=['2025-01-01 - 2025-03-11','2025-03-12 - 2025-05-20','2025-05-21 - 2025-07-15','2025-07-16 - 2025-12-31','2025-09-01 - 2025-10-06']
const types=['medicine','surgery','emergency','other','leave']
const styles=[
 ['internal medicine rotation, 1.0 FTE','surgery rotation, 100% FTE','emergency care, full-time','supervised practice, FTE: 1','Annual leave'],
 ['Rotation: general medicine\nFTE = 1','General Surgery term\nFTE 100%','Emergency medical care rotation 1 FTE','Other supervised practice, 1.0000 FTE','Sick leave'],
 ['普通內科輪轉，全職比例：100%','外科輪轉，全職比例：1','急診醫學輪轉，全職占比：100%','監督執業，全職','年假'],
 ['内科轮转 全职比例：100%','外科轮转，100% 全职比例','急诊科轮转，全职等值：1','其他获批岗位，全职','无薪假']
]
const intake=docs=>{
 const normal=docs.map(t=>mask(t))
 const {fields}=localDraft({normal,local:[],categories:docs.map(()=>'duties')},false)
 return prepare('',fields.duties)
}
const csv=[['版本','職業','代碼','格式','途徑','內科','外科','急診','總週數','滿47週日','重播次數']]
for(const x of roles)for(const [style,s] of styles.entries()){
 const docs=s.map((name,i)=>dates[i]+(style<2?' Medical practitioner in Australia, ':' 澳洲境內，')+name)
 const files=style%2?docs:[docs.join('\n')]
 const parsed=intake(files)
 const decisions=types.map(()=>({mbProof:'yes'}))
 const calc=(p,d=decisions,record=parsed)=>analyse(x,p,record,{decisions:d,asOf:'2025-12'})
 const unset=calc(base,types.map(()=>({})))
 assert.deepEqual(recommendInputs(unset,base),{})
 assert.equal(unset.med.progress,null)
 assert.deepEqual(unset.med.rows.map(r=>r.type),types,JSON.stringify(parsed.employment.jobs.map(j=>j.body)))
 for(const entry of ['standard','competent']){
  const p={...base,gate_MedBA_entry:entry}
  const go=()=>{
   const r=calc(p,decisions,intake(files))
   const inputs=recommendInputs(r,p)
   return {med:r.med,inputs,audit:serviceRecords(r),rules:evaluate(x,{...p,...inputs},evidence,r)}
  }
  const reference=go()
  for(let i=1;i<3;i++)assert.deepEqual(go(),reference)
  const {med,inputs}=reference
  assert.deepEqual(med.issues,[])
  assert.deepEqual(med.parts,{medicine:10,surgery:10,emergency:8,other:19})
  assert.equal(med.total,47)
  assert.equal(med.progress.total.date,'2025-12-31')
  assert.equal(med.timeline.length,365)
  assert.equal(med.absent,36)
  assert.equal(inputs.gate_MedBA_reports,undefined)
  assert.equal(inputs.gate_MedBA_year,undefined)
  if(entry==='standard'){
   assert.deepEqual(Object.values(med.progress).map(v=>v.date),['2025-12-31','2025-03-11','2025-05-20','2025-07-15'])
  }else{
   assert.deepEqual(Object.keys(med.progress),['total'])
   assert.equal(inputs.gate_MedBA_medicine,undefined)
  }
  const manual=calc(p,types.map(mbKind=>({mbProof:'yes',mbKind,mbPercent:'100'})))
  assert.deepEqual(manual.med.inputs,inputs)
  assert.deepEqual(manual.med.timeline,med.timeline)
  assert.deepEqual(calc(p,decisions,intake([...docs].reverse())).med.inputs,inputs)
  csv.push([ruleVersion,x.name,x.codes['2013'],style+1,entry,med.parts.medicine,med.parts.surgery,med.parts.emergency,med.total,med.progress.total.date,3])
 }
 const override=first=>calc(base,[{...decisions[0],...first},...decisions.slice(1)]).med
 assert.deepEqual(override({mbKind:''}).inputs,{})
 assert.deepEqual(override({mbPercent:''}).inputs,{})
 assert.deepEqual(override({mbProof:'no'}).inputs,{})
 assert.equal(override({mbPercent:'80'}).progress.medicine.remainingDays,14)
 assert.equal(override({mbPercent:'80'}).progress.total.remainingDays,14)
 assert.equal(override({mbKind:'surgery'}).parts.surgery,20)
 assert.equal(calc({...base,reg:'general'}).med,null)
 assert.equal(calc({...base,gate_MedBA_mix:'alternative'}).med.progress.medicine,undefined)
}
for(const [body,n] of [['Full time','100'],['0.8 FTE','80'],['FTE: .75','75'],['Part-time 0.625 FTE','62.5'],['FTE 0.0001','0.01'],['FTE: 99.99%','99.99'],['全職比例：５０％','50']])assert.equal(medDraft({body}).percent,n,body)
for(const body of ['38 hours per week','FTE 80','0,1 FTE','FTE: 1,5','1.1 FTE','FTE: 0','50% salary','FTE: 0.12345','0.5-0.8 FTE','up to 0.8 FTE','0.5 FTE, 1.0 FTE','Full-time, part-time','0.8 FTE, FTE pending','全職比例：110%','not full-time','FTE 1.0, salary','full-time equivalent'])assert(!medDraft({body}).percent,body)
for(const body of ['Surgery rotation, Internal medicine rotation','not surgery','planned rotation: medicine','Bachelor of Medicine and Surgery','Emergency medicine rotation / Surgery rotation','supervised practice · cardiology rotation','Rotation: medicine, 外科輪轉','見習，內科輪轉'])assert(!medDraft({body}).kind,body)
assert.deepEqual(medDraft({body:'surgery rotation, 1 FTE',detached:true}),{})
const split=intake([dates[0]+' Medical practitioner in Australia, Surgery rotation','1 FTE'])
assert(!medDraft(split.employment.jobs[0]).percent)
for(const n of [0,1,4999,5000,9999,10000]){
 const timeline=Array.from({length:329},(_,i)=>({type:'medicine',date:String(i+1),units:i===328?n:10000}))
 const progress=medProgress(timeline,true)
 assert.equal(progress.total.date,n===10000?'329':'')
 assert.equal(progress.total.remainingDays,(10000-n)/10000)
 assert.equal(progress.medicine.date,'70')
}
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-med-rotations.csv'),'\ufeff'+csv.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(ruleVersion,csv.length-1,'medical rotation records ×3, four formats, source isolation, both pathways, date and FTE boundaries')

