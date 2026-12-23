import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import {specialChecks,specialRoutes} from '../pr/special-routes.js'
import {sidList} from '../pr/sid-list.js'
const get=(x,p)=>specialChecks(x,p).find(r=>r.name.startsWith('482'))
const base={sidReview:'yes',sidReference:'yes',sidApplication:'2027-04-30',sidClaim:'none',sidStatus:'positive',sidResult:'2024-04-30'}
const lines=['Code,Item,Authority,Passport,Listed,TRAcode'],codes=new Set()
let total=0,other=0
for(const x of catalog.occupations){
 const g=specialRoutes(x).find(g=>g.sid)
 assert(!get(x,{}))
 if(!g){assert(!get(x,base));continue}
 const {code,row:{countries,item,authority,traCode}}=g
 codes.add(code)
 const run=extra=>get(x,{...base,sidPassport:'India',...extra})
 const fails=(extra,str)=>assert(run(extra).issues.some(i=>i.includes(str)),code+' '+str)
 const exempt=extra=>run(extra).details.some(s=>s.startsWith('所选第 7'))
 assert(!get(x,{...base,sidReview:'no'}))
 assert(!g.fields.some(f=>f.key!=='sidReview'&&f.when({})))
 assert(countries===null||countries.includes('India'))
 const places=g.fields.find(f=>f.key==='sidPassport')?.values
 for(const sidPassport of Object.keys(places||{all:1})){
  const yes=!countries||countries.includes(sidPassport)
  const p={sidPassport}
  const r=run(p)
  assert.deepEqual(run(p),r)
  assert.deepEqual(run(p),r)
  assert.equal(r.details.some(t=>t.includes('日期在申请日前三年内')),yes)
  assert.equal(r.details.some(t=>t.includes('未触发')),!yes)
  lines.push([code,item,authority,sidPassport,yes,traCode].join(','))
  if(countries){
   if(yes)total++;else other++
   const q={sidClaim:'study',sidStudy:sidPassport,sidAward:'yes'}
   assert.equal(exempt(q),!yes&&code!=='394112')
  }
 }
 for(const [sidResult,msg] of [['2024-04-29','早于'],['2027-04-30','之前'],['2027-05-01','之前'],['2025-02-29','无效'],['','待核']])fails({sidResult},msg)
 fails({sidApplication:'2028-02-29',sidResult:'2025-02-28'},'闰日')
 fails({sidApplication:'2024-12-13'},'早于本版')
 const pending={sidStatus:'pending',sidStarted:'2024-04-30'}
 assert(run(pending).details.some(t=>t.includes('启动日期在申请日前三年内')))
 fails({...pending,sidStarted:'2024-04-29'},'启动早于')
 fails({...pending,sidStarted:'2027-04-30'},'启动须在申请日之前')
 fails({...pending,sidStarted:''},'实际启动日期')
 fails({...pending,sidReference:'no'},'参考号')
 fails({sidReference:''},'参考号')
 fails({sidStatus:'prepare'},'不能事后补填')
 assert.deepEqual(run({...pending,sidResult:'invalid'}),run(pending))
 assert.deepEqual(run({sidStarted:'invalid'}),run({}))
 fails({sidStatus:'negative'},'负面')
 fails({sidStatus:'pending'},'尚无')
 fails({sidClaim:'invalid'},'选项无效')
 const cases={current:['Visa','Primary','Same'],sponsor:['Overseas','Linked'],...countries?{osap:['Osap'],licence:['Required','Granted'],study:['Award','Study']}:{salary:['Award','Accredited','Income']}}
 for(const [sidClaim,keys] of Object.entries(cases)){
  const p={sidClaim,sidResult:'invalid',sidStudy:'Australia',sidIncome:'180000'}
  for(const k of keys)p['sid'+k]??='yes'
  assert.equal(exempt(p),code!=='394112')
  for(const k of keys)for(const v of ['','no'])assert(!exempt({...p,['sid'+k]:v}))
 }
 if(countries){
  fails({sidPassport:''},'护照')
  fails({sidClaim:'salary'},'选项无效')
  for(const sidTraining of ['yes','no']){
   const licensed=['341111','341112'].includes(code)
   const min=(licensed?48:36)+(sidTraining==='yes'?0:24)
   const p={sidStatus:'prepare',sidBasis:'none',sidTraining,sidMonths:String(min)}
   assert.equal(run(p).issues.some(s=>s.includes('实操')),licensed)
   assert(!run(p).issues.some(s=>s.includes('尚差')))
   fails({...p,sidMonths:min-1},'尚差 1个月')
   fails({...p,sidMonths:1.5},'数值无效')
   assert.deepEqual(run({...p,sidBasis:'vet',sidMonths:-1}),run({sidStatus:'prepare',sidBasis:'vet'}))
  }
 }else{
  fails({sidClaim:'study'},'选项无效')
  fails({sidClaim:'salary',sidIncome:179999},'尚差 1 AUD')
 }
}
assert.deepEqual(codes,new Set(Object.keys(sidList)))
assert.equal(codes.size,24)
assert.equal(total,244)
assert.equal(other,124)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-SID-24.csv',lines.join('\n')+'\n')
console.log('482 · 24 occupations · 244 listed + 124 outside + all passports item 21 · exemptions, dates and both pathways passed')
