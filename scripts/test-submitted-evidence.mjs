import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {ruleVersion} from '../pr/rules.js'
import {submittedEvidence,shortlistCheck} from '../pr/submitted.js'
import {documentBreak} from '../pr/course-ledger.js'
import {analyse,initialise,prepare} from '../pr/assessment-record.js'
import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const study='Bachelor of Computer Science\nFIT101 Software Engineering 6 credits HD\nFIT102 Database Systems 6 credits HD\nFIT103 Accounting 6 credits HD'
const duties='2023-01 - 2024-12 Software Engineer paid 38 hours per week\nDesigned software and developed Python applications'
const parsed=prepare(study,duties)

const source={study,work:[duties]}
const asOf='2025-12'
const output=submittedEvidence(all,source,asOf)
assert.equal(output.length,714)
const second=submittedEvidence(all,source,asOf),third=submittedEvidence(all,source,asOf)
const report=[['版本','清冊序號','英文名稱','模擬資料截止月','完整結果逐欄比較','機構或特殊記錄','逐機構試算（模擬履歷，非實際評估）']]
for(const [i,x] of all.entries()){
 const item=output[i]
 assert.equal(item.id,i)
 assert.deepEqual(second[i],item,x.name+' run 2')
 assert.deepEqual(third[i],item,x.name+' run 3')
 report.push([ruleVersion,i+1,x.name,asOf,'三次完全相同',item.special?'特殊或歷史記錄，未試算':x.authorities.join(' / '),JSON.stringify(item)])
 if(x.conflict||!x.authorities.length){assert(item.special);continue}
 assert.deepEqual(item.branches.map(b=>b.authority),x.authorities)
 for(const b of item.branches){
  const r=analyse(x,{authority:b.authority},parsed,{asOf})
  assert.equal(b.checked,0,x.name)
  assert(b.gaps.length&&b.signal,x.name)
  if(!b.months)assert(!b.signal.includes('均有线索'),x.name)
  assert.equal(b.months,r.periods.total)
  assert.equal(b.calendar,r.periods.calendar)
  assert.deepEqual(b.jobs.map(j=>[j.months,j.used,j.issues]),r.entries.map(j=>[j.count,j.used,[...new Set(j.reasons)]]))
  assert.deepEqual(b.programs.map(s=>[s.units,s.total,s.relevant,s.share]),r.education.summaries.map(s=>[s.units,s.total,s.relevant,s.occupation]))
 }
}
const software=all.find(x=>x.name==='Software Engineer')
const run=(text=study,...work)=>submittedEvidence([software],{study:text,work},asOf)[0].branches[0]
const b=run(study,duties)
assert.deepEqual([b.months,b.calendar,b.checked],[24,24,0])
assert.deepEqual([b.programs[0].share,b.programs[0].ict.share,b.programs[0].ict.related],[33.33,66.67,50])
assert.deepEqual(b.programs[0].codes,['FIT101'])
assert.equal(run(study.replace('HD','F'),duties).programs[0].relevant,0)
assert.equal(run(study,duties,duties).months,24)
assert.equal(run(study,duties.replace('38','19')).months,0)
assert.equal(run(study,duties.replace('paid','unpaid')).months,0)
assert.equal(b.signal,'先核对学分')
assert.equal(b.programs[0].ict.undecided,6)
assert.equal(run(study.replace('Database Systems','Software Engineering'),duties).signal,'课程和工作均有线索')
assert.equal(run(study,duties.replace('paid','unpaid')).signal,'先核对工作')
assert.equal(run(study,duties.replace('38','19')).signal,'先核对工作')
assert.equal(run(study,duties.replace('38 hours per week','')).signal,'先核对工作')
assert.equal(run(study.replace('HD','F'),duties).signal,'先核对课程')
assert.equal(shortlistCheck(b,{conflicts:['excluded']}).signal,'先核对冲突或排除项')
assert.equal(run(study).calendar,0)
assert.equal(run('',duties).programs.length,0)
const two=run([study,documentBreak,'Bachelor of Commerce','ACC100 Accounting 4 credits HD'].join('\n'))
assert.deepEqual(two.programs.map(v=>v.total),[18,4])
for(const title of ['never a Software Engineer','reported to a Software Engineer','worked with Software Engineer','Assistant to a Software Engineer','向软件工程师汇报','未從事 Software Engineer','looking for a Software Engineer position']){
 const denied=run(study,'2023-01 - 2024-12 '+title+' paid 38 hours per week')
 assert.equal(denied.months,0,title)
 assert(!denied.jobs.some(j=>j.related),title)
}
assert.equal(run(study,'2023-01 - 2024-12 Software Engineer reporting to Product Manager paid 38 hours per week').months,24)
console.log('Submitted evidence · all 714 ×3, every authority and ledger, job attribution, overlapping jobs, failed units and degree isolation passed')

assert.equal(report.length,715)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-submitted-evidence.csv'),'\ufeff'+report.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')

import {asMonth} from '../pr/work-ledger.js'
const mixedRoles=[
 '2021-01-01 - 2022-12-31 Software Engineer paid 38 hrs/week',
 'Unpaid leave: 2021-02-10 to 2021-04-10',
 '2022-01 - 2023-12 Software Engineer paid 38 hrs/week',
 '2024-01 - 2024-12 Software Engineer paid 17 hrs/week'
].join('\n')
const trace=run(study.replace('Database Systems','Software Engineering'),mixedRoles)
assert.deepEqual([trace.calendar,trace.relatedMonths,trace.months,trace.checked],[48,48,33,0])
assert.equal(trace.signal,'部分工作待核')
assert.deepEqual(trace.gaps,['工作第 3 段 · 不足每周 20 小时'])
assert.deepEqual(trace.jobs.map(j=>j.spans.map(s=>[s.kind,s.start,s.end,s.other])),[
 [['used','2021-01','2021-01',null],['leave','2021-02','2021-04',null],['used','2021-05','2022-12',null]],
 [['overlap','2022-01','2022-12',1],['used','2023-01','2023-12',null]],
 [['held','2024-01','2024-12',null]]
])
const reversed=run(study,...mixedRoles.split('\n').slice(2).reverse(),mixedRoles.split('\n').slice(0,2).join('\n'))
assert.equal(reversed.months,trace.months)
assert.equal(reversed.jobs[2].spans.at(-1).other,2)
const dup=run(study,duties,duties)
assert.equal(dup.jobs[1].spans[0].kind,'overlap')
assert(!dup.gaps.some(s=>s.includes('工作第 2 段')))
const monthReport=[['版本','清冊序號','英文名稱','評估機構','模擬日曆月數','相關線索月數','一般月份計算（非機構認列）','摘要暫計月數','已核實月數','三次逐項比對','逐段依據（合成資料）']]
for(const x of all){
 if(x.conflict||!x.authorities.length)continue
 const personal={work:[mixedRoles.replaceAll('Software Engineer',x.name)]}
 const one=()=>submittedEvidence([x],personal,asOf)[0]
 const check=one()
 assert.deepEqual(one(),check,x.name)
 assert.deepEqual(one(),check,x.name)
 for(const branch of check.branches){
  const owned=new Map()
  let weighted=0
  for(const job of branch.jobs){
   let months=0,credit=0
   for(const span of job.spans){
    const a=asMonth(span.start),z=asMonth(span.end)
    assert.equal(z-a+1,span.count,x.name)
    months+=span.count
    if(span.kind!=='used')continue
    credit+=span.count*span.fraction
    for(let m=a;m<=z;m++){
     assert(!owned.has(m),x.name)
     owned.set(m,job.number)
    }
   }
   assert.equal(months,job.months??0,x.name)
   assert.equal(Math.round(credit*100)/100,job.used,x.name)
   weighted+=credit
  }
  for(const j of branch.jobs)for(const s of j.spans)if(s.kind==='overlap'){
   assert.notEqual(s.other,j.number)
   for(let m=asMonth(s.start);m<=asMonth(s.end);m++)assert.equal(owned.get(m),s.other,x.name)
  }
  assert.equal(Math.floor(weighted+1e-8),branch.months,x.name)
  monthReport.push([ruleVersion,x.i+1,x.name,branch.authority,branch.calendar,branch.relatedMonths,branch.months,branch.previewMonths??(branch.marineSurvey?'待核船舶檢驗經驗':branch.ea?'待核工程資格與期間':branch.legal?'待核法律准入':branch.voyages?'待核海齡':branch.trade?'待核技職途徑':branch.practice?'待核實際執業時數':'待核護理工時'),branch.checked,'一致',JSON.stringify({jobs:branch.jobs,nursing:branch.nursing,trade:branch.trade,practice:branch.practice,rotation:branch.rotation,legal:branch.legal,voyages:branch.voyages,ea:branch.ea,marineSurvey:branch.marineSurvey})])
 }
}
assert.equal(monthReport.length,709)
const nursingRoles=all.filter(x=>x.authorities.includes('ANMAC'))
assert.equal(nursingRoles.length,20)
for(const x of nursingRoles){
 const work='2023-01 - 2024-12 '+x.name+' paid 38 hours per week in Australia'
 const review=tail=>submittedEvidence([x],{work:[work+tail]},asOf)[0].branches.find(b=>b.authority==='ANMAC')
 for(const [tail,expected] of [['',''],[' total paid hours: 1,976','1976'],[' estimated total paid hours: 1,976',''],[' total paid hours: 1,976 total paid hours: 2,000','']]){
  const record=review(tail)
  assert.deepEqual(review(tail),record)
  assert.deepEqual(review(tail),record)
  assert.equal(record.previewMonths,null)
  assert.equal(record.nursing[0].paidHours,expected,x.name)
  assert(record.nursing[0].reasons.some(t=>t.includes('推荐信')))
  assert(!record.signal.includes('均有线索'))
 }
}
console.log('All 20 nursing roles, 4 total-hour cases ×3, no assumed service')
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-month-spans.csv'),'\ufeff'+monthReport.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('Verified month ownership, partial leave, eligibility and totals for each ordinary occupation ×3')

import {profiles,relevance} from '../pr/relevance.js'
const directory=profiles(all,index,evidence)
const professional=all.filter(x=>x.pages.length)
assert.equal(professional.length,362)
for(const row of professional){
 const profile=directory.get(row.name)
 for(const title of [row.name,row.cn]){
  assert.equal(relevance(title,profile,'work').related,'direct',title)
  const input='2023-01 - 2024-12 '+title+' paid 38 hours per week'
  const r=analyse(row,{authority:'VETASSESS'},prepare('',input),{asOf})
  assert.equal(r.entries[0].related,'direct',title)
  assert.equal(r.dutyLines[0].related,'direct',title)
  assert.equal(r.periods.checked,0,title)
 }
}
for(const [title,short] of [['Landscape Architect','Architect'],['Technical Sales Representatives nec','Sales Representatives nec']]){
 const row=professional.find(r=>r.name===title)
 const check=name=>submittedEvidence([row],{work:['2023-01 - 2024-12 '+name+' paid 38 hours per week']},asOf)[0].branches[0]
 assert.equal(check(title).months,24)
 for(const name of [short,title+'\nPosition: '+short,short+'\nPosition: '+title,'Never employed as '+title,'Assistant to '+title]){
  assert.equal(check(name).months,0,name)
 }
 assert.equal(relevance(title,directory.get(title),'course').related,'conflict')
}
console.log('Verified all 724 bilingual VETASSESS titles, non-overlapping exclusions and negative evidence')

import {hasPractice} from '../pr/practice.js'
const practiceRoles=all.filter(r=>r.authorities.some(hasPractice))
assert.equal(practiceRoles.length,40)
for(const x of practiceRoles){
 const evaluate=(...work)=>submittedEvidence([x],{work},asOf)[0].branches.find(b=>b.practice)
 const first='2025-01-01 - 2025-03-11 '+x.name+' in Australia'
 const logged=first+'\nTotal clinical hours: 300'
 const result=evaluate(logged)
 assert.deepEqual(evaluate(logged),result,x.name)
 assert.deepEqual(evaluate(logged),result,x.name)
 assert.equal(result.previewMonths,null)
 assert.equal(result.practice.hours,300)
 assert.equal(result.checked,0)
 assert.equal(evaluate(first+' paid 38 hours per week').practice.hours,null)
 assert.equal(evaluate(logged,logged).practice.hours,null)
 assert.equal(evaluate(logged.replace('300','3000')).practice.hours,null)
 assert.equal(evaluate(logged.replace('300','300.25'),logged.replaceAll('2025-','2024-')).practice.hours,600.25)
 if(result.authority!=='MedBA')continue
 const post='2025-01-01 - 2025-03-11 Medical practitioner in Australia, internal medicine rotation, 1.0 FTE'
 if(x.name==='Emergency Medicine Specialist')assert.equal(evaluate(first+', internal medicine rotation, 1.0 FTE').rotation,null)
 const scenario=evaluate(post)
 assert.deepEqual(evaluate(post),scenario,x.name)
 assert.deepEqual(evaluate(post),scenario,x.name)
 assert.equal(evaluate(post.replace('Medical practitioner','Registered Nurse')).rotation,null)
 assert.equal(scenario.rotation.total,10)
 assert.equal(scenario.rotation.parts.medicine,10)
 assert.equal(scenario.checked,0)
 assert.equal(evaluate(post.replace('1.0','0.5')).rotation.total,5)
 assert.equal(evaluate(post+'\nUnpaid leave: 2025-02-01 to 2025-02-07').rotation.total,9)
 assert.equal(evaluate(post,post).rotation.overlap,70)
 assert(evaluate(post,post).rotation.issues.length)
 assert(evaluate(post.replace('1.0 FTE','38 hours per week')).rotation.issues.length)
 assert(evaluate(post.replace('in Australia','overseas employment')).rotation.issues.length)
 assert(!evaluate('2025-01-01 - 2025-03-11 '+x.name+' in Australia, full-time').rotation)
}
console.log('Practice summaries ×40 and supervised rotation previews ×34, no self-attestation or weekly extrapolation')

for(const name of ['Solicitor','Barrister']){
 const evaluate=study=>submittedEvidence([all.find(x=>x.name===name)],{study},asOf)[0].branches[0]
 const record='Bachelor of Laws\nLAW100 Contract Law 6 credits HD\nLAW101 Practical Legal Training 6 credits HD\nLAW102 Criminal Law 6 credits HD'
 const result=evaluate(record)
 assert.equal(result.previewMonths,null)
 assert.equal(result.legal.topics.length,11)
 assert.deepEqual(result.legal.programs[0].matched,['合同法'])
 assert.equal(result.legal.plt[0].status,'passed')
 assert.deepEqual(evaluate(record.replace('HD','F')).legal.programs[0].matched,[])
 const split=evaluate(record+'\n'+documentBreak+'\nMaster of Laws\nLAW200 Criminal Procedure 6 credits HD')
 assert.equal(split.legal.topics.find(x=>x.name==='刑法与刑事程序').combinedOnly,true)
 assert.deepEqual(split.legal.programs.map(p=>p.matched),[['合同法'],[]])
}
for(const name of ["Ship's Master","Ship's Engineer","Ship's Officer"]){
 const evaluate=(...work)=>submittedEvidence([all.find(x=>x.name===name)],{work},asOf)[0].branches[0]
 const record='2025-01-01 - 2025-02-28 '+name+' 2000 GT 3200 kW 8 hours per day 36 hour voyage'
 const result=evaluate(record)
 assert.equal(result.previewMonths,null)
 assert.equal(result.voyages.days,59,name)
 assert.deepEqual(result.voyages.rows[0].hints,{gt:'2000',kw:'3200',daily:'8',voyage:'36'})
 assert.equal(result.voyages.paths.length,name.endsWith('Master')?2:name.endsWith('Engineer')?8:7)
 assert.equal(evaluate(record,record).voyages.days,0)
 assert.equal(evaluate(record,record).voyages.overlap,59)
 assert.equal(evaluate(record,record.replace('01-01','02-01')).voyages.days,31)
 assert.equal(evaluate(record.replace('2025-01-01','2025-01').replace('2025-02-28','2025-02')).voyages.days,0)
 assert.equal(evaluate(record+' 3000 GT').voyages.rows[0].hints.gt,undefined)
}
console.log('2 legal admissions and 3 AMSA occupation previews passed')

import {reviewFlags} from '../pr/record-check.js'
const mismatch=text=>reviewFlags(text,[{key:'duties',text}]).some(s=>s.includes('不同工时记录'))
for(const term of ['36 hour voyage','36 hrs passage','voyage duration: 36 hours','航程 36 小時','36小时航程']){
 assert.equal(mismatch('8 hours per day '+term),false)
 assert.equal(mismatch('8 hours per day '+term+' 10 hours per day'),true)
}
assert.equal(mismatch('38 hours per week, correction 20 hours per week'),true)
console.log('Voyage durations isolated from working time')

const eaRoles=all.filter(x=>x.authorities.includes('Engineers Australia'))
assert.equal(eaRoles.length,31)
for(const x of eaRoles){
 const work='2023-01-01 - 2024-12-31 '+x.name+' paid 38 hours per week'
 const degree='Bachelor of Engineering\nCompletion date: 2023-06-15\nENG100 Structural Engineering 6 credits HD'
 const arts=degree.replace('of Engineering','of Arts')
 const run=(study,...records)=>submittedEvidence([x],{study,work:records.length?records:[work]},asOf)[0].branches.find(b=>b.ea)
 const first=run(degree)
 assert.equal(first.checked,0)
 assert.equal(first.previewMonths,null)
 assert.equal(run(arts).months,0)
 const expected=x.name==='Engineering Manager'?0:565
 assert.equal(first.ea.cases[0].days,expected,x.name)
 assert.equal(first.ea.cases[0].from,'2023-06-16')
 assert.equal(run(degree,work,work).ea.cases[0].days,expected)
 assert.equal(run(degree,work.replace('38','19')).ea.cases[0].days,0)
 assert.equal(run(degree,work.replace('paid','unpaid')).ea.cases[0].days,0)
 assert.equal(run(degree.replace('2023-06-15','2023-06')).ea.cases[0].from,'2023-07-01')
 for(const label of ['Awarded','Expected completion date'])assert.ok(run(degree.replace('Completion date',label)).ea.cases[0].issue)
 const next=degree.replace('Bachelor','Master').replace('2023-06-15','2024-02-29')
 const cases=run([degree,arts,next].join('\n'+documentBreak+'\n')).ea.cases
 assert.deepEqual(cases.map(c=>c.days),[expected,undefined,expected?306:0])
 assert.deepEqual(run([next,arts,degree].join('\n'+documentBreak+'\n')).ea.cases.map(c=>c.days),cases.map(c=>c.days).reverse())
 assert.ok(run(degree+'\nCompletion date: 2023-10-05').ea.cases[0].issue)
 assert.deepEqual(run(degree),first)
}
console.log('EA 31 previews · distinct awards, reversed order, overlaps, dates, hours and pay passed')
