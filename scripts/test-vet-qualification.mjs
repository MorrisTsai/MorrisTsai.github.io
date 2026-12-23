import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion} from '../pr/rules.js'
import {vetSpec} from '../pr/vet-policy.js'
import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const jobs=all.filter(x=>x.pages.length)
const special={vet_card:'2023-01-01',vet_expires:'2027-12-31',specialAward:'yes',vet_major:'crime',vet_grad:'counselling',vet_award:'gd',vet_origin:'ie',vet_dental:'yes',vet_equivalence:'yes',vet_methods:'yes',vet_tesol:'aqf',vet_role:'research',vet_faculty:'yes',vet_pay:'full',vet_published:'published',vet_pubType:'journal',vet_pubDate:'2025-10-12',vet_pubProof:'yes',vet_voc:'adult'}
const proof={relevant:'yes',proof:'yes',vetEligible:'yes',region:'au'}
const a={...proof,vetPosition:'1'},b={...proof,vetPosition:'2'}
const sample=jobs.find(x=>x.name==='Marketing Specialist')
const profile=x=>({authority:x.authorities.find(v=>v.startsWith('VETASSESS')),degree:'Bachelor',field:'related',vet_submission:'2026-01-15'})
const job=(h,from='2016-01-15',to='2026-01-14',paid='paid')=>from+' - '+to+' ROLE '+paid+' '+h+' hours per week'
const calc=(lines,decisions=[a,b],p=profile(sample),x=sample,completion='2021-01-14',beeDate='2021-01-14')=>{
 const parsed=prepare('Completion date: '+completion,lines.join('\n').replaceAll('ROLE',x.name))
 return analyse(x,p,parsed,{asOf:'2026-01',decisions,beeDate})
}
const official={...profile(sample),vet_submission:'2025-01-25'}
const example=[job(38,'2019-01-10','2021-01-20'),job(38,'2021-01-21','2025-01-09')]
const marketing=calc(example,[a,b],official,sample,'2018-12-04')
import {vetChecks} from '../pr/vet-policy.js'
import {join} from 'node:path'
// VETASSESS "Nominate an occupation" worked example. Two consecutive roles,
// 25 Jan 2025 lodgement, degree awarded 4 Dec 2018, 60 months from DDS.
const first=marketing.vet.rows[0]
assert.equal(first.qualifying,'2019-01-10 至 2020-01-09')
assert.equal(first.date,'2020-01-10')
assert.equal(first.met,'2021-01-24')
assert.equal(first.afterMonths,60)
assert.equal(first.after,1827)
assert.deepEqual(first.points,{days:1827,eligible:60,domestic:60,overseas:0})
assert.equal(marketing.offsets[0].eligible,60)
assert.deepEqual(calc([...example].reverse(),[b,a],official,sample,'2018-12-04').vet.rows,marketing.vet.rows)
const related={...b,region:'off',vetScope:'close',vetCode:'225111'}
const one=(lines,decisions)=>calc(lines,decisions,official,sample,'2018-12-04').vet.rows[0]
const plus=job(20,'2024-01-10','2025-01-09')
const overlap=one([...example,plus],[a,b,{...a,region:'off'}])
assert.deepEqual(overlap.points,{days:1827,eligible:60,domestic:48,overseas:0})
const close=one([job(20,'2019-01-10','2024-01-09'),plus],[a,related])
assert.deepEqual(close.points,{days:1827,eligible:60,domestic:48,overseas:12})
assert.equal(close.afterMonths,48)
const absent=one(example,[a,{...b,vetLeave:'2024-01-10 至 2024-02-09'}])
assert.equal(absent.points.eligible,59)
assert.equal(absent.afterMonths,59)
assert.equal(one([example[0]],[a]).date,'')
// Older month-only evidence must not round the last decade down to calendar months.
const old=job(20,'2010-01','2010-12')
const mixed=calc([old,...example],[a,a,b],official,sample,'2018-12-04')
assert.deepEqual(mixed.vet.rows,marketing.vet.rows)
assert.equal(mixed.vet.answers.total,84)
assert.equal(mixed.vet.answers.ten,72)
assert(mixed.warnings.some(t=>t.includes('十年以前')))
assert.equal(one([...example,job(20,'2016-01','2016-12')],[a,b,a]).date,undefined)
// A second occupation can continue service for even part of a month.
const tail=job(20,'2025-01-10','2025-01-24')
const extend=decision=>one([...example,tail],[a,b,decision])
assert.deepEqual(extend(related).points,{...first.points,days:1842})
for(const change of [{vetCode:'225113'},{vetCode:'123456'},{proof:'no'},{vetEligible:'no'},{relevant:'no'},{paid:'no'},{hours:'19'}])
 assert.deepEqual(extend({...related,...change}).points,first.points,JSON.stringify(change))
assert.equal(extend({...related,vetLeave:'2025-01-17 至 2025-01-24'}).points.days,1834)
assert.equal(extend(related).after,first.after)
const split=example.flatMap(s=>[s.replace('38 hours','10 hours'),s.replace('38 hours','10 hours')])
for(const h of [5,25]){
 const plusMonth=one([...split,job(h,'2020-01','2020-12')],[a,b,a,b,{...a,vetPosition:'3'}])
 assert.equal(plusMonth.date,first.date)
 assert.equal(plusMonth.afterMonths,first.afterMonths)
}
import {evaluate} from '../pr/rules.js'
import {documentBreak} from '../pr/course-ledger.js'
const gd='Graduate Diploma of Marketing'
const ba='Bachelor of Business'
const program=title=>title+'\nCompletion date: 2018-12-04'
const withStudy=(text,choice)=>analyse(sample,official,prepare(text,example.join('\n').replaceAll('ROLE',sample.name)),{choice,asOf:'2026-01',decisions:[a,b]})
const combined=(...titles)=>titles.map(program).join('\n'+documentBreak+'\n')
function checkHold(data){
 assert(data.vet.issues.some(s=>s.includes('Graduate Diploma')),JSON.stringify(data.vet.issues))
 assert.equal(recommendInputs(data,official).work,undefined)
 assert(data.offsets.every(v=>!v.date&&!v.fromDay))
 assert(data.vet.rows.every(v=>!v.date&&!v.points))
 const result=evaluate(sample,{...official,...data.vet.answers},evidence,data)[0]
 assert(result.issues.some(s=>s.includes('Graduate Diploma')))
 assert(result.branches.every(v=>v.issues.some(s=>s.includes('Graduate Diploma'))))
}
for(const title of [gd,'Qualification: Postgraduate Diploma in Marketing','GradDip Marketing','PGDip in Marketing','學歷：研究生文憑','研究生文凭','Award title: Graduate Diploma']){
 checkHold(withStudy(program(title)))
}
for(const title of [ba,'Advanced Diploma of Business']){
 const text=combined(title,gd)
 checkHold(withStudy(text,2))
 checkHold(withStudy(text))
}
assert.equal(withStudy(combined(ba,gd),1).vet.rows[0].date,first.date)
assert.equal(withStudy(combined(gd,ba),2).vet.rows[0].date,first.date)
assert.equal(withStudy(program(ba)+'\nEntry requirements: Graduate Diploma').vet.rows[0].date,first.date)
assert.equal(withStudy(program('Master of Marketing')).vet.rows[0].date,first.date)
const linked=prepare([program(gd),documentBreak,'Subject Credits Grade','MK101 Marketing 6 HD'].join('\n'),example.join('\n').replaceAll('ROLE',sample.name))
const pairing=analyse(sample,official,linked,{choice:'2',completionSource:'1',asOf:'2026-01',decisions:[a,b]})
assert.equal(pairing.education.linked.id,'1')
checkHold(pairing)
const earlyOnly={...a,vetScope:'prior'}
const late=job(20,'2025-01-15','2026-01-14')
const firstJob=job(20,'2019-01-15','2024-01-14')
const scenario=(lines,choices)=>calc(lines,choices,profile(sample),sample,'2018-01-14').vet.rows.find(r=>r.prior).scenario
const preview=scenario([firstJob,late],[earlyOnly,b])
assert.deepEqual(preview,{jobs:[1],exact:true,priorCount:60,first:'2019-01-15 至 2024-01-14',count:12,used:'2025-01-15 至 2026-01-14'})
for(const no of [{vetEligible:'no'},{proof:'no'},{relevant:'no'},{paid:'no'},{hours:'19'}]){
 assert.equal(scenario([firstJob,late],[{...earlyOnly,...no},b]).priorCount,12,JSON.stringify(no))
}
assert.equal(scenario([firstJob,late],[earlyOnly,{...b,vetScope:'prior'}]).count,0)
assert.equal(scenario([firstJob,late],[{...earlyOnly,vetLeave:'2023-01-15 至 2024-01-14'},b]).count,0)
assert.equal(scenario([firstJob,job(20,'2023-01-15','2024-01-14')],[earlyOnly,b]).count,0)
assert.equal(scenario([job(20,'2010-01-15','2015-01-14'),late],[earlyOnly,b]).priorCount,12)
const splitEarly=job(10,'2019-01-15','2024-01-14')
assert.equal(scenario([splitEarly,splitEarly,late],[earlyOnly,{...earlyOnly,vetPosition:'2'},b]).count,12)
assert.equal(scenario([splitEarly,splitEarly,late],[earlyOnly,earlyOnly,b]).count,0)
const evidenceRows=[['版本','職業','分支','依據','模擬關鍵詞','主修線索','通過學分','含線索課程學分','三次逐項','主學歷隔離','排除及否定']]
function verifyExtraStudy(x,p,i,main,second){
 const e=evidence.pages[x.pages[0].slug]
 const topic=e.alignment?.topics[0]
 const term=e.majors[0]||topic.study[0]
 const major='Major: '+term
 const unit='SUP101 '+term+' 6 credits HD'
 const doc=(lines,primary=false)=>[main,'Completion date: 2018-01-14',...(primary?lines:[]),documentBreak,second,'Completion date: 2024-01-14',...(!primary?lines:[])].join('\n')
 const run=(lines,primary=false,extra={},outline='')=>{
  const raw=prepare(doc(lines,primary),'2024-02-01 - 2025-12-31 '+x.name+' paid 38 hours per week'+(topic?'\n'+topic.duty[0]:''),outline)
  return analyse(x,p,raw,{choice:'1',vetExtraGroup:'2',asOf:'2026-01',decisions:[a],...extra})
 }
 const get=r=>r.vet.rows[i].supplement.study
 const lines=[major,unit,'SUP102 General Seminar 3 credits HD']
 const first=run(lines),s=get(first)
 assert.deepEqual(run(lines),first,x.name)
 assert.deepEqual(run(lines),first,x.name)
 assert.equal(s.total,9,x.name+' '+term)
 assert.equal(s.matched,6,x.name+' '+term+' '+JSON.stringify(s))
 assert(s.majors.some(v=>v.line===6),x.name+' '+JSON.stringify(s))
 assert.equal(s.hits[0].line,7)
 const isolated=get(run(lines,true))
 assert.equal(isolated.total,0)
 assert.equal(isolated.matched,0)
 assert(!isolated.majors.some(v=>v.line===2||v.line===3))
 assert.equal(get(run([unit,unit])).matched,6,x.name)
 assert.equal(get(run([unit,unit.replace('6 credits','3 credits')])).matched,0,x.name)
 const outline='Unit code: SUP102\nLearning outcomes: '+term
 assert.equal(get(run([lines[2]],false,{},outline)).matched,3,x.name)
 assert.equal(get(run([lines[2]],false,{courses:{0:{outline:'ignore'}}},outline)).matched,0,x.name)
 assert.equal(get(run([unit.replace(' HD',' F')])).matched,0)
 assert.equal(get(run([unit.replace('SUP101 ','SUP101 Excludes ')])).matched,0)
 assert.equal(get(run(lines,false,{courses:{0:{related:'no'}}})).matched,0)
 assert(!get(run(['Major: Not '+term])).majors.some(v=>v.line===6))
 assert(!first.vet.rows.some((v,j)=>i!==j&&v.supplement))
 evidenceRows.push([ruleVersion,x.name,i+1,s.observed,term,s.majors.map(v=>v.term).join(' / '),s.total,s.matched,'一致','通過','通過'])
}
const extraTable=[['版本','職業','分支','主學歷','額外學歷','主學歷完成','額外完成','認定日試算','三次逐項','遞交後取得','同組重用','其他分支隔離','起算另核']]
const pairStudy=(primary,second,date='2025-12-01')=>[primary,'Completion date: 2015-01-14',documentBreak,second,'Completion date: '+date].join('\n')
function extraCase(x,p,i,history,r,main,second,counsel){
 verifyExtraStudy(x,p,i,main,second)
 const jobText=history[0].replace('ROLE',x.name)
 const run=(title=second,date,choice='1',vetExtraGroup='2')=>analyse(x,p,prepare(pairStudy(main,title,date),jobText),{choice,vetExtraGroup,asOf:'2026-01',decisions:[a]})
 const good=run(),row=good.vet.rows[i]
 assert.deepEqual(run(),good)
 assert.deepEqual(run(),good)
 assert.deepEqual(row.supplement.issues,[],x.name)
 assert.equal(row.date,r.date,x.name)
 assert.equal(row.qualifyingEnd,r.qualifyingEnd)
 assert.equal(row.points.eligible,r.points.eligible)
 const proposed=recommendInputs(good,p)
 if(counsel){
  assert.equal(proposed.vet_award,'gd')
  assert.equal(proposed.vet_grad,'counselling')
  const ambiguous=run('Graduate Diploma of Counselling and Psychotherapy')
  assert.equal(recommendInputs(ambiguous,p).vet_grad,undefined)
  const negative=run('Graduate Diploma of Business without Counselling')
  assert.equal(recommendInputs(negative,p).vet_grad,undefined)
  const majorOnly=run('Graduate Diploma of Human Services\nMajor: Counselling')
  assert.equal(recommendInputs(majorOnly,p).vet_grad,'counselling')
  const mismatch=run('Graduate Diploma of Counselling\nMajor: Psychotherapy')
  assert(mismatch.vet.rows[i].supplement.issues.length&&!mismatch.vet.rows[i].date)
  assert.equal(recommendInputs(mismatch,p).vet_grad,undefined)
 }else assert.equal(proposed.extra,p.extra,x.name)
 const future=run(second,'2026-01-16')
 for(const result of [future,run(second,'2025-05-01\nAward revoked'),run(main,'2015-01-14'),run(second,'2026-01'),run(second,undefined,'1','1'),run(counsel?'Master of Counselling':'Certificate III in Marketing'),run(second,'2025-05-01\nCompletion date: 2024-01-01')]){
  const bad=result.vet.rows[i]
  assert(bad.supplement.issues.length,x.name+' '+JSON.stringify(bad.supplement))
  assert(!bad.date&&!bad.points&&!result.offsets[i].date,x.name)
  assert.deepEqual(bad.supplement.inputs,{})
  assert.deepEqual(result.vet.rows.filter((_,j)=>j!==i),good.vet.rows.filter((_,j)=>j!==i),x.name)
 }
 const report=evaluate(x,{...p,...future.vet.answers},evidence,future).find(v=>v.name.startsWith('VETASSESS'))
 assert(report.branches[i].issues.some(s=>s.includes('额外学历晚于递交日')))
 assert(!report.branches.some((b,j)=>j!==i&&b.issues.some(s=>s.includes('额外学历晚于递交日'))))
 extraTable.push([ruleVersion,x.name,i+1,main,second,'2015-01-14',row.supplement.date,row.date,'一致','暫停','暫停','通過',row.supplement.review?'另核':''])
}
const table=[['版本','職業','分支','適用門檻達標日','資格工作末日','技能認定試算日','認定日起完整月','三次逐項比對','追加十年前月份資料後分支與計分','以研究生文憑申報本科','改選獨立本科後認定日','一般相關前段試算及正式結果隔離']]
let pre=0,holds=0,supplements=0
for(const x of jobs){
 const page=x.pages[0]
 const history=[job(20,'2014-01-15','2026-01-14')]
 for(const [i,path] of page.paths.entries()){
  const rule=vetSpec(page,path)
  const p={...profile(x),...special,degree:rule.degree||'Bachelor',field:rule.field||'related',extra:rule.extra}
  if(rule.manual&&x.name==='Apiarist')p.degree='Certificate III'
  if(rule.manual&&/Counsellor|Psychotherapist/.test(x.name))p.field='other'
  const run=()=>calc(history,[a],p,x,'2015-01-14')
  const result=run(),r=result.vet.rows[i]
  assert.deepEqual(run(),result,x.name)
  assert.deepEqual(run(),result,x.name)
  const extra=calc([old,...history],[b,a],p,x,'2015-01-14')
  assert.deepEqual(extra.vet.rows[i],r,x.name)
  assert.deepEqual(extra.offsets[i],result.offsets[i],x.name)
  assert.equal(extra.vet.answers.total,156)
  assert.equal(result.vet.answers.total,144)
  assert.equal(result.vet.answers.ten,120)
  assert(result.warnings.some(t=>t.includes('跨越十年起点')))
  const end=(2021+(rule.pre?12:rule.need)/12)+'-01-14'
  assert.equal(r.met,end,x.name)
  const year=rule.kind==='post'?2016+rule.need/12:Number(end.slice(0,4))
  assert.equal(r.qualifyingEnd,year+'-01-14',x.name)
  assert.equal(r.date,year+'-01-15',x.name+' '+result.offsets[i].why)
  assert.equal(r.afterMonths,(2026-year)*12,x.name)
  assert.equal(r.points.eligible,r.afterMonths)
  assert.equal(r.points.domestic,r.afterMonths)
  const supplemental=rule.manual&&/Counsellor|Psychotherapist/.test(x.name)
  const titles=supplemental?['Bachelor of Criminology','Graduate Diploma of Counselling']:[p.degree==='Bachelor'?ba:'Qualification: '+p.degree+' in Business',gd]
  const transcript=combined(...titles).replaceAll('2018-12-04','2015-01-14')
  const files=prepare(transcript,history[0].replace('ROLE',x.name))
  const select=(choice,degree)=>analyse(x,{...p,degree},files,{choice,asOf:'2026-01',decisions:[a],beeDate:'2021-01-14'})
  const wrong=select(2,'Bachelor')
  assert(wrong.vet.degreeIssue?.includes('Graduate Diploma'),x.name)
  assert(!wrong.offsets[i].date&&!wrong.vet.rows[i].points,x.name)
  assert.deepEqual(select(2,'Bachelor'),wrong,x.name)
  holds++
  const restored=select(1,p.degree)
  assert(!restored.vet.degreeIssue,x.name)
  assert.equal(restored.vet.rows[i].date,r.date,x.name)
  if(supplemental)supplements++
  if(supplemental||rule.extra)extraCase(x,p,i,history,r,titles[0],supplemental?titles[1]:rule.extra==='Diploma'?'Diploma of Marketing':'Certificate IV in Training',supplemental)
  if(rule.pre){
   pre++
   const early=(rule.need===72?'2019':'2021')
   const declared=[job(20,early+'-01-15','2024-01-14'),late]
   const monthly=[job(20,early+'-01','2023-12'),job(20,'2024-01','2024-12')]
   for(const lines of [declared,monthly]){
    const compare=()=>calc(lines,[earlyOnly,b],p,x,'2018-01-14')
    const check=compare()
    assert.deepEqual(check,compare(),x.name)
    assert.deepEqual(check,compare(),x.name)
    const row=check.vet.rows[i]
    assert.equal(row.scenario.exact,lines===declared)
    assert.equal(row.scenario.priorCount,rule.need-12,x.name)
    assert.equal(row.scenario.count,12,x.name)
    assert.equal(check.vet.answers.total,12,x.name)
    assert.equal(check.vet.answers.recent,12,x.name)
    assert.equal(check.vet.answers.work,12,x.name)
    assert(!row.verified&&!row.date&&!row.points&&!check.offsets[i].date)
    if(lines===declared){
     const form={...p,total:rule.need,ten:rule.need,recent:12,work:12,preOrder:'yes'}
     const branch=evaluate(x,form,evidence,check).find(v=>v.name.startsWith('VETASSESS')).branches[i]
     assert(branch.issues.some(v=>v.includes('仅供前段试算')))
    }
    assert(!check.vet.ordered&&!recommendInputs(check,p).preOrder)
    assert(check.vet.rows.every(v=>v.prior||!v.scenario))
   }

   const old=[job(25,'2001-01-01','2006-12-31'),job(20,'2025-01-15','2026-01-14')]
   for(const dates of [old,old.map(line=>line.replace(/(\d{4}-\d\d)-\d\d/g,'$1'))]){
    const gap=calc(dates,[a,b],p,x,'2020-01-14')
    assert(gap.vet.answers.total>=rule.need)
    assert(gap.vet.answers.ten<rule.need)
    assert(!gap.vet.ordered)
    assert(!gap.offsets[i].date)
    assert(!recommendInputs(gap,p).preOrder)
   }
   const input={...p,preOrder:'yes',total:100,recent:12,ten:rule.need-1}
   assert(vetChecks(page,input)[i].issues.some(s=>s.includes('近十年资格工作尚差 1 个月')))
   assert(!vetChecks(page,{...input,ten:rule.need})[i].issues.length)
  }
  table.push([ruleVersion,x.name,rule.id,r.met,r.qualifyingEnd,r.date,r.afterMonths,'一致','一致','暫停',p.degree==='Bachelor'?restored.vet.rows[i].date:'沿用原分支等級',rule.pre?'日期與月份各三次一致':'不適用'])
 }
}
assert.equal(pre,272)
assert.equal(holds,1182)
assert.equal(extraTable.length,223)
assert.equal(evidenceRows.length,223)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-VET-extra-study.csv'),'\ufeff'+evidenceRows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'))
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-VET-supplement.csv'),'\ufeff'+extraTable.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'))
assert(supplements>=6)
console.log({holds,supplements})
assert.equal(table.length,1183)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-VET-qualification.csv'),'\ufeff'+table.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log('Verified VETASSESS official example, overlaps, leave, 1182 pathways ×3 and 272 ten-year exclusions')

