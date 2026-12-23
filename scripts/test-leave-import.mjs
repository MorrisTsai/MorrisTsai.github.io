import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {evaluate,ruleVersion} from '../pr/rules.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
import {parseJobs} from '../pr/work-ledger.js'
import {localDraft} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'
const line=name=>'2024-01-01 - 2024-12-31 '+name+' paid 38 hours per week'
const draft=(...documents)=>localDraft({normal:documents.map(t=>mask(t)),categories:documents.map(()=>'duties'),local:[]},false).fields.duties
const name='Software Engineer',base=line(name),ex='2024-02-01 至 2024-02-29'
const examples=[
 '\nUnpaid leave: 2024-02-01 - 2024-02-29',
 '\nLeave without pay: February 1, 2024 through February 29, 2024',
 '\nLWOP: 1 February 2024 to 29 February 2024',
 '\n無薪假：2024年2月1日至2024年2月29日',
 '\n部分带薪假：2024-02-01 至 2024-02-29',
 '\n半薪假：2024/02/01 至 2024/02/29',
 '\n2024-02-01 – 2024-02-29 (unpaid leave)',
 '\n2024-02-01 - 2024-02-29 leave without pay',
 '\nUnpaid leave:\n2024-02-01 - 2024-02-29',
 '; half-pay leave: 2024-02-01 to 2024-02-29',
 ' (Unpaid leave: 2024-02-01 to 2024-02-29)'
]
for(const label of examples){
 const r=parseJobs(draft(base+label))
 assert.equal(r.jobs.length,1,label)
 assert.deepEqual([r.jobs[0].title,r.jobs[0].hours,r.jobs[0].paid,r.jobs[0].leaveDraft],[name,'38','yes',ex],label)
}
for(const s of ['Unpaid leave: 01/02/2024 to 29/02/2024','Paid leave: 2024-02-29','Annual leave: 2024-02-01 - 2024-02-29','Unpaid leave: 2024-02-30','無薪假：2024年2月至2024年4月']){
 const r=parseJobs(draft(base+'\n'+s))
 assert.equal(r.jobs.length,1,s)
 assert.match(r.jobs[0].leaveDraft,/待核/,s)
}
const orphan=parseJobs(draft(base,'LWOP: 2024-02-29'))
assert.equal(orphan.jobs.length,1)
assert(!orphan.jobs[0].leaveRows)
assert(orphan.warnings.some(s=>s.includes('未能归属')))
const full=parseJobs(draft(base+'\nFully paid leave: 2024-02-01 to 2024-02-29'))
assert.equal(full.jobs[0].leaveDraft,'')
assert.equal(full.jobs[0].paid,'yes')
assert.equal(parseJobs('Unpaid leave: 2024-01-01 - 2024-12-31').jobs.length,0)
assert.equal(parseJobs('2024-01-01 - 2024-12-31 Software Engineer unpaid 38 hours per week').jobs[0].paid,'no')
const out=[['版本','職業','機構','任職筆數','休假行','核算結果','自動與手填一致','三次重播']]
let tested=0
for(const x of rows){
 const work=draft(line(x.name)+examples[x.i%examples.length])
 const parsed=prepare('Completion date: 2023-12-31',work)
 const job=parsed.employment.jobs[0]
 assert.equal(parsed.employment.jobs.length,1,x.name)
 assert.equal(job.leaveDraft,ex,x.name)
 assert.equal(job.paid,'yes',x.name)
 const docs=draft(line(x.name)+'\nUnpaid leave: 2024-01-31',line(x.name)+'\nLWOP: 2024-12-01')
 assert.deepEqual(parseJobs(docs).jobs.map(j=>[j.source,j.leaveRows[0].source,j.leaveDraft]),[[1,2,'2024-01-31'],[4,5,'2024-12-01']])
 const authorities=x.authorities.filter(v=>v.startsWith('ACS')||v.startsWith('VETASSESS'))
 if(!authorities.length){
  out.push([ruleVersion,x.name,x.authorities.join('/'),1,job.leaveRows[0].source,'只測文件解析','不適用','不適用'])
  continue
 }
 for(const authority of authorities){
 const acs=authority.startsWith('ACS'),key=acs?'acsLeave':'vetLeave'
 const profile={authority,acsPath:'post',post:'days',vet_submission:'2025-01-01',gate_ACS_submission:'2025-01-01',degree:'Bachelor',field:'related'}
 const run=(data,edit={})=>analyse(x,profile,data,{asOf:'2024-12',decisions:[{proof:'yes',eligibility:'yes',relevant:'yes',vetEligible:'yes',...edit}]})
 const r=run(parsed)
 assert.deepEqual(run(parsed),r)
 assert.deepEqual(run(parsed),r)
 const manual=run(prepare('Completion date: 2023-12-31',line(x.name)),{[key]:ex})
 const metric=v=>acs?v.days.verified.total:v.vet.answers.work
 assert.equal(metric(r),acs?337:11,x.name)
 assert.deepEqual(acs?r.days:r.vet,acs?manual.days:manual.vet)
 assert.deepEqual(recommendInputs(r,profile),recommendInputs(manual,profile))
 assert.equal(metric(run(parsed,{[key]:''})),acs?366:12)
 const unknown=prepare('Completion date: 2023-12-31',draft(line(x.name)+'\nPaid leave: 2024-02-10'))
 const held=run(unknown)
 assert.equal(held.periods.checked,0)
 assert.equal(metric(run(unknown,{[key]:'2024-02-29'})),acs?365:11)
 assert.equal(metric(run(unknown,{[key]:''})),acs?366:12)
 tested++
 out.push([ruleVersion,x.name,authority,1,job.leaveRows[0].source,metric(r)+(acs?'天':'個月'),'一致','一致'])
 }
}
assert.equal(new Set(out.slice(1).map(r=>r[1])).size,new Set(rows.map(x=>x.name)).size)
assert.equal(out.length,716)
assert.equal(tested,397)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-leave-import.csv'),'\ufeff'+out.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log(ruleVersion,'714 occupation titles, two-file line ownership, 397 reviews ×3, corrections and manual equivalence passed')


// Titles above and below a standalone period must retain the date anchor
// even when a further dated leave entry follows the weekly hours.
let layouts=0
for(const x of rows)for(const title of [x.name,x.cn])for(const above of [true,false]){
 const period='2024-01-01 - 2024-12-31'
 const text=(above?title+'\n'+period:period+'\n'+title)+'\npaid 38 hours per week\nUnpaid leave: 2024-02-01 to 2024-02-29'
 const jobs=parseJobs(draft(text)).jobs
 assert.equal(jobs.length,1)
 const [j]=jobs
 assert(j.title)
 assert.deepEqual([j.source,j.hours,j.paid,j.leaveDraft,j.leaveRows[0].source],[above?2:1,'38','yes',ex,4],title)
 layouts++
}
assert.equal(layouts,2856)
for(const x of rows)for(const title of [x.name,x.cn]){
 const normal=[mask(line(title)+'\n進修假：2024-02-29\n進修：CPD 12 hours')]
 const {duties,other}=localDraft({normal,categories:['duties'],local:[]},false).fields
 assert.equal(other,'進修:CPD 12 hours',title)
 const {jobs}=parseJobs(duties)
 assert.equal(jobs.length,1,title)
 assert.deepEqual(jobs[0].leaveRows,[{source:2,status:'review',value:'2024-02-29',pay:'unknown',category:'study'}],title)
}
console.log('714 × 2 titles separated study leave from CPD')
console.log(layouts,'bilingual layouts retained leave and job line positions')
