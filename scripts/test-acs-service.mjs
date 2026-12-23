import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const testJobs=all.filter(x=>x.authorities.some(a=>a.startsWith('ACS')))
const report=[['版本','職業','最早試算日','達標後天數','遞交日移動一天','重疊','中斷','RPL','三次重播']]
const proof={relevant:'yes',proof:'yes',eligibility:'yes'}
for(const x of testJobs){
 const base={authority:x.authorities.find(a=>a.startsWith('ACS')),acsPath:'general',ict:'major',field:'related',degree:'Bachelor',ds:'dsMajor',gate_ACS_submission:'2026-07-16'}
 const entry=(a,b,h=20)=>a+' - '+b+' '+x.name+' paid '+h+' hours per week'
 const initial=entry('2016-07-01','2017-08-14')
 const next=entry('2017-08-15','2018-07-15')
 const sample=(lines,changes={},completion='2016-03-01',decisions=lines.map(()=>proof))=>{
  const p={...base,...changes}
  const parsed=prepare('Completion date: '+completion,lines.join('\n'))
  const one=()=>analyse(x,p,parsed,{asOf:'2026-06',decisions})
  const r=one()
  for(let i=0;i<2;i++)assert.deepEqual(one(),r,x.name)
  return {...r.acsService,offsets:r.offsets,inputs:recommendInputs(r,p),full:r}
 }
 const first=sample([initial,next])
 assert.equal(first.ten.months,24,x.name)
 assert.equal(first.skill?.first.date,'2018-07-15',x.name)
 assert.equal(first.skill.after.days,0)
 assert.equal(first.inputs.ten,24)
 const later=sample([initial,next],{gate_ACS_submission:'2026-07-17'})
 assert.equal(later.ten.months,23)
 assert.equal(later.skill,null)
 const overlap=sample([next,initial,entry('2017-03-01','2018-07-15')])
 assert.equal(overlap.ten.days,730)
 assert.equal(overlap.ten.months,24)
 const breakCase=sample([initial,entry('2017-08-16','2018-07-15')])
 assert.equal(breakCase.ten.blocks.length,2)
 assert.equal(breakCase.ten.days,729)
 assert.equal(breakCase.ten.months,23)
 assert.equal(sample([initial,entry('2017-08-15','2018-07-15',19)]).ten.months,12)
 const long=entry('2014-02-01','2018-01-31')
 const early=sample([long],{gate_ACS_submission:'2019-02-01'},'2014-01-31')
 assert.equal(early.skill.first.date,'2016-01-31')
 assert.equal(early.skill.after.days,731)
 const late=sample([long],{gate_ACS_submission:'2019-02-01'},'2017-12-31')
 assert.equal(late.skill.first.date,'2017-12-31')
 assert.equal(late.skill.after.days,31)
 // ACS InfoHub "Skill Level Requirement Met Date", example 2.
 const pre=sample([entry('2008-01-31','2010-01-31'),entry('2011-01-31','2013-01-31'),entry('2017-01-31','2019-01-31')],{gate_ACS_submission:'2019-02-01'},'2016-01-31')
 assert.equal(pre.skill.first.date,'2016-01-31')
 assert.equal(pre.skill.after.days,731)
 assert.equal(pre.skill.after.blocks[0].from,'2017-01-31')
 const fiveYear=entry('2019-05-17','2024-05-16')
 for(const criteria of [{degree:'Diploma'},{degree:'Bachelor',ict:'minor',ds:'dsMinor'}]){
  const five=sample([fiveYear],criteria)
  assert.equal(five.skill.first.date,'2024-05-16')
  assert.equal(five.ten.months,60)
  assert.equal(sample([entry('2019-05-17','2024-05-15')],criteria).skill,null)
 }
 const other={degree:'Diploma',ict:'major',field:'other',ds:'itMajor'}
 assert.equal(sample([fiveYear],other).skill,null)
 const six=sample([entry('2019-05-17','2025-05-16')],other)
 assert.equal(six.skill?.first.date,'2025-05-16',x.name)
 const cumulative=sample([long])
 assert.equal(cumulative.skill.first.date,'2018-01-31')
 const limit=sample([long],{gate_ACS_submission:'2016-01-31'})
 assert.equal(limit.total.months,23)
 assert.equal(limit.skill,null)
 const excluded=sample([initial,next],{},'2016-03-01',[proof,{...proof,proof:'no'}])
 assert.equal(excluded.total.months,13)
 assert.equal(excluded.skill,null)
 const pending=sample([initial,next],{},'2016-03-01',[proof,{}])
 assert.equal(pending.skill,null)
 assert(!('ten' in pending.inputs))
 const rpl=end=>sample([entry('2018-07-01',end)],{acsPath:'rpl'})
 const recent=rpl('2024-07-17')
 assert.equal(recent.recent,'within')
 assert.equal(recent.inputs.gate_ACS_recentEnd,'2024-07-17')
 assert.equal(recent.skill.first.date,'2024-06-30')
 assert.equal(rpl('2024-07-16').skill,null)
 assert.equal(rpl('2024-07-15').recent,'expired')
 assert.equal(rpl('2024-07-15').skill,null)
 assert.equal(sample([entry('2020-07-01','Present')],{acsPath:'rpl'},'2014-01-01',[{...proof,current:true}]).total.months,72)
 assert.equal(sample([entry('2019-01','2022-12')]).skill,null)
 const mismatch=evaluate(x,{...base,ten:'25',total:'25'},evidence,first.full)
 assert(mismatch.some(t=>t.issues.some(v=>v.includes('任职区间计算值 24'))))
 report.push([ruleVersion,x.name,early.skill.first.date,early.skill.after.days,later.ten.months,overlap.ten.days,breakCase.ten.days,recent.skill.first.date,'一致'])
}
assert.equal(report.length,36)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-ACS-service.csv','\ufeff'+report.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('ACS 35 × 3, rolling day windows, hours, overlapping and adjacent service, graduation, RPL currency, partial dates and assertions passed')


import {acsService} from '../pr/acs-days.js'
const interval=(startDay,endDay)=>({startDay,endDay,dayVerified:true,dayIssues:[]})
const duration=(start,end)=>acsService([interval(start,end)],'2026-12','2027-01-01').total
assert.equal(duration('2020-02-29','2022-02-28').milestones[24],'2022-02-28')
assert.equal(duration('2020-02-29','2022-02-27').months,23)
assert.equal(duration('2020-01-31','2020-02-29').months,1)
assert.equal(duration('2020-01-31','2020-02-28').months,0)
assert.equal(duration('2020-04-31','2020-05-31').months,0)
const leap=acsService([interval('2014-02-01','2016-02-29')],'2024-02','2024-02-29')
assert.equal(leap.from,'2014-03-01')
assert.equal(leap.ten.months,24)
assert.equal(leap.ten.days,731)
assert.equal(leap.ten.milestones[24],'2016-02-29')
const dates=[interval('2018-01-20','2019-01-17'),interval('2019-01-18','2020-01-19')]
assert.equal(acsService(dates,'2022-01').total.months,24)
assert.equal(acsService(dates.toReversed(),'2022-01').total.months,24)
assert.equal(acsService([dates[0],dates[0]],'2022-01').total.months,11)

