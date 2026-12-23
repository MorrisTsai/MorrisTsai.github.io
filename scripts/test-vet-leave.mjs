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
const output=[['版本','職業','分支','休假後總月數','近五年','學歷後近五年','達標日','認定後天數','三次逐項比對']]
const leave='2021-02-15 至 2021-03-02\n2021-02-22 至 2021-03-14'
for(const x of jobs){
 const page=x.pages[0]
 const pair=[job(12),job(8)]
 for(const [i,path] of page.paths.entries()){
  const rule=vetSpec(page,path)
  const p={...profile(x),...special,degree:rule.degree||'Bachelor',field:rule.field||'related',extra:rule.extra}
  if(rule.manual&&x.name==='Apiarist')p.degree='Certificate III'
  if(rule.manual&&/Counsellor|Psychotherapist/.test(x.name))p.field='other'
  const run=()=>calc(pair,[{...a,vetLeave:leave},b],p,x)
  const result=run()
  assert.deepEqual(run(),result)
  assert.deepEqual(run(),result)
  assert.equal(result.entries[0].vetBreaks.days,28)
  const v=result.vet,row=v.rows[i]
  assert.deepEqual(v.answers,{total:119,ten:119,recent:59,work:59},x.name)
  assert.deepEqual(v.coverage.short,[{from:'2021-02-15',to:'2021-03-14',jobs:[2],hours:8}])
  assert.equal(v.coverage.combined.length,2)
  assert.equal(v.coverage.combined[0].to,'2021-02-14')
  assert.equal(v.coverage.combined[1].from,'2021-03-15')
  assert.equal(recommendInputs(result,p).work,59)
  const need=rule.pre?12:rule.need
  const met=need>59?'':(2021+need/12)+'-02-14'
  assert.equal(row.met,met,x.name)
  if(row.date)assert.equal(row.after,(Date.parse('2026-01-15')-Date.parse(row.date))/86400000)
  output.push([ruleVersion,x.name,rule.id,v.answers.total,v.answers.recent,v.answers.work,row.met,row.after??'待核','一致'])
 }
 const alternate=calc([job(8),job(12)],[b,{...a,vetLeave:leave}],profile(x),x)
 assert.equal(alternate.vet.answers.work,59)
 const together=calc(pair,[{...a,vetLeave:leave},{...b,vetLeave:leave}],profile(x),x)
 assert.equal(together.vet.answers.work,59)
 assert.equal(together.vet.coverage.short.length,0)
 const restored=calc([...pair,job(20,'2021-02-15','2021-03-14')],[{...a,vetLeave:leave},b,proof],profile(x),x)
 assert.equal(restored.vet.answers.work,60)
 assert.equal(restored.vet.coverage.short.length,0)
 assert.deepEqual(restored.vet.coverage.sources,[
  {from:'2016-01-15',to:'2021-02-14',jobs:[1,2]},
  {from:'2021-02-15',to:'2021-03-14',jobs:[3]},
  {from:'2021-03-15',to:'2026-01-14',jobs:[1,2]}
 ])
 const single=calc([job(38)],[{...a,vetLeave:'2024-02-01 至 2024-02-29'}],profile(x),x)
 assert.equal(single.entries[0].vetBreaks.days,29)
 assert.equal(single.periods.checked,118)
 const bad=calc([job(38)],[{...a,vetLeave:'2023-02-29'}],profile(x),x)
 assert.equal(bad.periods.checked,0)
 assert(bad.vet.issues.some(s=>s.includes('排除日期无效')))
}
assert.equal(jobs.length,362)
assert.equal(output.length-1,1182)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-vet-leave.csv','\ufeff'+output.map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log(ruleVersion,jobs.length,'VETASSESS roles',output.length-1,'paths ×3 with leave and overlapping part-time jobs passed')
// Independent daily comparison, including reversed evidence order, clipped
// dates, duplicate absences, rotating part-time roles and the leap day.
const iso=n=>new Date(Date.UTC(2024,0,n+1)).toISOString().slice(0,10)
let seed=91871
const next=n=>{seed=(seed*16807)%2147483647;return seed%n}
const days=Array.from({length:366},(_,n)=>iso(n))
for(let i=0;i<128;i++){
 const cutoff=90+next(277)
 const plan=Array.from({length:2+next(5)},(_,k)=>{
  const first=next(60),last=200+next(166),h=3+next(21)
  const skip=Array.from({length:2+next(5)},()=>{
   const start=first+next(last-first)
   return [start,Math.min(last,start+next(46))]
  })
  skip.push(skip[0])
  return {first,last,h,skip,id:k+1}
 })
 const eligible=(j,d)=>j.first<=d&&d<=j.last&&!j.skip.some(([a,b])=>a<=d&&b>=d)
 const expected=days.filter((_,d)=>d<cutoff&&plan.reduce((v,j)=>v+(eligible(j,d)?j.h:0),0)>=20)
 for(const list of [plan,plan.toReversed()]){
  const lines=list.map(j=>job(j.h,iso(j.first),iso(j.last)))
  const decisions=list.map(j=>({...a,vetPosition:String(j.id),vetLeave:j.skip.map(([a,b])=>iso(a)+' 至 '+iso(b)).join('\n')}))
  const result=calc(lines,decisions,{...profile(sample),vet_submission:iso(cutoff)})
  const sources=result.vet.coverage.sources||[]
  const observed=[]
  for(const row of sources){
   for(const [n,day] of days.entries())if(day>=row.from&&day<=row.to){
    observed.push(day)
    let hours=0
    for(const id of row.jobs){
     assert(eligible(list[id-1],n))
     hours+=list[id-1].h
    }
    assert(hours>=20)
   }
  }
  assert.deepEqual(observed,expected,'schedule '+i)
 }
}
console.log('128 leave schedules × 366 dates, both orders and contributing roles passed')

