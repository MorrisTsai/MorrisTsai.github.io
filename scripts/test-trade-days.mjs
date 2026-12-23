import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {initialise,analyse,prepare,recommendInputs} from '../pr/assessment-record.js'
import {osap} from '../pr/osap.js'
import {osapCode} from '../pr/offshore.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const trades=all.filter(x=>x.authorities.some(a=>a.startsWith('TRA')))
const chef=trades.find(x=>x.name==='Chef')
const employee={msaType:'employee',region:'au',relevant:'yes',proof:'yes',msaSource:'yes',msaPay:'yes',msaDocs:{auEmployee:{period:{tax:true,slips:3}}}}
const nominated={osRole:'nominated',base:38,relevant:'yes',proof:'yes',osWritten:'yes'}
const dates=['2023-01-16 - 2024-06-10','2024-06-11 - 2026-01-15']
const run=(x=chef,traPath='msa',lines=dates,decisions,hrs=[],fields={},closed='2026-02')=>{
 const profile={authority:x.authorities.find(a=>a.startsWith('TRA')),traPath,gate_TRA_visa:'ordinary',gate_TRA_passport:'other',gate_TRA_osBasis:'vet',gate_TRA_osVersion:'yes',osType:osap[osapCode(x)]==='*'?'lf':'nf',gate_TRA_submission:'2026-01-16',gate_TRA_osDate:'2026-01-16',...fields}
 const jobs=lines.map((s,i)=>s+' '+x.name+' paid '+(hrs[i]??38)+' hours per week').join('\n')
 const parsed=prepare('',jobs)
 const report=analyse(x,profile,parsed,{asOf:closed,decisions:decisions||lines.map(()=>traPath==='msa'?employee:nominated)})
 return {report,s:report.msa||report.offshore,fields:recommendInputs(report,profile)}
}
const rows=[['版本','職業','路徑','是否允許帶入','累計月','近期月','累計達標日','近期達標日','逐項比對']]
for(const x of trades)for(const path of ['msa',...(osap[osapCode(x)]?['os1','os2']:[])]){
 const {s,fields,report}=run(x,path)
 const {daily}=s
 for(let n=0;n<2;n++)assert.deepEqual(run(x,path),{s,fields,report})
 assert.equal(s.total,36,x.name)
 assert.equal(s.currency,36)
 assert.equal(daily.from,'2023-01-16')
 assert.equal(daily.until,'2026-01-15')
 assert.equal(daily.total.days,1096)
 assert.equal(daily.recent.met,'2024-01-15')
 assert.equal(daily.total.met,path==='os1'&&s.route.licensed?'':'2026-01-15')
 assert.equal(daily.total.calendar.length,36)
 assert.deepEqual(daily.total.calendar[16].jobs,[{job:1,days:26,fraction:1},{job:2,days:5,fraction:1}])
 assert.equal(report.periods.checked,36)
 assert.equal(fields.fte,s.route.blocked?undefined:36)
 assert.equal(fields.currency,s.route.blocked?undefined:36)
 rows.push([ruleVersion,x.name,path,s.route.blocked?'否':'是',s.total,s.currency,daily.total.met,daily.recent.met,'三次一致'])
}
assert.equal(rows.length,199)
for(const path of ['msa','os1','os2']){
 const base=path==='msa'?employee:nominated
 const check=(...args)=>run(chef,path,...args).s
 assert.equal(check([dates[0],dates[1].replace('06-11','06-12')]).total,35)
 assert.equal(check([dates[0],dates[1].replace('06-11','06-09')]).total,36)
 assert.equal(check([dates[0],dates[1].replace('06-11','06-09')]).overlap,true)
 assert.equal(check([...dates].reverse()).total,36)
 assert.equal(check(dates,undefined,[19,19]).total,18)
 assert.equal(check(['2023-01-16 - 2026-01-14']).total,35)
 assert.equal(check(['2023-01-16 - 2026-01-15'],undefined,[],{},'2025-12').total,35)
 assert.equal(check(['2023-01-16 - Present'],[base]).total,0)
 assert.equal(check(['2023-01-16 - Present'],[{...base,current:true}]).total,36)
 assert.equal(check(['2023-01-16 - 2026-01-15'],[{...base,proof:'no'}]).total,0)
 assert.equal(check(['2023-01-16 - 2026-01-15'],[{...base,relevant:'no'}]).total,0)
 assert.equal(check(['2024-02-01 - 2024-02-10','2024-02-11 - 2024-02-29']).total,1)
 assert.equal(check(['2024-02-01 - 2024-02-10','2024-02-11 - 2024-02-29'],undefined,[19,38]).daily.total.amount,24/29)
 assert.equal(check(['2025-01-31 - 2025-02-28']).total,1)
 assert.equal(check(['2025-01-31 - 2025-02-27']).total,0)
 assert.equal(check(['2023-01-16 - 2026-01-15'],[{...base,endDay:'2025-02-29'}]).total,0)
 assert.equal(check(['2023-01-16 - 2026-01-15'],[{...base,end:'2024-01'}]).total,12)
 const mixed=check(['2024-01 - 2024-12','2025-01-01 - 2025-12-31'])
 assert(mixed.daily.mixed)
 assert.equal(mixed.total,24)
}
const docs={registration:true,bank:true,tax:true}
const self={...employee,region:'off',msaType:'self',base:40,msaDocs:{offSelf:{2023:docs,2024:docs,2025:docs,2026:docs}}}
const span=['2023-01-16 - 2026-01-15']
const full=run(chef,'msa',span,[self])
assert.equal(full.s.total,34)
assert.equal(full.s.currency,36)
assert.equal(full.s.daily.total.days,1096)
assert.deepEqual(full.report.entries[0].msa.rows.map(r=>r.key),['2023','2024','2025','2026'])
for(const year of [2023,2024,2025,2026]){
 const bad=structuredClone(self)
 delete bad.msaDocs.offSelf[year]
 const r=run(chef,'msa',span,[bad])
 assert.equal(r.s.daily.total.days,1096-({2023:350,2024:366,2025:365,2026:15})[year])
 assert.equal(r.fields.gate_TRA_pay,undefined)
}
const os=run(chef,'os2',[...span,...span],[{...nominated,osRole:'related'},nominated],[38,19]).s
assert.equal(os.total,36)
assert.equal(os.currency,18)
assert.equal(os.daily.total.rows[0].job,1)
assert.equal(os.daily.recent.rows[0].job,2)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-TRA-days.csv'),'\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('TRA calendar dates: 138 MSA and 60 OSAP ×3, evidence years, role separation, exact windows, leap day, adjacent and overlapping jobs passed')
// Independent per-day reference for concurrent employment. Each run has
// one base job plus seven irregular jobs covering parts of a leap year.
const iso=n=>new Date(Date.UTC(2024,0,1+n)).toISOString().slice(0,10)
let seed=43
const next=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n}
for(let pass=0;pass<64;pass++){
 const jobs=[{start:0,end:365,h:10,base:40}]
 for(let i=1;i<=7;i++){
  const start=next(365)
  jobs.push({start,end:start+next(366-start),h:1+next(50),base:30+next(15)})
 }
 const calc=list=>run(chef,'msa',list.map(j=>iso(j.start)+' - '+iso(j.end)),list.map(j=>({...employee,base:j.base})),list.map(j=>j.h)).s.daily
 const result=calc(jobs),reverse=calc(jobs.toReversed())
 for(const name of ['total','recent']){
  const values=Array.from({length:366},(_,i)=>Math.min(1,Math.max(...jobs.filter(j=>j.start<=i&&j.end>=i).map(j=>j.h/(name==='recent'?38:j.base)))))
  let expected=0
  for(let m=0;m<12;m++){
   const lo=(Date.UTC(2024,m,1)-Date.UTC(2024,0,1))/86400000
   const hi=(Date.UTC(2024,m+1,1)-Date.UTC(2024,0,1))/86400000
   const value=values.slice(lo,hi).reduce((n,v)=>n+v,0)/(hi-lo)
   assert(Math.abs(result[name].calendar[m].fraction-value)<1e-12)
   assert(Math.abs(reverse[name].calendar[m].fraction-value)<1e-12)
   expected+=value
  }
  assert.equal(result[name].months,Math.floor(expected+1e-8))
  for(const service of [result,reverse]){
   const actual=service[name].rows.flatMap(v=>Array(1+(Date.parse(v.to)-Date.parse(v.from))/86400000).fill(v.fraction))
   assert.deepEqual(actual,values)
  }
 }
}
console.log('64 schedules × 366 days, both denominators and both input orders match independent daily reference')
const splitRows=[['版本','職業','路徑','培訓','門檻','僅完整月','比例折算','近期','達標日','少一天','需核實']]
for(const x of trades){
 const licensed=osap[osapCode(x)]==='*'
 const scenarios=[['msa','',36]]
 if(osap[osapCode(x)])scenarios.push(['os2','',36],['os1',licensed?'lf':'nf',licensed?48:36],['os1',licensed?'ln':'nn',licensed?72:60])
 for(const [path,osType,need] of scenarios){
  const year=2026-need/12
  const split=[year+'-01-01 - '+year+'-01-16',year+'-02-01 - 2026-01-15']
  const calc=lines=>run(x,path,lines,undefined,[],{osType})
  const result=calc(split),{daily}=result.s
  const short=calc([split[0].replace('-01-16','-01-15'),split[1]])
  const reverse=calc(split.toReversed())
  for(let i=0;i<2;i++)assert.deepEqual(calc(split),result)
  for(const v of [daily,reverse.s.daily]){
   assert.equal(v.total.wholeOnly,need-1)
   assert.equal(v.total.rest,31)
   assert.equal(v.total.months,need)
   assert.equal(v.total.met,'2026-01-15')
   assert.equal(v.total.dependsOnPartial,true)
   assert.equal(v.recent.months,need===36?35:36)
   assert.equal(v.recent.met,need===36?'2024-01-30':'2024-01-15')
   assert.deepEqual(v.total.calendar.filter(r=>r.partial).map(r=>r.fraction),[16/31,15/31])
  }
  assert.equal(short.s.total,need-1)
  assert.equal(short.s.daily.total.met,'')
  assert.equal(short.s.daily.total.dependsOnPartial,false)
  assert.equal(result.fields.fte,result.s.route.blocked?undefined:need)
  const p={authority:x.authorities.find(a=>a.startsWith('TRA')),traPath:path,osType,fte:String(need),currency:'36'}
  const problems=evaluate(x,p,evidence,result.report)[0].issues.join(',')
  assert.match(problems,/累计年资须确认不足月折算/)
  if(need===36)assert.match(problems,/近期申报与核实工作记录不同/)
  splitRows.push([ruleVersion,x.name,path,osType,need,daily.total.wholeOnly,daily.total.months,daily.recent.months,daily.total.met,short.s.total,'是'])
 }
}
assert.equal(splitRows.length,229)
for(const path of ['msa','os1','os2']){
 const split=['2024-12-01 - 2024-12-16','2025-02-01 - 2026-01-15']
 const r=run(chef,path,split).s.daily.recent
 assert.equal(r.months,12);assert.equal(r.wholeOnly,11);assert(r.dependsOnPartial)
 assert.equal(r.met,'2026-01-15')
 const half=run(chef,path,split,undefined,[19,19]).s.daily.recent
 assert.equal(half.months,6);assert.equal(half.met,'')
 const leap=run(chef,path,['2024-02-01 - 2024-02-14','2024-03-01 - 2024-03-16']).s.daily.total
 assert.equal(leap.months,0)
 assert(Math.abs(leap.amount-14/29-16/31)<1e-10)
 const overlap=run(chef,path,[...split,split[0]],undefined,[19,38,38]).s.daily.recent
 assert.equal(overlap.months,12);assert.equal(overlap.days,r.days);assert.equal(overlap.met,r.met)
}
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-TRA-split-228.csv'),'\ufeff'+splitRows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('228 interrupted employment scenarios x3, reverse order, partial-day thresholds, separate recent service and confirmation passed')
// Interrupted schedules within individual civil months. Independent day-by-day
// oracle calculates the crossing date even within a mid-month rate change.
for(let trial=0;trial<32;trial++){
 const dates=[],hours=[],decisions=[]
 const expected=[{n:0,met:''},{n:0,met:''}]
 for(let i=0;i<34;i++){
  const dt=new Date(Date.UTC(2023,1+i,1)),label=dt.toISOString().slice(0,7)
  const days=new Date(Date.UTC(2023,2+i,0)).getUTCDate()
  const stop=days-1-next(6),first=1+next(stop-1)
  const h=[10+next(36),10+next(36)]
  const base=[32+next(12),32+next(12)]
  const day=d=>label+'-'+String(d).padStart(2,'0')
  dates.push(day(1)+' - '+day(first),day(first+1)+' - '+day(stop))
  hours.push(...h)
  for(const b of base)decisions.push({...employee,base:b})
  for(let d=1;d<=stop;d++)for(const [idx,e] of expected.entries()){
   const k=d<=first?0:1
   e.n+=Math.min(1,h[k]/(idx?38:base[k]))/days
   if(idx&&!e.met&&e.n+1e-8>=12)e.met=day(d)
  }
 }
 for(const reverse of [false,true]){
  const order=a=>reverse?a.toReversed():a
  const {daily}=run(chef,'msa',order(dates),order(decisions),order(hours)).s
  for(const [idx,v] of [daily.total,daily.recent].entries()){
   assert(Math.abs(v.amount-expected[idx].n)<1e-8)
   assert.equal(v.met,expected[idx].met)
   assert.equal(v.wholeOnly,0)
   assert.equal(v.calendar.length,34)
   assert.equal(v.rest,v.days)
  }
 }
}
console.log('32 interrupted schedules, changing hours, exact crossing dates and reversed order match independent daily reference')
let thresholds=0
for(const x of trades){
 const licensed=osap[osapCode(x)]==='*'
 const scenarios=[['msa','',36]]
 if(osap[osapCode(x)])scenarios.push(['os2','',36],['os1',licensed?'lf':'nf',licensed?48:36],['os1',licensed?'ln':'nn',licensed?72:60])
 for(const [path,osType,need] of scenarios){
  const begin=(2026-need/12)+'-01-16'
  for(const [day,delta] of [[14,-1],[15,0],[16,0]]){
   const dates=[begin+' - 2026-01-'+day]
   const {s,fields}=run(x,path,dates,undefined,[],{osType})
   assert.equal(s.total,need+delta,x.name)
   assert.equal(s.daily.total.met,delta?'':'2026-01-15',path+' '+x.name)
   assert.equal(s.daily.recent.met,'2024-01-15')
   assert.equal(s.currency,36+delta)
   assert.equal(fields.fte,s.route.blocked?undefined:need+delta)
   if(path!=='msa')assert.equal(s.gap,-delta||0)
   thresholds++
  }
 }
}
assert.equal(thresholds,684)
console.log(thresholds+' one day below, on and after the date threshold, 36/48/60/72 months')
