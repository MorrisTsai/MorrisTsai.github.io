import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {ruleVersion} from '../pr/rules.js'
import {submittedEvidence,shortlistCheck} from '../pr/submitted.js'
import {documentBreak} from '../pr/course-ledger.js'
import {analyse,initialise,prepare,selectProgram,recommendInputs} from '../pr/assessment-record.js'
import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
import {submittedRank} from '../pr/submitted.js'
import {buildFinder} from '../pr/search.js'
import {payStatus} from '../pr/evidence-status.js'
const asOf='2025-12',search=buildFinder(all,index)
const rank=(study,...work)=>submittedRank(all,search,evidence,{study,work},asOf)
const base='2023-01 - 2024-12 Software Engineer 38 hours per week'
const study='Bachelor of Computer Science\nCompletion date: 2022-04-30\nFIT101 Software Engineering 6 credits HD'
const pending=study+'\nQualification status: withdrawn'
for(const v of ['Paid: No','Paid = false','Paid: 0','not paid','no remuneration','paid · 志願者','paid · 不帶薪','帶薪：否','带薪：否','paid · 義工','paid · without pay'])assert.equal(payStatus(v),'no',v)
for(const v of ['Paid: Yes','paid Volunteer Coordinator','paid · no employment gaps','有薪','paid, did not work overtime'])assert.equal(payStatus(v),'yes',v)
for(const v of ['Paid: unknown','Paid: pending','not hired','未獲聘用'])assert.equal(payStatus(v),'',v)
for(const line of ['Not awarded: 2024-01-01','Awarded: 2024-01-01 (revoked)','Award status: pending\nAwarded: 2024-01-01','未完成日期：2024-01-01','Completion date: 2024-01-01\nQualification status: withdrawn','学位已撤销','未取得學位','Program status: in progress']){
 const p=prepare('Bachelor of Computer Science\n'+line,'')
 assert.equal(p.completion,'',line)
 assert.equal(p.exact,'',line)
 assert(p.awardHold,line)
}
for(const v of ['Award status: withdrawn','Qualification: revoked','Degree: not awarded','Graduation status: not completed','Completion status: incomplete','Qualification Status: Deferred','學位狀態：尚未授予','Awarded: No','Awarded: false','Not completed on 2024-01-01']){
 const p=prepare(study+'\n'+v,'')
 assert.equal(Object.keys(p.programDates).length,1,v)
 assert.equal(p.exact,'',v)
 assert.equal(p.awardHold,true,v)
}
for(const line of ['FIT501 Database Systems 6 credits withdrawn','Unit status: incomplete','Incomplete transcript','Subject status: pending']){
 const p=prepare(study+'\n'+line,'')
 assert.equal(p.exact,'2022-04-30',line)
}
const clean=base+' paid'
const multi=prepare(pending+'\n'+documentBreak+'\n'+study,[base+' paid · did not work as Software Engineer',clean].join('\n'+documentBreak+'\n'))
assert.equal(selectProgram(multi,1).completion,'')
assert.equal(selectProgram(multi,2).exact,'2022-04-30')
assert.equal(multi.employment.jobs.length,1)
assert.equal(multi.employment.jobs[0].paid,'yes')
for(const v of ['Paid: No','Paid = false','paid · did not work as Software Engineer','paid · 未曾任職','paid · unemployed','paid · work experience: none','paid · volunteer','paid · no remuneration']){
 assert(!rank('',base+' '+v).some(m=>m.row.name==='Software Engineer'),v)
}
assert(rank('',clean).some(m=>m.row.name==='Software Engineer'))
assert(!rank(pending).some(m=>m.row.name==='Software Engineer'))
const blockedTrade='SIT30821 Certificate III in Commercial Cookery\nAward status: revoked'
assert(!rank(blockedTrade).some(m=>m.tradeSupport))
const table=[['版本','清冊序號','職業','評估機構','薪資否定','未任職','學位撤銷','重跑']]
for(const [i,x] of all.entries()){
 const title='2023-01 - 2024-12 '+x.name+' 38 hours per week'
 const source={study:pending,work:[title+' Paid: No',title+' paid\nEmployment: none']}
 const execute=()=>submittedEvidence([x],source,asOf)[0]
 const result=execute()
 assert.deepEqual(execute(),result,x.name)
 assert.deepEqual(execute(),result,x.name)
 if(result.special){
  table.push([ruleVersion,i+1,x.name,'特殊或歷史','不適用','不適用','不適用',3])
  continue
 }
 const raw=prepare(pending,source.work.join('\n'+documentBreak+'\n'))
 assert.equal(raw.employment.jobs.length,1,x.name)
 for(const b of result.branches){
  assert.equal(b.jobs.length,1,x.name)
  assert.equal(b.jobs[0].paid,'no',x.name)
  assert.equal(b.months,0,x.name)
  assert.equal(b.checked,0,x.name)
  assert.equal(b.programs[0].awardHold,true,x.name)
  assert(b.gaps.some(v=>v.includes('暂停采用该学历')),x.name)
  const p={authority:b.authority}
  const a=analyse(x,p,raw,{asOf})
  assert.deepEqual(recommendInputs(a,p),{},x.name)
  assert(a.education.warnings.some(v=>v.includes('未授予')),x.name)
  table.push([ruleVersion,i+1,x.name,b.authority,'0 個月','已排除','暫停帶入',3])
 }
}
assert.equal(table.length,733)
console.log('Evidence status · 714 occupations, 732 branches ×3, work, pay, award and source separation passed')
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-evidence-status.csv'),'\ufeff'+table.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))

