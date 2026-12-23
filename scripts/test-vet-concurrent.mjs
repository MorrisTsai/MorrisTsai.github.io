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
const report=[['版本','職業','分支','前段月數','後段月數','工作達標日','試算日','試算日起天數','三次結果']]
for(const x of jobs){
 const page=x.pages[0]
 const pair=[job(12),job(8)]
 for(const [i,path] of page.paths.entries()){
  const rule=vetSpec(page,path)
  const p={...profile(x),...special,degree:rule.degree||'Bachelor',field:rule.field||'related',extra:rule.extra}
  if(rule.manual&&x.name==='Apiarist')p.degree='Certificate III'
  if(rule.manual&&/Counsellor|Psychotherapist/.test(x.name))p.field='other'
  const replay=()=>calc(pair,[a,b],p,x)
  const result=replay()
  for(let n=0;n<2;n++)assert.deepEqual(replay(),result,x.name)
  const v=result.vet,row=v.rows[i],end=(2021+(rule.pre?12:rule.need)/12)+'-01-14'
  assert.deepEqual(v.answers,{total:120,ten:120,recent:60,work:60},x.name)
  assert.equal(v.coverage.combined.length,1)
  assert.equal(v.coverage.combined[0].hours,20)
  assert.equal(row.verified,true,x.name)
  assert.equal(row.priorCount+row.count,rule.need)
  assert.equal(row.met,end)
  assert.equal(row.qualifyingEnd,end,x.name)
  assert.equal(row.date,end.slice(0,8)+'15',x.name+' '+result.offsets[i].why)
  assert.equal(row.after,row.date?(Date.parse('2026-01-14')-Date.parse(end))/86400000:null,x.name)
  assert.equal(result.offsets[i].eligible,row.date?0:null)
  assert.equal(recommendInputs(result,p).work,60)
  report.push([ruleVersion,x.name,rule.id,row.priorCount,row.count,row.met,row.date,row.after??'需另核','一致'])
 }
 for(const [lines,decisions] of [[[job(11),job(8)],[a,b]],[[job(12),job(12)],[a,a]],[[job(12),job(8)],[a,{...b,proof:'no'}]],[[job(12),job(8)],[a,{...b,vetScope:'close',vetCode:'225111'}]]]){
  const result=calc(lines,decisions,profile(x),x)
  assert.equal(result.vet.answers.total,0,x.name)
  assert(!result.vet.verified)
  assert.equal(recommendInputs(result,profile(x)).total,undefined)
 }
}
for(const [slug,degree] of [['diver','Bachelor'],['apiaristbeekeeper','Certificate III']]){
 const x=jobs.find(x=>x.pages[0].slug===slug)
 const n=x.pages[0].paths.findIndex(r=>r.manual)
 const base={...profile(x),...special,degree}
 const run=(changes={},bee='2024-02-29',completion='2025-09-01')=>calc([job(22)],[a],{...base,...changes},x,completion,bee)
 const row=(...args)=>run(...args).vet.rows[n]
 for(const specialAward of ['','no'])assert.equal(row({specialAward}).date,'')
 if(slug==='diver'){
  assert.equal(row().date,'2023-01-15')
  assert.equal(row({vet_card:'2024-02-29'}).date,'2024-02-29')
  for(const changes of [{vet_card:''},{vet_card:'2026-01-16'},{vet_expires:'2026-01-15'},{vet_expires:'2024-03-04'},{other:'ADAS Card suspended'},{other:'ADAS Diver Card valid from 2024-02-29 expires 2027-12-31'}])assert.equal(row(changes).date,'')
  const en='ADAS Diver Card valid from 2023-01-01, expires 2027-12-31'
  const cn='ADAS 潛水員卡 有效期自 2023年1月1日 有效期至 2027年12月31日'
  const inputs=(other,edit={})=>{
   const p={...base,vet_card:'',vet_expires:'',other,...edit}
   const v=recommendInputs(run(p),p)
   assert(!v.specialAward)
   return [v.vet_card,v.vet_expires]
  }
  for(const text of [en,cn,en+' · '+cn])assert.deepEqual(inputs(text),[base.vet_card,base.vet_expires])
  for(const text of [en+' · '+en.replace('2023','2022'),en.replace('2023-01-01','01/04/2023'),en.replace('valid from','issued'),en.replace(',',' · '),en+' revoked'])assert.deepEqual(inputs(text),[undefined,undefined])
  assert.deepEqual(inputs(en,{vet_card:'2024-01-01'}),[undefined,undefined])
 }else{
  assert.equal(row().date,'2024-02-29')
  for(const day of ['','2023-02-29','2026-02-01'])assert.equal(row({},day).date,'')
  assert.equal(row({degree:'Bachelor'}).date,'')
  assert.equal(row({field:'other'}).date,'')
 }
}
assert.equal(jobs.length,362)
assert.equal(report.length,1183)
const from='2021-01-15',end='2022-01-14'
const part=job(12,from,end)
const withSecond=(s,e)=>calc([part,job(8,s,e)])
const year=withSecond(from,end)
assert.equal(year.vet.rows[0].date,'2022-01-15')
assert.equal(year.vet.answers.work,12)
assert.equal(withSecond('2021-01-16',end).vet.answers.work,11)
assert.equal(withSecond(from,'2022-01-13').vet.answers.work,11)
assert.equal(withSecond('2022-01-15','2023-01-14').vet.answers.work,0)
assert.equal(calc([part,job(8,from,end,'unpaid')]).vet.answers.work,0)
assert.equal(calc([part,job(8,from,end)],[a,a]).vet.coverage.conflicts.length,1)
assert.equal(calc([part,job(8,from,end)],[a,proof]).vet.coverage.pending.length,1)
assert.equal(calc([part,job(8,from,end)],[a,b],profile(sample),sample,from).vet.answers.work,11)
const later={...profile(sample),vet_submission:'2026-01-16'}
assert.equal(calc([part,job(8,from,end)],[a,b],later).vet.answers.work,11)
const months=calc([job(12,'2021-02','2022-01'),job(8,'2021-02','2022-01')])
assert.equal(months.vet.answers.work,12)
assert(!months.vet.rows[0].date)
assert.equal(calc([part,job(8,from,end),job(20,from,end)],[a,b,proof]).vet.answers.work,12)
const chain=calc([part,job(8,from,'2021-08-18'),job(8,'2021-08-19',end)],[a,b,b])
assert.equal(chain.vet.answers.work,12)
assert.equal(chain.vet.rows[0].date,'2022-01-15')
const gap=calc([part,job(8,from,'2021-08-18'),job(8,'2021-08-20',end)],[a,b,b])
assert.equal(gap.vet.answers.work,11)
assert(!gap.vet.rows[0].date)
const ordered=calc([job(20,'2020-01-15','2026-01-14')],[proof])
const last=ordered.vet.rows.at(-1)
assert.equal(last.first,'2020-01-15 至 2025-01-14')
assert.equal(last.used,'2025-01-15 至 2026-01-14')
assert.equal(last.met,'2026-01-14')
assert(!calc([job(20,'2020-01-16','2026-01-14')],[proof]).vet.ordered)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-VET-concurrent.csv','\ufeff'+report.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('VETASSESS concurrent service · 362 occupations, 1182 paths ×3, exclusions, day windows and ordered blocks passed')


// Independent calendar-day oracle for rotating pairs and triples. Each
// position is distinct and attested. The sweep must not bridge a gap.
import {vetCoverage} from '../pr/vet-service.js'
import {asMonth} from '../pr/work-ledger.js'
const stamp=n=>new Date(Date.UTC(2024,0,1+n)).toISOString().slice(0,10)
const coverage=list=>vetCoverage(list.map(([start,end,h,id])=>({vetReady:true,startDay:stamp(start),endDay:stamp(end),hours:String(h),vetPosition:String(id)})),{vetSubmission:'2025-01-01',vetClosed:'2024-12'},asMonth('2024-12'),asMonth)
let seed=14613
const next=limit=>{seed=(seed*16807)%2147483647;return seed%limit}
for(let i=0;i<128;i++){
 const list=Array.from({length:3+next(9)},(_,j)=>{
  const start=next(366)
  return [start,Math.min(365,start+next(170)),1+next(25),j+1]
 })
 const actual=coverage(list),reversed=coverage(list.toReversed())
 assert.deepEqual(actual.total,reversed.total)
 const target=[]
 for(let n=0;n<366;n++){
  const h=list.filter(([a,b])=>a<=n&&b>=n).reduce((s,v)=>s+v[2],0)
  if(h>=20)target.push(stamp(n))
 }
 const days=actual.ranges.flatMap(row=>Array.from({length:row.to-row.from+1},(_,n)=>new Date((row.from+n)*86400000).toISOString().slice(0,10)))
 assert.deepEqual(days,target,'coverage '+i)
 assert.equal(actual.total.days,target.length)
}
assert.equal(coverage([[0,365,10,1],[0,365,5,2],[0,365,5,3]]).total.days,366)
assert.equal(coverage([[0,365,10,1],[0,365,5,2],[0,365,5,2]]).total.days,0)
assert.equal(coverage([[0,365,10,1],[0,365,5,2],[0,365,4.99,3]]).total.days,0)
assert.equal(coverage([[0,365,10,1],[0,365,10,2],[31,49,9,2]]).total.days,347)
console.log('128 schedules × 366 calendar days and reversed inputs, simultaneous thirds and conflicting weekly hours verified')

