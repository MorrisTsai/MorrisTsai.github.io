import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse} from '../pr/assessment-record.js'
import {parseJobs} from '../pr/work-ledger.js'
import {stabilise} from '../pr/structure.js'
import {documentBreak} from '../pr/course-ledger.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const x=rows.find(r=>r.name==='Developer Programmer')
const a='2021-01 - 2022-12',b='2023-01 - 2023-12'
const run=(s,decisions=[])=>analyse(x,{authority:'ACS',degree:'Bachelor',acsPath:'general',ict:'major',field:'related'},prepare('',s),{asOf:'2025-12',qualification:'2020-12',decisions})
for(const row of rows)for(const t of [row.name,row.cn])for(const before of [true,false]){
 const section=(title,date,h)=>[...(before?[title,date]:[date,title]),'paid '+h+' hours per week'].join('\n')
 const first=section(x.name,a,18),second=section(t,b,38)
 const s=first+'\n'+second
 const structured=stabilise(s,[s],[])
 assert.equal(structured.values.map(v=>v.text).join('\n'),s,t)
 const jobs=parseJobs(s).jobs
 assert.equal(jobs.length,2,t)
 assert.deepEqual(jobs.map(j=>[j.title,j.start,j.end,j.hours,j.body,j.detached]),[[x.name,'2021-01','2022-12','18',first.replaceAll('\n',' · '),false],[t.normalize('NFKC'),'2023-01','2023-12','38',second.normalize('NFKC').replaceAll('\n',' · '),false]],t)
}
const block=x.name+'\n'+a+'\npaid 38 hours per week\nAccountant (General)\n'+b+'\npaid 16 h/week'
assert.equal(run(block).periods.total,24)
const separated=parseJobs(block+'\n'+documentBreak+'\n'+block)
assert.deepEqual(separated.jobs.map(j=>[j.headingLine,j.source]),[[1,2],[4,5],[8,9],[11,12]])
const job=h=>a+' '+x.name+' paid '+h
for(const h of ['12–38 hours per week','12-38 hrs/week','15 to 25 hours per week','between 10 and 30 h/week','up to 38 hrs/week','20 h/week or less','weekly hours: 12–38','平均每週 38 小時','每周 12 至 38 小时','18 hrs/week or 30 hrs/week','hours per week: 12 to 30','<30 h/week','19,50 hours per week']){
 const s=job(h)
 assert.equal(run(s).periods.total,0,h)
 assert.equal(parseJobs(s).jobs[0].hours,'',h)
}
for(const h of ['38 hrs/wk','38 hours a week','hours per week: 38','每週工時：38 小時','weekly hours: 38','38 hours per week working with various teams']){
 assert.equal(run(job(h)).periods.total,24,h)
}
assert.equal(run(job('12–38 hours per week'),[{hours:'24',paid:'yes'}]).periods.total,24)
for(const h of ['not paid','non-paid','不帶薪','無償'])assert.equal(run(a+' '+x.name+' '+h+' 30 h/week').periods.total,0,h)
assert.equal(parseJobs(job('38 h/week in Australia and overseas employment')).jobs[0].region,'')
assert.equal(parseJobs(job('38 h/week not in Australia')).jobs[0].region,'')
assert.equal(parseJobs(job('38 h/week 澳洲境內')).jobs[0].region,'au')
assert.equal(parseJobs(job('每週12至38小時')).jobs[0].conflict,true)
console.log('714 titles × two languages × two layouts, hours, evidence anchors, pay and manual correction passed')


import {mask} from '../pr/mask.js'
import {localDraft} from '../pr/intake-transfer.js'
const intake=s=>localDraft({normal:[mask(s)],categories:['duties'],local:[]},false).fields.duties
for(const row of rows)for(const t of [row.name,row.cn]){
 const s=t+'\n01.01.2021 - 31.12.2022\npaid 38 h/week\n'+x.name+'\n01-2023 - 12-2023\npaid 24 hours per week'
 const jobs=parseJobs(intake(s)).jobs
 assert.deepEqual(jobs.map(j=>[j.title.toLowerCase(),j.start,j.end,j.hours]),[[t.normalize('NFKC').toLowerCase(),'2021-01','2022-12','38'],[x.name.toLowerCase(),'2023-01','2023-12','24']],t)
}
for(const pair of ['01-01-2021 - 31-12-2022','01.01.2021 - 31.12.2022','2021.01 - 2022.12','01-2021 - 12-2022','01/01/2021 - 31/12/2022','2021-01-01-2022-12-31','2021-01 - 2022-12']){
 const s=x.name+'\n'+pair+'\npaid 38 hours per week'
 assert.equal(run(intake(s)).periods.total,24,pair)
}
assert.equal(run(intake(x.name+'\n02.01.2021 - 10.12.2022\npaid 38 h/week')).periods.total,0)
for(const s of ['Tel: 01-2021 - 12-2022','Phone: 2021-01 - 2022-12','+61 400 111 222','31.02.2021 - 31.12.2022','01.2021-12.2022','01-02.2021 - 01-02.2022']){
 assert(mask(s).includes('[号码]'),s)
}
for(const s of ['Fernvale Primary School Teacher','Early Childhood (Fernvale Primary School) Teacher','Fernvale University','Kaiako Kura Kaupapa Maori (Fernvale Primary School Teacher)'])assert(!mask(s).includes('Fernvale'))
assert(!mask('Early Childhood (Pre-primary School) Teacher','Childhood').includes('Childhood'))
console.log('1428 masked title transfers, 7 date formats, ambiguous dates, numbers and school redaction passed')


import {readFileSync} from 'node:fs'
import {allResults} from '../pr/assessment-record.js'
const sample=readFileSync(new URL('demo-work-layout.txt',import.meta.url),'utf8')
function* replay(){
 const draft=intake(sample)
 assert(!/Sample Person|400 111|Fernvale/.test(draft))
 const p=prepare('Bachelor of Computing',draft)
 assert.deepEqual(p.employment.jobs.map(j=>[j.title,j.hours,j.conflict]),[['Early Childhood (Pre-primary School) Teacher','38',false],['Developer Programmer','',true]])
 for(const [code,[summary,branches]] of allResults(p,'2025-12')){
  for(const branch of branches){
   assert.deepEqual(branch.entries.map(e=>e.slice(1,5)),[['2021-01','2022-12','2021-01-01','2022-12-31'],['2023-01','2023-12','','']],code)
   assert.equal(branch.entries[1][8],0,code)
   assert.equal(branch.entries[1][9],false,code)
  }
  yield [code,[summary,branches]]
 }
}
const first=new Map(replay())
assert.equal(first.size,714)
for(let round=2;round<=3;round++){
 const seen=new Set()
 for(const [id,result] of replay()){
  assert.deepEqual(result,first.get(id),id)
  seen.add(id)
 }
 assert.equal(seen.size,714)
}
console.log('Masked two-role CV, all 714 occupations and every branch × 3, field-level replay passed')


const wrappedPeriod='1st January 2021\n–\n31st December 2022'
const wrappedJob=x.name+'\n'+wrappedPeriod+'\npaid 38 hrs p/w'
for(const pair of [wrappedPeriod,'January 1st, 2021 -\nDecember 31st, 2022','2021-01-01\nto 2022-12-31','Jan. 1st, 2021 to Dec. 31st, 2022','2021年1月1日\n至\n2022年12月31日']){
 const text=intake(x.name+'\n'+pair+'\npaid 38 hrs p/w')
 const [j]=parseJobs(text).jobs
 assert.deepEqual([j.source,j.headingLine,j.title,j.startDay,j.endDay,j.hours],[2,1,x.name,'2021-01-01','2022-12-31','38'],pair)
 assert.equal(run(text).periods.total,24,pair)
}
for(const h of ['38 hrs pw','38 hrs p.w.','38 h/w','38 小時/週','weekly working hours: 38'])assert.equal(run(job(h)).periods.total,24,h)
for(const h of ['-38 hrs per week','38 hrs/wk or 15 hrs p/w','weekly hours: 38,5','每週 38 小時左右','18–38 hrs p/w','38 hrs p/w\n'+'Duty\n'.repeat(18)+'weekly hours: 15']){
 assert.equal(parseJobs(job(h)).jobs[0].hours,'',h)
 assert.equal(run(job(h)).periods.total,0,h)
}
for(const no of ['2020-01-01 to 2021-12-150','Marching 2020 to Mayhem 2021','Jan 2021 - Presently','1th January 2021 to 31st December 2022','2021-01-21 - 2021-01-10','Jan 2021\n'+documentBreak+'\n- Dec 2022','Jan 2021\nDec 2022']){
 const jobs=parseJobs(x.name+' '+no+' paid 38 hrs p/w').jobs
 assert(!jobs.some(j=>!j.invalid),no)
}
const linked=parseJobs(x.name+' 1st January 2021\n- 31st December 2022 paid 38 hrs p/w\nPayroll period: 2021-01-01 to 2021-01-31\nUnpaid leave: 2021-06-01 to 2021-06-10\nAccountant (General)\n2023-01\n–\n2023-12\npaid 17 h/w').jobs
assert.equal(linked.length,2)
assert.equal(linked[0].payDraft,'2021-01-01 to 2021-01-31')
assert.equal(linked[0].leaveRows[0].source,4)
assert.deepEqual([linked[1].headingLine,linked[1].source,linked[1].title,linked[1].hours],[5,6,'Accountant (General)','17'])
assert.equal(linked[1].payDraft,undefined)
assert.equal(run(intake(wrappedJob+'\n'+wrappedJob)).periods.total,24)
const reference172=new Map(allResults(prepare('',intake(wrappedJob)),'2025-12'))
assert.equal(reference172.size,714)
for(const [id,[,branches]] of reference172)for(const branch of branches){
 assert.deepEqual(branch.entries.map(e=>e.slice(1,5)),[['2021-01','2022-12','2021-01-01','2022-12-31']],id)
}
for(let trial=1;trial<3;trial++)assert.deepEqual(new Map(allResults(prepare('',intake(wrappedJob)),'2025-12')),reference172)
console.log('Wrapped dates, ordinal days, weekly hour conflicts, late corrections and anchor isolation ×714 ×3 passed')
