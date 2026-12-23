import {serviceRecords,differences} from '../pr/report-audit.js'
import {medView} from '../pr/medical-service.js'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,analyse,prepare,recommendInputs} from '../pr/assessment-record.js'
import {medicalService} from '../pr/medical-service.js'
import {evaluate,ruleVersion} from '../pr/rules.js'
const rows=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const parsed=prepare('',readFileSync(new URL('demo-med-service.txt',import.meta.url),'utf8'))
const p={authority:'MedBA',reg:'other',gate_MedBA_entry:'standard',gate_MedBA_mix:'core'}
const decisions=['medicine','surgery','emergency','other','leave'].map(mbKind=>({mbKind,mbProof:'yes',mbPercent:'100'}))
const cfg={asOf:'2025-12',decisions}
const list=rows.filter(x=>x.authorities.includes('MedBA'))
assert.equal(list.length,34)
const report=['Version,ANZSCO,Days,Leave,Weeks,Medicine,Surgery,Emergency,Other']
for(const x of list){
 const run=extra=>analyse(x,{...p,...extra},parsed,cfg)
 const r=run()
 assert.deepEqual(run().med,r.med)
 assert.deepEqual(run().med,r.med)
 assert.equal(r.med.total,47)
 assert.deepEqual(r.med.parts,{medicine:10,surgery:10,emergency:8,other:19})
 assert.equal(r.med.absent,36)
 assert.equal(r.med.timeline.length,365)
 for(const [i,t] of r.med.timeline.entries()){
  const date=new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10)
  assert.equal(t.date,date)
  const off=date>='2025-09-01'&&date<='2025-10-06'
  assert.equal(t.units,off?0:10000)
  assert.equal(t.type,off?'leave':i<70?'medicine':i<140?'surgery':i<196?'emergency':'other')
 }
 const v=recommendInputs(r,p)
 const diff=evaluate(x,{...p,...v,gate_MedBA_supervision:49},evidence,r)[0].issues
 assert(diff.some(t=>t.includes('与逐日核算不符')))
 const items=serviceRecords(r)
 assert.equal(Object.keys(items).length,371)
 const copy=structuredClone(r.med)
 copy.timeline[200].units=5000
 const serial=a=>Object.fromEntries(Object.entries(a).map(([k,v])=>[k,JSON.stringify(v)]))
 assert.deepEqual(differences(serial(items),serial(serviceRecords({med:copy}))).filter(v=>v.state!=='相同'),[{key:'澳洲监督执业/日期/2025-07-20',state:'变化'}])
 assert.equal(v.gate_MedBA_start,'2025-01-01')
 assert.equal(v.gate_MedBA_end,'2025-12-31')
 const issues=extra=>evaluate(x,{...p,...v,...extra},evidence)[0].issues.join(' ')
 assert.doesNotMatch(issues({}),/尚差|跨度不足/)
 for(const key of ['medicine','surgery','emergency'])assert.match(issues({['gate_MedBA_'+key]:v['gate_MedBA_'+key]-.01}),/尚差 0.01周/)
 assert.match(issues({gate_MedBA_emergency:28}),/超过监督执业总/)
 assert.match(issues({gate_MedBA_mix:'alternative'}),/完整学习成果/)
 assert.match(issues({gate_MedBA_mix:'narrow'}),/范围限制/)
 assert.match(issues({gate_MedBA_mix:'gp'}),/主要督导已出具/)
 assert.match(issues({gate_MedBA_mix:'intern'}),/正式证书/)
 assert.doesNotMatch(issues({gate_MedBA_entry:'competent'}),/轮转合计|标准医院|主要督导/)
 assert.equal(run({reg:'general'}).med,null)
 assert.equal(run({gate_MedBA_entry:'competent'}).med.inputs.gate_MedBA_medicine,undefined)
 report.push([ruleVersion,x.codes['2013'],365,r.med.absent,r.med.total,...Object.values(r.med.parts)].join(','))
}
const test=(i,patch)=>medicalService(p,parsed.employment,{decisions:decisions.map((d,n)=>n===i?{...d,...patch}:d)},cfg.asOf)
assert.equal(test(0,{mbPercent:50}).total,42)
assert.equal(test(1,{startDay:'2025-03-11'}).overlap,1)
assert.deepEqual(test(1,{startDay:'2025-03-11'}).inputs,{})
assert.deepEqual(test(4,{mbProof:''}).inputs,{})
const display=[]
medView(null,test(4,{mbProof:''}),{make:(_,tag,text)=>display.push(text),section:()=>null})
assert.match(display.join(' '),/监督执业周数待核/)
assert.doesNotMatch(display.join(' '),/52.14|内科 10 周|采用 \d+ 天/)
assert.deepEqual(test(4,{mbKind:''}).inputs,{})
assert.deepEqual(test(0,{region:'off'}).inputs,{})
for(const patch of [{mbProof:'no'},{mbPercent:101},{mbPercent:0},{region:'off'},{startDay:'2025-02-29'},{mbKind:'ignore'}])assert.equal(test(0,patch).total,37)
const cross=medicalService(p,{jobs:[{region:'au',startDay:'2023-12-31',endDay:'2024-03-01'}]},cfg,'2024-02')
assert.equal(cross.timeline.length,61)
assert.equal(cross.inputs.gate_MedBA_end,'2024-02-29')
if(process.argv[2]){
 assert.equal(createHash('sha256').update(readFileSync(process.argv[2]+'/org/MedBA-AMC-WD18-24901.pdf')).digest('hex'),'a3c67bcaa7c4eef98c7029a29bead0aa80cffb3b0ad51a8e91a9530790856a4d')
 writeFileSync(process.argv[2]+'/RewardSchool-MedBA-service-34.csv',report.join('\n')+'\n')
}
console.log('MedBA 34 ×3 · 365 individual days, 36 days leave, 47 FTE weeks, 5 evidence routes, rotation minimums, overlaps, part-time and leap day passed')

import {practiceAnalysis} from '../pr/practice.js'
import {returnPlan} from '../pr/medical-recency.js'
const recent=f=>Object.fromEntries(Object.entries({recency:'hours',reference:'2025-09-30',weekStart:'1',resuming:'none',changeScope:'same',...f}).map(([k,v])=>['gate_MedBA_'+k,v]))
const log=['2025-09-01 to 2025-09-05 40','2025-09-08 to 2025-09-12 38','2025-09-15 to 2025-09-19 38','2025-09-22 to 2025-09-26 38'].join('\n')
const proof={practiceProof:'yes'}
const recsv=['Version,ANZSCO,Occupation,Annual,ThreePeriods,Excess,Repeated,WithoutProof']
for(const x of list){
 const input=prepare('','2025-09-01 - 2025-09-30 '+x.name+'\nPractice log:\n'+log)
 const replay=(answer=proof)=>analyse(x,{authority:'MedBA',reg:'general',...recent() },input,{asOf:'2025-12',decisions:[answer]}).practice
 const calc=replay()
 assert.equal(calc.met,true,x.name+JSON.stringify(calc))
 assert.deepEqual(calc.checks.map(c=>c.count),[152,152])
 assert.equal(calc.rows[0].excess,2)
 assert.deepEqual(calc,replay())
 assert.deepEqual(calc,replay())
 assert.equal(replay({}).checks[0].count,0)
 recsv.push([ruleVersion,x.codes['2013'],'"'+x.name+'"',152,152,2,3,0].join(','))
}
const one=(startDay,endDay,actualPractice)=>({startDay,endDay,actualPractice,...proof})
const rec=(jobs,f)=>practiceAnalysis('MedBA',recent(f),jobs)
const sameWeek=[one('2025-09-01','2025-09-03',30),one('2025-09-04','2025-09-05',20)]
assert.equal(rec(sameWeek).checks[0].count,38)
assert.equal(rec([...sameWeek].reverse()).checks[0].count,38)
assert.equal(rec(sameWeek,{weekStart:'4'}).checks[0].count,50)
assert.equal(rec(sameWeek,{weekStart:''}).checks[0].count,0)
assert.equal(rec([sameWeek[0],sameWeek[0]]).checks[0].count,0)
assert.equal(rec([one('2025-09-01','2025-09-08',38)]).checks[0].count,0)
assert.equal(rec([one('2025-10-01','2025-10-03',18)]).checks[0].count,0)
const turn=[one('2024-09-30','2024-09-30',10),one('2024-10-01','2024-10-04',35)]
assert.deepEqual(rec(turn).checks.map(c=>c.count),[28,38])
assert.deepEqual(rec(turn,{reference:'2024-09-30'}).checks.map(c=>c.count),[10,10])
assert.equal(rec([one('2024-09-30','2024-10-04',38)]).checks[1].count,0)
const three=[2022,2023,2024].flatMap((y,i)=>[0,1,2,3].map(w=>{
 const start=Date.UTC(y,9,[3,2,7][i]+7*w),date=n=>new Date(start+86400000*n).toISOString().slice(0,10)
 return one(date(0),date(4),38)
}))
assert.deepEqual(rec(three).checks.map(c=>c.count),[152,456])
three[11].actualPractice=37.99
assert.deepEqual(rec(three).checks.map(c=>c.gap),[0.01,0.01])
assert(!rec(three).met)
three[11]=one('2023-03-06','2023-03-10',38)
assert(rec(three).met)
assert.equal(rec(three).checks[0].count,114)
for(const [end,senior,junior] of [['2023-10-01','short','short'],['2023-10-02','cpd','supervised'],['2025-10-01','cpd','supervised'],['2025-10-02','plan','supervised'],['2022-10-01','unknown','unknown']]){
 for(const [resuming,expected] of [['senior',senior],['junior',junior]]){
  const f={resuming,breakStart:'2022-10-01',returnDate:end}
  assert.equal(returnPlan(recent(f)),expected)
  assert.equal(rec(three,f).met,expected==='short')
  if(!['unknown','short'].includes(expected))assert(rec(three,{...f,[{cpd:'cpdProof',supervised:'positionProof',plan:'planProof'}[expected]]:'yes'}).met)
 }
}
for(const [changeScope,key] of [['extend','extensionProof'],['different','changeProof']]){
 assert(!rec(three,{changeScope}).met)
 assert(rec(three,{changeScope,[key]:'yes'}).met)
}
const graduate={recency:'graduate',graduation:'2023-09-30',approved:'yes'}
assert(rec([],graduate).met)
assert(!rec([],{...graduate,reference:'2025-10-01'}).met)
assert(!rec([],{...graduate,approved:''}).met)
if(process.argv[2]){
 assert.equal(createHash('sha256').update(readFileSync(process.argv[2]+'/org/MedBA-Recency-WD16-19475.pdf')).digest('hex'),'c91f55d660fd4d77ef125a7a01856d656aebb43f89693199864469bc728942d1')
 writeFileSync(process.argv[2]+'/RewardSchool-MedBA-recency-34.csv',recsv.join('\n')+'\n')
}
console.log('MedBA 34 ×3 · October periods, 38 weekly, 152 or 456 hours, re-entry and scope passed')

// Independent fixture: each of 7 anchor days starts a fresh week of
// three separate employers. The 39th hour cannot carry to next week.
for(let day=1;day<=7;day++){
 const date=offset=>new Date(Date.UTC(2025,8,day+offset)).toISOString().slice(0,10)
 const records=[0,1,6,7].map((d,i)=>one(date(d),date(d),[13,13,13,8][i]))
 const out=rec(records,{weekStart:String(day)})
 assert.deepEqual(out.rows.map(r=>r.credit),[13,13,12,8])
 assert.equal(out.checks[0].count,46)
 assert.equal(out.rows[3].week,date(7))
}
const prior=rec([one('2022-09-29','2022-09-30',30),one('2022-10-01','2022-10-02',20)])
assert.deepEqual(prior.checks.map(c=>c.count),[0,8])
assert.equal(rec([],{reference:'2016-09-30'}).checks.every(c=>c.held),true)
assert.equal(rec([],{reference:'2018-09-30'}).checks[1].held,true)
assert.equal(rec([],{reference:'2018-10-01'}).checks.some(c=>c.held),false)
assert.equal(rec([],{recency:'outside'}).outside,true)
assert.equal(rec([],{reference:'2025-02-29'}).met,false)
for(const key of ['negative','detached']){
 assert.equal(rec([{...sameWeek[0],[key]:true}]).checks[0].count,0)
}
const general=()=>evaluate(list[0],{authority:'MedBA',reg:'general'},evidence)[0]
const pending=evaluate(list[0],{authority:'MedBA',reg:'general',...recent({resuming:'junior',breakStart:'2021-09-30',returnDate:'2024-09-30'})},evidence)[0]
assert.deepEqual(pending.issues,general().issues)
assert(pending.materials.some(r=>r.key==='gate_MedBA_positionProof'&&r.state==='pending'))
console.log('Seven week anchors, prior-week carry, version scope, exclusions and independent migration outcome passed')
