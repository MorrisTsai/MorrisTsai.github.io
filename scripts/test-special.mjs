import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
import {specialLabel,training,specialRoutes,specialChecks} from '../pr/special-routes.js'
import {rules,evaluate} from '../pr/rules.js'
import {tradeRef,matchTraining} from '../pr/trade.js'
const rows=catalog.occupations
const name=s=>rows.find(x=>x.name===s)
const empty=rows.filter(x=>!x.authorities.length)
assert.equal(empty.filter(x=>specialLabel(x).startsWith('历史')).length,22)
assert.equal(empty.filter(x=>x.lists.includes('RSMS ROL')).length,23)
assert.equal(rows.filter(training).length,509)
for(const x of rows){
 const groups=specialRoutes(x)
 const keys=groups.flatMap(g=>g.fields.map(f=>f.key))
 assert.equal(keys.length,new Set(keys).size)
 if(!x.authorities.length)assert(groups.length)
 for(const g of groups)assert(g.links.every(url=>new URL(url).protocol==='https:'))
 if(!training(x))continue
 const test=trMonths=>specialChecks(x,{trReview:'yes',trMatch:'yes',trPlan:'yes',trSponsor:'yes',trMonths}).find(g=>g.name.startsWith('407')).issues
 assert.deepEqual(test('12'),[])
 for(const m of ['11','',25,-1,1.5])assert(test(m).length)
 assert(!x.visas.includes('407'))
}
const issues=(n,p)=>specialChecks(name(n),p).flatMap(x=>x.issues).join('|')
const po='Parole or Probation Officer'
for(const [poRoute,n] of [['482',12],['regional',24],['perth',36]]){
 const p={poRoute,poDama:'yes',poAward:'justice',poBreadth:'yes',poRpl:40,poProof:'yes',poExclude:'yes',poCurrency:'yes',poMonths:12,poWa:n}
 assert.equal(issues(po,p),'')
 assert.match(issues(po,{...p,poWa:n-1}),/尚差 1/)
 assert.match(issues(po,{...p,poRpl:40.01}),/40%/)
 assert.match(issues(po,{...p,poMonths:11}),/尚差 1/)
}
const mo='Minister of Religion'
for(const [moBasis,k] of [['training','moTraining'],['experience','moWork']]){
 const p={trReview:'no',moRoute:'senior',moBasis,moSponsor:'yes',moOrdained:'yes',moPost:'yes',moSenior:60,moAlternative:'yes',[k]:60}
 assert.equal(issues(mo,p),'')
 assert.match(issues(mo,{...p,[k]:59}),/尚差 1/)
 assert.match(issues(mo,{...p,moSenior:59}),/尚差 1/)
}
const trade=rows.filter(x=>x.authorities.some(v=>v.startsWith('TRA')))
assert.equal(trade.length,138)
assert.equal(trade.filter(x=>tradeRef(x).excluded).length,4)
assert.equal(trade.filter(x=>tradeRef(x).options?.length).length,132)
assert.equal(trade.filter(x=>!tradeRef(x).code).length,4)
for(const x of trade){
 const ref=tradeRef(x)
 const group=rules(x).find(v=>v.a==='TRA')
 const gaps=(values={},path='jrp')=>evaluate(x,{authority:group.name,traPath:path,jrpMonths:'12',...Object.fromEntries(Object.entries(values).map(([k,v])=>['gate_TRA_'+k,String(v)]))}).flatMap(g=>g.issues).join('|')
 if(ref.options?.length){
  for(const [id] of ref.options){
   assert(group.notes.some(n=>n.includes(id)))
   assert(matchTraining(x,'Award '+id).includes(id))
   assert.equal(matchTraining(x,'Award X'+id+'Z').length,0)
  }
 }
 if(ref.excluded){assert.match(gaps(),/不适用 JRP/);continue}
 const test={psaDate:'2023-01-01',jreDate:'2025-12-31',jrpStart:'2025-12-31',jrpAt:'2026-12-31',leave:4,prior:3,employers:5,payWeeks:3,sub:'yes',contract:6}
 assert.doesNotMatch(gaps(test),/超过三年|超过四周|超出输入范围|尚差/)
 for(const [k,v,re] of [['jreDate','2026-01-02',/超过三年/],['jrpAt','2029-01-01',/超过三年/],['jrpAt','2026-11-30',/完整月份/],['employers',6,/超出输入范围/],['prior',4,/超出输入范围/],['contract',5,/尚差 1个月/],['payWeeks',2,/尚差 1周/],['leave',4.1,/超过四周/]])assert.match(gaps({...test,[k]:v}),re)
}
console.log('All 714 records checked · 509 training · 24 exceptions · 138 TRA incl. combined authority')
function check(title,p){
 const x=name(title),org=x.authorities[0].split(' ')[0]
 return evaluate(x,Object.fromEntries(Object.entries(p).map(([k,v])=>['gate_'+org+'_'+k,v])))[0].issues.join('|')
}
for(const title of ['Barrister','Solicitor','Acupuncturist','Traditional Chinese Medicine Practitioner','Podiatrist','Optometrist','Osteopath','Nuclear Medicine Technologist']){
 const p={register:'au',route:'au',basis:'reg',window:'yes',from:'2022-02-01',until:'2024-04-29',asAt:'2024-04-30'}
 assert.match(check(title,p),/注册或准入证明 · 已过期/,title)
 assert.doesNotMatch(check(title,{...p,asAt:'2024-03-02'}),/注册或准入证明 · 已过期/)
 assert.match(check(title,{...p,asAt:'2020-03-02'}),/目标日尚未生效/)
}
assert.match(check('Chiropractor',{form:'foreign',route:'exam'}),/表格与课程/)
assert.match(check('Acupuncturist',{division:'dispense'}),/分区与提名/)
assert.match(check('Nuclear Medicine Technologist',{register:'nz',ref:'1'}),/尚差 1份/)
assert.match(check('Nuclear Medicine Technologist',{register:'nz',ref:'2'}),/不能单凭/)
for(const title of ["Ship's Engineer","Ship's Master","Ship's Officer","Marine Surveyor"]){
 assert.match(check(title,{hasFinal:'yes',finalDate:'2021-07-12',useDate:'2024-07-13'}),/最终函 · 已过期/)
 assert.doesNotMatch(check(title,{hasFinal:'yes',finalDate:'2021-07-12',useDate:'2024-07-11'}),/最终函 · 已过期/)
 if(title==='Marine Surveyor')continue
 assert.match(check(title,{rank:title==="Ship's Engineer"?'master':'watch',stage:'oral',provisional:'2020-08-11',exam:'2023-08-13'}),/选项无效 · STCW 无限航区/)
 assert.match(check(title,{stage:'oral',provisional:'2020-08-11',exam:'2023-08-13'}),/临时函 · 已过期/)
}
assert(evaluate(name('Chef'),{traPath:'msa',gate_TRA_course:'licence'})[0].issues.some(x=>x.includes('仅以执照')))
console.log('Credential dates, registration scope, references and maritime stages passed')

assert.equal(tradeRef(name('Chef')).options.filter(([id])=>id==='SIT40521').length,1)
assert(evaluate(name('Chef'),{traPath:'msa',study:'SIT40521 Commercial Cookery'})[0].issues.some(v=>v.includes('比对证书原件')))
assert(evaluate(name('Cook'),{traPath:'msa',study:'SIT40516'})[0].issues.some(v=>v.includes('旧版资格')))
