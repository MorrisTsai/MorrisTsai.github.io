import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse,allResults,recommendInputs,completionSources} from '../pr/assessment-record.js'
import {documentBreak,courses} from '../pr/course-ledger.js'
import {parseJobs} from '../pr/work-ledger.js'
import {localDraft,sourceMap,combineEvidence,planTransfer,workConflict,matchSources} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'
import {tradeAward,tradeRef} from '../pr/trade.js'
import {qualifications} from '../pr/tra-reference.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const demo=id=>readFileSync(new URL('demo-transfer-'+id+'.txt',import.meta.url),'utf8').trim()
const data={normal:['Melbourne','degree','second','firstjob','nextjob'].map((v,i)=>i?mask(demo(v)):v),categories:['background','study','study','duties','duties'],local:[]}
const parsed=localDraft(data,false)
const {study,duties}=parsed.fields
const p=prepare(study,duties)
assert.deepEqual(p.edu.rows.map(r=>[r.program,r.code,r.credit]),[[1,'CS101',12],[1,'CS102',6],[1,'CS103',6],[2,'FN101',6],[2,'FN102',6]])
assert.equal(p.exact,'')
assert.equal(p.completion,'')
assert.equal(p.programDates[1].exact,'2021-07-01')
assert.equal(p.programDates[2].exact,'2023-12-31')
assert.equal(prepare(study.replace('Completion date: 2023-12-31',''),duties).exact,'')
assert.equal(prepare(data.normal[1],duties).completion,'2021-07')
assert.equal(p.employment.jobs.length,2)
assert.deepEqual(p.employment.jobs.map(j=>j.hours),['','24'])
const cut='\n'+documentBreak+'\n'
const splitJobs=parseJobs('2020-01 - 2020-06 Accountant'+cut+'30 hours per week\n2020-09 - 2021-02 Cook')
assert.equal(splitJobs.jobs[0].hours,'')
assert.equal(splitJobs.jobs[1].source,4)
assert.equal(courses('Subject Credits Grade\nCS101 Software development 6 HD'+cut+'CS102 Programming 6 HD').rows[1].credit,null)
const none=localDraft(data,true)
assert(!none.fields.duties)
const src=sourceMap(parsed.text,data.normal)
assert.deepEqual(combineEvidence(parsed.records,src),parsed.fields)
assert.equal(sourceMap('edited',data.normal),null)
assert.equal(planTransfer({study,duties},{study:'mine'},{study:15000,duties:15000}).write.study,undefined)
assert.deepEqual(planTransfer({study,duties},{},{study:3,duties:15000},['duties']).write,{})
assert(workConflict({elements:{duties:{value:' '},ten:{value:1}}}))
assert(!workConflict({elements:{duties:{value:' '},ten:{value:0}}}))
const records=data.normal.map((text,i)=>({text,part:data.categories[i]}))
assert.equal(matchSources(records,false,duties).work.length,2)
assert(matchSources(records,false,duties).text.includes('Financial accounting'))
assert.equal(matchSources(records,true,duties).work.length,0)
const x=rows.find(r=>r.name==='Software Engineer')
const calc=choice=>analyse(x,{authority:'ACS'},p,{asOf:'2025-12',choice,completed:p.programDates[choice]?.exact||'',qualification:p.programDates[choice]?.completion||''})
assert.deepEqual(calc('1').education.summaries.map(v=>v.total),[24,12])
assert.equal(calc('1').days.completion,'2021-07-01')
assert.equal(calc('2').days.completion,'2023-12-31')
assert(!calc('').days.completion)
const one=['Bachelor of Computer Science','Major: Information Technology','Subject Credits Grade','CS101 Software Engineering 6 HD','CS102 Software Development 6 P','Completion date: 2021-07-01']
const two=['Master of Data Science','Major: Data Science','Subject Credits Grade','DS201 Data Analytics 12 P','DS202 Statistical Modelling 12 C','Completion date: 2023-12-31']
const combined=prepare([...one,...two].join('\n'),'2021-07-02 - 2024-12-31 Software Engineer paid 38 hours per week')
const otherFiles=prepare(one.join('\n')+cut+two.join('\n'))
assert.deepEqual(combined.programDates,otherFiles.programDates)
assert.equal(combined.exact,'')
assert.deepEqual(combined.programLines,{1:one,2:two})
const badDates=['Completion date: 2023-02-29','Completion date: 02/04/2023','Completion date: 2022-03-03\nCompletion date: 2022-03-05','Expected completion date: 2024-09-30','預計畢業日期：2024年9月30日']
for(const d of badDates){
 const record=prepare(d)
 assert(!record.exact&&!record.completion,d)
}
assert.equal(prepare('Date of completion:\n29 Feb 2024').exact,'2024-02-29')
assert.equal(prepare('Awarded 15 June 2024\nCompletion date: 2024-05-02').completion,'2024-05')
assert.equal(prepare('Awarded 15 June 2024').exact,'')
assert.equal(prepare('完成日期：2024年3月').completion,'2024-03')
const zh=prepare('學位：資訊工程學士\nCS101 程式設計 6 學分 通過\n完成日期：2020年5月1日\n學位：資料科學碩士\nDS201 統計 6 學分 通過\n完成日期：2022年6月30日')
assert.equal(zh.programDates[1].exact,'2020-05-01')
assert.equal(zh.programDates[2].exact,'2022-06-30')
const form={authority:'ACS',acsPath:'post',post:'days',gate_ACS_study:'b3'}
const options={asOf:'2025-12',decisions:[{proof:'yes',eligibility:'yes',relevant:'yes'}]}
const scoped=(choice,extra={})=>analyse(x,form,combined,{...options,choice,...extra})
for(const choice of ['','unknown','__proto__']){
 const r=scoped(choice)
 assert.equal(r.acsSummary,null)
 assert(evaluate(x,form,evidence,r)[0].courseHold)
 assert.equal(r.offsets.length,0)
 assert(!r.days.completion)
 assert(!recommendInputs(r,form).gate_ACS_ratio)
}
assert.equal(scoped('1').days.verified.total,1279)
assert.equal(scoped('2').days.verified.total,366)
assert.equal(scoped('2',{completed:'2024-01-01'}).days.verified.total,365)
assert.equal(scoped('2',{completed:''}).days.verified.total,0)
assert.equal(scoped('2',{qualification:'2021-01'}).days.verified.total,0)
const selected=scoped('2',{courses:{0:{credit:77},2:{credit:8}}})
assert.equal(selected.acsSummary.total,20)
assert.deepEqual(selected.education.summaries.map(v=>v.total),[83,20])
// Keep the selected transcript and jobs fixed. Alter every academic fact in
// the other degree, including the date, and compare the actual decisions.
const unrelated=['Bachelor of Marketing','Major: Marketing','Subject Credits Grade','MK100 Marketing 30 P','MK101 Sales 36 N','Completion date: 2010-01-02']
const variation=choice=>prepare([...(choice==='1'?one:unrelated),...(choice==='2'?two:unrelated)].join('\n'),combined.duties.join('\n'))
const alternatives={'1':variation('1'),'2':variation('2')}
function decisions(r,p){
 const {education,...rest}=r
 const active=v=>String(v.program)===education.selected
 return {rest,subjects:education.rows.filter(active),summary:education.summaries.filter(active),inputs:recommendInputs(r,p)}
}
const matrix=[['版本','序號','職業','機構','學歷組','原文起行','原文末行','逐項比對','替換未選學歷後核算結果']]
for(const [i,item] of rows.entries()){
 if(item.conflict)continue
 for(const authority of item.authorities)for(const choice of ['1','2']){
  const params={authority,acsPath:'general',gate_ACS_study:'b3'}
  const run=()=>analyse(item,params,combined,{asOf:'2025-12',choice})
  const r=run(),first=choice==='1',expected=first?one:two
  assert.deepEqual(r.studyLines.map(row=>row.text),expected)
  assert.equal(r.studyLines[0].i,first?1:7)
  assert.equal(r.education.selected,choice)
  assert.deepEqual(r.education.summaries.map(v=>v.total),[12,24])
  if(r.days)assert.equal(r.days.completion,first?'2021-07-01':'2023-12-31')
  if(r.dataStudy)assert.equal(r.dataStudy.ds,first?'itMajor':'dsMajor')
  if(r.acsSummary)assert.equal(r.acsSummary.total,first?12:24)
  for(const report of Object.values(r))if(Array.isArray(report?.courses))for(const row of report.courses)if(row.program!=null&&row.code&&/^(?:CS10|DS20)/.test(row.code))assert.equal(String(row.program),choice,item.name)
  for(let n=0;n<2;n++)assert.deepEqual(run(),r,item.name)
  const altered=analyse(item,params,alternatives[choice],{asOf:'2025-12',choice})
  assert.deepEqual(decisions(altered,params),decisions(r,params),item.name+' '+authority+' group '+choice)
  matrix.push([ruleVersion,i+1,item.name,authority,choice,r.studyLines[0].i,r.studyLines.at(-1).i,'一致','一致'])
 }
}
assert.equal(matrix.length,1417)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-program-selection.csv','\ufeff'+matrix.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('708 authority branches x two same-file degrees x 3, dates, line numbers, subject scope, title and post-study windows passed')
let byMajor=0
for(const item of rows.filter(r=>r.pages.length)){
 const terms=item.pages.flatMap(pg=>evidence.pages[pg.slug].majors)
 if(!terms.length)continue
 const title=terms.find(t=>!/[\n·]|\b(?:not|without|excluding|excluded?|never|minor|aspiring|planned|incomplete|withdrawn)\b/i.test(t))
 assert(title,item.name)
 const source=prepare(['Bachelor of General Studies','Major: '+title,'GEN101 Foundation 6 credits HD','Completion date: 2020-01-31','Master of General Studies','Major: Unlisted Example','GEN201 Research 6 credits P','Completion date: 2024-12-31'].join('\n'))
 const vet=choice=>analyse(item,{authority:'VETASSESS'},source,{choice,asOf:'2025-12'}).vet.study
 assert(vet('1').matches.some(m=>m.line===2),item.name+' '+title)
 assert.equal(vet('2').matches.length,0,item.name)
 assert.equal(vet('').matches.length,0,item.name)
 byMajor++
}
assert.equal(byMajor,324)
const youth=rows.find(r=>r.name==='Youth Worker')
const placement=prepare([...one,'Youth work placement 1: 400 hours completed, 2018-01-01 to 2018-06-30',...two].join('\n'))
const youthForm={authority:'Community Work Australia',cwaType:'recognised',gate_Community_placement:'yes',gate_Community_equivalent:'yes',gate_Community_submission:'2025-06-01',gate_Community_award:'2021-07-01'}
const hours=choice=>analyse(youth,youthForm,placement,{choice,asOf:'2025-12'}).cwa.inputs.gate_Community_youth
assert.equal(hours('1'),400)
assert.equal(hours('2'),undefined)
assert.equal(hours(''),undefined)
console.log(byMajor+' listed VETASSESS majors and youth placement bound to the selected qualification')
const certificate=['Bachelor of Computer Science','Major: Data Science','Completion date: 2021-07-01']
const academic=one.slice(0,-1)
const pairText=(left=certificate,right=academic)=>left.join('\n')+cut+right.join('\n')
const pair=prepare(pairText(),combined.duties.join('\n'))
const paired=(choice,completionSource='',record=pair)=>analyse(x,form,record,{...options,choice,completionSource})
assert.deepEqual(pair.edu.rows.map(r=>r.program),[2,2])
assert.deepEqual(completionSources(pair,'2').map(r=>r.id),['1'])
assert(!paired('').days.completion)
assert(!paired('2').days.completion)
assert.equal(paired('1').days.completion,'2021-07-01')
assert.equal(paired('1').acsSummary,null)
assert.equal(paired('1').education.summaries[0].total,0)
assert.equal(paired('1').education.summaries[0].ratio,null)
assert(!recommendInputs(paired('1'),form).gate_ACS_ratio)
assert(!recommendInputs(paired(''),form).gate_ACS_ratio)
assert.equal(paired('2','1').days.verified.total,1279)
assert.equal(paired('2','1').education.linked.exact,'2021-07-01')
assert.equal(paired('2','1').acsSummary.total,12)
assert.deepEqual(paired('2','1').studyLines.map(v=>v.text),academic)
assert.equal(paired('2','1').studyLines[0].i,5)
assert(!paired('2','2').days.completion)
assert(!paired('2','__proto__').days.completion)
assert(!paired('2','1',prepare(pairText(certificate,two.slice(0,-1)))).days.completion)
for(const date of ['Expected completion date: 2021-07-01','Awarded 1 July 2021','Completion date: 2021-07','Completion date: 2021-02-29','Completion date: 2021-01-01\nCompletion date: 2021-02-01']){
 assert.equal(completionSources(prepare(pairText([certificate[0],date])),'2').length,0,date)
}
assert.equal(completionSources(prepare(pairText(certificate,one)),'2').length,0)
assert.equal(completionSources(prepare(pairText(certificate,[...academic,'Completion date: 2020-10'])),'2').length,0)
assert.equal(completionSources(prepare(pairText(certificate,academic.slice(1))),'2').length,1)
const noSubjects=prepare([...certificate,...two.slice(0,2),two.at(-1)].join('\n'))
assert.equal(noSubjects.edu.rows.length,0)
assert.deepEqual(Object.keys(noSubjects.programDates),['1','2'])
assert(!noSubjects.exact)
assert.equal(paired('2','',noSubjects).days.completion,'2023-12-31')
const zhOnly=prepare('資訊工程學士\n完成日期：2022年12月31日\n學位：電腦科學碩士\n畢業日期：2024年6月1日')
assert.equal(zhOnly.programDates[2].exact,'2024-06-01')
for(const text of ['Example University','Major: Data Science','Expected completion date: 2024-01-01','Bachelor of','Master degree preferred','Qualification: pending'])assert.deepEqual(Object.keys(prepare(text).programDates),[],text)
const awards=[['版本','序號','英文名稱','機構','僅學位證書','獨立成績單','本人確認配對','跨組隔離']]
for(const [i,item] of rows.entries()){
 if(item.conflict)continue
 for(const authority of item.authorities){
  const params={...form,authority}
  const run=(choice,completionSource='')=>analyse(item,params,pair,{asOf:'2025-12',choice,completionSource})
  const only=run('1'),transcript=run('2'),attached=run('2','1')
  assert(only.education.summaries[0].titleOnly)
  assert.equal(only.education.summaries[0].ratio,null)
  assert.deepEqual(only.studyLines.map(v=>v.text),certificate)
  assert.deepEqual(attached.studyLines,transcript.studyLines)
  assert.equal(attached.education.linked.id,'1')
  assert.deepEqual(attached.education.summaries,transcript.education.summaries)
  assert(!transcript.education.linked)
  if(attached.days){
   assert.equal(attached.days.completion,'2021-07-01')
   assert(!transcript.days.completion)
   assert(!recommendInputs(only,params).gate_ACS_ratio)
  }
  if(attached.dataStudy)assert.equal(attached.dataStudy.ds,'itMajor')
  assert.deepEqual(run('2','1'),attached)
  awards.push([ruleVersion,i+1,item.name,authority,'無學分比率','未帶入證書日期','2021-07-01','一致'])
 }
}
assert.equal(awards.length,709)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-award-selection.csv','\ufeff'+awards.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('708 authority branches, award-only records, consent-bound completion dates, rejected mismatches and no credit transfer passed')
const credentials=[...new Map(Object.values(qualifications).flat().map(([id,title])=>[id,title]))]
assert.equal(credentials.length,110)
const checks=[['版本','資格代碼','名稱','順序','證書所屬組','完成日','與另一份成績單分開']]
for(const [id,title] of credentials){
 for(const prefix of ['',id+' ',id+' - ']){
  const credential=[prefix+title,'Completion date: 2020-02-29']
  for(const order of [1,2]){
   const parsed=prepare(order===1?pairText(credential,academic):pairText(academic,credential))
   assert.equal(parsed.edu.ranges[order]?.titleOnly,true,prefix+title)
   assert.equal(parsed.programDates[order].exact,'2020-02-29')
   assert.equal(parsed.programDates[3-order].exact,'')
   assert.deepEqual(parsed.edu.rows.map(r=>r.program),[3-order,3-order])
   assert.equal(completionSources(parsed,String(3-order)).length,0)
   checks.push([ruleVersion,id,title,prefix||'無前綴',order,parsed.programDates[order].exact,'一致'])
  }
 }
}
for(const title of ['BSc Computer Science','B.Sc. (Hons) Computing','MSc in Data Science','BEng (Electrical Engineering)','MBA Business Administration','LLB Law','PhD Computer Science']){
 const p=prepare(pairText([title,'Completion date: 2022-03-05'],academic))
 assert.equal(p.edu.ranges[1].titleOnly,true,title)
 assert.equal(p.programDates[1].exact,'2022-03-05')
}
for(const label of ['BA 2020','BA required','BSc student','MSc candidate','BSc pending','MSc in progress','Certificate IV preferred','CS123 Software 6 credits HD']){
 assert(!prepare(label).edu.ranges[1]?.titleOnly,label)
}
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-trade-award-files.csv','\ufeff'+checks.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('110 TRA award titles x 3 heading forms x both file orders, short university titles and negative cases passed')
let mappings=0
for(const role of rows.filter(r=>r.authorities.some(a=>a.startsWith('TRA')))){
 const authority=role.authorities.find(a=>a.startsWith('TRA'))
 const profile={authority,traPath:'msa',gate_TRA_visa:'ordinary',gate_TRA_passport:'other',gate_TRA_submission:'2026-01-01'}
 for(const [id,title] of tradeRef(role).options||[]){
  const heading=id+' '+title
  const expected=tradeAward(role,heading)
  for(const order of [1,2]){
   const award=[heading,'Completion date: 2020-02-29']
   const parsed=prepare(order===1?pairText(award,academic):pairText(academic,award))
   const run=choice=>analyse(role,profile,parsed,{asOf:'2026-01',choice:String(choice)})
   const selected=run(order)
   assert.deepEqual(selected.awardCue,expected,role.name+' '+heading)
   assert.equal(run(3-order).awardCue,null)
   assert.equal(run('').awardCue,null)
   if(expected&&!selected.msa.route.blocked)assert.equal(recommendInputs(selected,profile).gate_TRA_course,expected.choice)
  }
  mappings++
 }
}
console.log(mappings+' TRA occupation/credential mappings, isolated from unrelated transcripts in both orders')
const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const replay=()=>{
 const {fields}=localDraft(data,false)
 return new Map([...allResults(prepare(fields.study,fields.duties),'2025-12')].map(([key,[common,branches]])=>{
  assert.deepEqual(common[1].map(v=>v.total),[24,12],key)
  for(const b of branches){
   assert.deepEqual(b.education.map(v=>v.total),[24,12],key)
   assert.equal(b.entries.length,2,key)
  }
  return [key,sha([common,branches])]
 }))
}
const first=replay()
assert.equal(first.size,714)
for(let round=2;round<=3;round++)assert.deepEqual(replay(),first)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-transfer.csv',['version,index,sha256',...[...first].map(([k,h])=>[ruleVersion,k,h].join(','))].join('\n')+'\n')
console.log('Two separate transcripts and two work files · 714 professions and all branches × 3, document boundaries, hours, manual edits, completion dates passed')
