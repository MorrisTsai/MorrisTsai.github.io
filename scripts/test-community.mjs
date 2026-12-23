import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {profiles,relevance} from '../pr/relevance.js'

import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {stabilise} from '../pr/structure.js'
import {writeFileSync} from 'node:fs'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)

import {community,communityTitles} from '../pr/community.js'
const authority='Community Work Australia',items=all.filter(x=>x.authorities.includes(authority))
assert.equal(items.length,7)
const pool=profiles(all,index,evidence)
const csv=['version,code,branch,threshold,total,current,recent,manager5,manager2,first,last,exactDays,exactMonths,overlapDays']
const gates=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>['gate_Community_'+k,String(v)]))
const base={authority,degree:'Bachelor',cwaType:'related',...gates({submission:'2026-01-01',award:'2019-12-31'})}
const proof={proof:'yes',relevant:'yes',cwaLevel:'yes',cwaDoc:'letter'}
const scoreSets=[
 ['ielts',[7,7,7,7],[7,7,7,7]],['pte',[65,65,65,65],[58,76,59,69]],['c1',[185,185,185,185],[175,194,179,193]],['toefl',[24,23,24,27],[22,24,22,26]],
 ['celpip',null,[9,8,8,10]],['lc',null,[67,82,71,78]],['met',null,[61,59,63,74]]
]
for(const x of items){
 const c=x.codes['2013'],mg=c==='134214'
 assert(community[c])
 for(const alias of communityTitles[c])assert.equal(relevance(alias,pool.get(x.name)).related,'direct',alias)
 const issues=p=>evaluate(x,{...base,...p},evidence)[0].issues.join('\n')
 const report=(body,decisions,p={},study='')=>analyse(x,{...base,...p},prepare(study,body),{asOf:'2026-06',fullTime:40,decisions})
 const job=(a,b,h=30)=>a+' - '+b+' '+x.name+' paid '+h+' hours per week'
 const approved={...proof,cwaRole:mg?'manager':'direct'}
 const prev={...approved,cwaDoc:'stat',cwaRole:mg?'senior':'direct'}
 const body=job('2018-01','2023-12',15)+'\n'+job('2024-01','2025-12')
 const decisions=[prev,approved]
 const types=mg?{management:36}:c==='272613'?{approved:0,recognised:0,related:24}:c==='411711'?{approved:0,recognised:0,related:12}:{approved:0,related:12,non:24,...(c==='411716'?{recognised:0}:{})}
 if(!mg)assert.deepEqual(Object.keys(rules(x,evidence)[0].fields.find(f=>f.key==='cwaType').values).sort(),Object.keys(types).sort())
 const exactRun=(a='2024-03-15',b='2025-03-14',h=30,p={})=>report(job(a,b,h),[approved],p)
 const check=exactRun()
 for(let i=0;i<2;i++)assert.deepEqual(exactRun(),check)
 assert.deepEqual([check.cwa.total,check.cwa.totals.days,check.cwa.timeline[0].from,check.cwa.timeline.at(-1).to],[12,365,'2024-03-15','2025-03-14'])
 assert.equal(exactRun(undefined,undefined,15).cwa.total,6)
 assert.equal(exactRun(undefined,'2025-03-13').cwa.total,11)
 assert.equal(exactRun(undefined,undefined,30,gates({award:'2024-03-15'})).cwa.total,11)
 assert.equal(exactRun(undefined,undefined,30,gates({award:'2024-03-14'})).cwa.total,12)
 const claimed={...base,[mg?'welfareTotal':'cwaWork']:'13'}
 assert.match(evaluate(x,claimed,evidence,check)[0].issues.join(','),/申报与核实记录不同/)
 const concurrent=report(job('2024-03-15','2025-03-14')+'\n'+job('2024-03-15','2025-03-14',15),[prev,approved]).cwa
 assert.equal(concurrent.total,12);assert.equal(concurrent.totals.overlap,365)
 if(mg){
  assert.equal(concurrent.two,6)
  for(const [submission,n] of [['2026-03-15',12],['2026-03-16',11]])assert.equal(exactRun(undefined,undefined,30,gates({submission})).cwa.two,n)
  for(const [submission,n] of [['2029-03-15',12],['2029-03-16',11]])assert.equal(exactRun(undefined,undefined,30,gates({submission})).cwa.five,n)
 }else{
  for(const [submission,n] of [['2028-03-15',12],['2028-03-16',11]])assert.equal(exactRun(undefined,undefined,30,gates({submission})).cwa.total,n)
  for(const [d,n] of [['15',3],['16',2]])assert.equal(report(job('2025-10-'+d,'Present'),[{...approved,current:true}],gates({submission:'2026-01-15'})).cwa.active,n)
  for(const [d,n] of [['15',6],['16',5]])assert.equal(exactRun('2025-07-'+d,'2026-01-14',30,gates({submission:'2026-01-15'})).cwa.recent,n)
 }
 if(c==='411716'){
  const p={cwaType:'recognised',...gates({placement:'yes',equivalent:'yes'})}
  const a='Youth work placement 1: 200 hours completed, 2019-01-01 to 2019-02-28'
  const b='青年工作實習 2：已完成 200 小時，2019-03-01 至 2019-04-30'
  const hours=(s,extra={})=>report('',[],{...p,...extra},s).cwa.inputs.gate_Community_youth
  assert.equal(hours(a+'\n'+b),400)
  const doc='Bachelor of Youth Work\n'+a+'\n'+b
  assert.deepEqual(stabilise(doc,[doc],[],['study']).values.map(r=>r.key),['study','study','study'])
  assert.equal(hours(a+'\n=== 文件分隔 ===\n'+b),undefined)
  assert.equal(hours(a.replace('200','approximately 200')),undefined)
  assert.equal(hours(a+'\n'+b,gates({placement:''})),undefined)
  for(const s of [a+'\n'+a,a+'\n'+b.replace('03-01','02-28'),a.replace('200','100-200'),a.replace('200','200.5'),a+' required',a.replace('completed','not completed'),a.replace('02-28','02-30')])assert.equal(hours(s),undefined,s)
 }
 for(const [cwaType,need] of Object.entries(types)){
  const run=()=>report(body,decisions,{cwaType})
  const result=run(),r=result.cwa
  assert.deepEqual(run(),result)
  assert.equal(r.timeline.length,mg?72:48)
  for(const [i,t] of r.timeline.entries()){
   const year=(mg?2020:2022)+Math.floor(i/12)
   const n=year*12+i%12
   const from=new Date(Date.UTC(year,i%12,1)),to=new Date(Date.UTC(year,i%12+1,0))
   assert.deepEqual(t,{from:from.toISOString().slice(0,10),to:to.toISOString().slice(0,10),days:to.getUTCDate(),month:year+'-'+String(i%12+1).padStart(2,'0'),source:year<2024?1:2,sources:[year<2024?1:2],fraction:year<2024?.5:1,ongoing:[],manager:mg&&year>=2024?2:null,managerFraction:mg&&year>=2024?1:0,lastFive:year>=2021,lastTwo:year>=2024,recent:n>=2024*12+6})
  }
  assert.equal(r.total,mg?48:36)
  assert.deepEqual(recommendInputs(result,{...base,cwaType}),mg?{welfareTotal:48,welfareRole:24,welfareTwo:24}:{...(need?{cwaWork:36}:{}),cwaNow:'recent',gate_Community_recent:18})
  if(!mg)assert.equal(r.need,need)
  if(need)assert.match(issues({cwaType,[mg?'welfareTotal':'cwaWork']:String(need-1)}),/尚差 1个月/)
  csv.push([ruleVersion,c,cwaType,need,r.total,r.active,r.recent,r.five,r.two,r.timeline[0].month,r.timeline.at(-1).month,check.cwa.totals.days,check.cwa.total,concurrent.totals.overlap].join(','))
 }
 assert.equal(report(body,[]).cwa.total,0)
 for(const change of [{cwaRole:'no'},{cwaLevel:'no'},{cwaDoc:'no'},{proof:'no'},{paid:'no'},{relevant:'no'}])assert.equal(report(body,[{...prev,...change},{...approved,...change}]).cwa.timeline.length,0)
 const transcript='Completion date: 2019-12-31'
 const missing=report(body,decisions,gates({award:''}),transcript).cwa.inputs
 assert.deepEqual(missing,{gate_Community_award:'2019-12-31'})
 assert.equal(report(body,decisions,missing,transcript).cwa.inputs.gate_Community_award,missing.gate_Community_award)
 const overlap=report(job('2025-01','2025-12')+'\n'+job('2025-01','2025-12',15),[prev,approved]).cwa
 assert.equal(overlap.total,12)
 for(const t of overlap.timeline){
  assert.deepEqual(t.sources,[1,2]);assert.equal(t.source,1)
  if(mg){assert.equal(t.manager,2);assert.equal(t.managerFraction,.5)}
 }
 assert.equal(report(body,decisions,gates({award:'2025-02-03'})).cwa.total,10)
 assert.equal(report(body,decisions,gates({award:''})).cwa.total,0)
 assert.deepEqual(report(body,decisions,gates({submission:''})).cwa.inputs,{})
 assert.equal(report(job('2025-01-02','2025-12-30'),[approved]).cwa.total,11)
 if(!mg){
  assert.equal(report(body,decisions,gates({submission:'2026-01-02'})).cwa.timeline[0].month,'2022-02')
  const active=report(job('2025-07','Present',15),[{...approved,current:true}]).cwa
  assert.equal(active.active,3);assert.equal(active.currency,'current')
  assert.equal(report(job('2025-08','Present',15),[{...approved,current:true}]).cwa.currency,'')
  assert.equal(report(body,decisions,gates({award:'2022-01-02'})).cwa.currency,'study')
  assert.match(issues({cwaNow:'study',...gates({award:'2022-01-01'})}),/学历已满四年/)
  assert.match(issues(gates({rpl:40.01})),/RPL 超过/)
  assert.doesNotMatch(issues(gates({rpl:40})),/RPL 超过/)
  if(c==='411716'){
   assert.match(issues({cwaType:'recognised',...gates({youth:399})}),/尚差 1小时/)
   assert.doesNotMatch(issues({cwaType:'approved',...gates({youth:399})}),/尚差 1小时/)
   const ch=report('',[],{},'Subject Credits Grade\nYTH201 Youth Work 6 HD\nYTH202 Youth Services 6 F').cwa.courses
   assert.deepEqual(ch.map(v=>v.candidate),[true,false])
  }
 }else{
  const older=report(job('2022-01','2023-12'),[approved]).cwa
  assert.equal(older.five,24);assert.equal(older.two,0)
  assert.match(issues({welfareRole:'24',welfareTotal:'36',welfareTwo:'11'}),/尚差 1个月/)
 }
 for(const [exam,old,now] of scoreSets)for(const [testDate,values] of [['2025-08-06',old],['2025-08-07',now]]){
  const e={language:'test',exam,combine:'single',testDate}
  if(!values){assert.match(issues(gates(e)),/该日期不适用/);continue}
  values.forEach((v,i)=>e['score'+i]=v)
  assert.doesNotMatch(issues(gates(e)),/低于|不适用|成绩范围/)
  values.forEach((v,i)=>assert(issues(gates({...e,['score'+i]:v-1})).includes(['听力','口语','阅读','写作'][i]+'低于 '+v)))
 }
 const lang={language:'test',exam:'ielts',combine:'multi',date0:'2024-01-01',date1:'2024-01-01',date2:'2024-02-01',date3:'2025-01-01'}
 assert.doesNotMatch(issues(gates(lang)),/跨度超过/)
 assert.match(issues(gates({...lang,date3:'2025-01-02'})),/跨度超过/)
 assert.match(issues(gates({...lang,date0:'2022-12-31'})),/前三年/)
 assert.match(issues(gates({language:'outcome',expiryGsm:'2025-06-30'})),/超过六个月/)
 assert.doesNotMatch(issues(gates({language:'outcome',expiryGsm:'2025-07-01'})),/超过六个月/)
}
assert.equal(csv.length,21)
if(process.argv[2])writeFileSync(process.argv[2],csv.join('\n')+'\n')
console.log('CWA · 7 occupations · 20 pathways · individual monthly evidence, concurrent roles, study currency, RPL, placements and 11 test schedules passed')
