import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {specialties} from '../pr/anmac.js'
import {evaluate} from '../pr/rules.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const nurses=all.filter(x=>x.authorities.includes('ANMAC'))
assert.equal(nurses.length,20)
const work=readFileSync(new URL('demo-anmac-work.txt',import.meta.url),'utf8')
const proof={proof:'yes',letter:'yes',relevant:'yes'}
const recent={recentRange:'2021-04 至 2021-06',recentPaid:'260'}
const overseas={region:'off',rnProof:'yes',country:'UK'}
const full={authority:'ANMAC',nurse:'other',gate_ANMAC_submitted:'2026-04-01',gate_ANMAC_reg:'UK',gate_ANMAC_worked:'UK',gate_ANMAC_degree:'other',gate_ANMAC_country:'other',gate_ANMAC_generalDate:'2021-01-01'}
for(const x of nurses){
 const code=x.codes['2013']
 const line=work.replace('Registered Nurse (Aged Care)',specialties[code][0])
 const run=(p=full,d={},text=line,asOf='2026-11')=>analyse(x,p,prepare('',text),{asOf,decisions:[{...proof,...d}]})
 const blank={months:0,hours:0},whole={months:6,hours:520},part={months:3,hours:260}
 const r=run(full,recent)
 assert.deepEqual(run(full,recent).nursing,r.nursing)
 assert.deepEqual(run(full,recent).nursing,r.nursing)
 assert.deepEqual(r.nursing.recent,part)
 assert.deepEqual(r.nursing.au,whole)
 const key=['254499','254111','411411'].includes(code)?'full':'rn'
 assert.equal(recommendInputs(r,full)[key+'Hours'],260)
 assert.deepEqual(run().nursing.recent,blank)
 assert.deepEqual(run({...full,gate_ANMAC_submitted:'2026-04-02'},recent).nursing.recent,blank)
 assert.deepEqual(run({...full,gate_ANMAC_submitted:'2026-01-01'}).nursing.recent,whole)
 assert.deepEqual(run({...full,gate_ANMAC_submitted:'2026-07-01'}).nursing.recent,blank)
 assert.deepEqual(run({...full,gate_ANMAC_submitted:'2021-06-30'}).nursing.au,blank)
 assert.deepEqual(run({...full,gate_ANMAC_submitted:'2021-07-01'}).nursing.au,whole)
 assert.deepEqual(run({...full,gate_ANMAC_submitted:'2026-03-31'},recent).nursing.recent,part)
 assert.deepEqual(run({...full,nurse:'local',gate_ANMAC_modifiedDate:'2026-04-01'},recent).nursing.recent,part)
 assert.deepEqual(run(full,recent,line,'2025-12').nursing.recent,part)
 for(const recentPaid of ['520.01','-1','260.001','0','not known'])assert.deepEqual(run(full,{...recent,recentPaid}).nursing.recent,blank)
 assert.deepEqual(run(full,{...recent,paidTotal:5000}).nursing.recent,blank)
 assert.deepEqual(run(full,{...recent,paidTotal:2400,recentPaid:1}).nursing.recent,blank)
 assert.deepEqual(run(full,{},line.replace('2021-01 - 2021-06','2024-02 - 2024-02').replace('520','697')).nursing.au,blank)
 if(code!=='254111'){
  assert.equal(run(full,overseas).nursing.registered.UK,520)
  assert.equal(run({...full,gate_ANMAC_generalDate:'2021-01-02'},overseas).nursing.registered.UK,undefined)
  assert(evaluate(x,{...full,gate_ANMAC_generalDate:'2026-04-02'},evidence)[0].issues.some(s=>s.includes('尚未取得一般护理注册')))
 }
}
console.log('ANMAC · 20 roles ×3, both application dates, exact 5-year cutovers, interval hours, leap-month capacity and RN registration cutovers passed')

import {writeFileSync} from 'node:fs'
import {ruleVersion} from '../pr/rules.js'
const audit=['Version,Code,Nomination,FullMonths,PaidHours,OneDayShort,OneHourShort,Submissions']
for(const x of nurses){
 const code=x.codes['2013']
 const base={...full,gate_ANMAC_submitted:'2026-04-16',gate_ANMAC_claim:'au'}
 const job=(a,b,h)=>a+' - '+b+' '+x.name+' paid 20 hours per week in Australia total paid hours: '+h
 const one=job('2026-01-16','2026-04-15',260)
 const two=[job('2026-01-16','2026-02-12',80),job('2026-02-13','2026-04-15',180)].join('\n')
 const run=(s=one,extra={},changes=[proof,proof])=>analyse(x,{...base,...extra},prepare('',s),{decisions:changes,asOf:'2026-11'})
 const r=run(two),expected={months:3,hours:260}
 const key=['254499','254111','411411'].includes(code)?'full':'rn'
 for(const s of [one,two,two.split('\n').reverse().join('\n')]){
  const a=run(s)
  assert.deepEqual(a.nursing.recent,expected,x.name+JSON.stringify(a.nursing))
  assert.deepEqual(a.nursing.au,expected)
  assert.deepEqual(a.nursing,run(s).nursing)
  assert.deepEqual(a.nursing,run(s).nursing)
  assert.equal(a.nursing.combined.recent.length,1)
  assert.equal(recommendInputs(a,base)[key+'Months'],3)
 }
 assert.equal(run(job('2025-01-01','2025-03',260)).nursing.recent.months,3)
 assert.equal(run(job('2025-01','2025-03-31',260)).nursing.recent.months,3)
 assert.equal(run(job('2025-01','2025-03-30',260)).nursing.recent.months,0)
 const short=run(one.replace('04-15','04-14')).nursing.recent
 assert.equal(short.months,2)
 const less=run(one.replace('260','259')).nursing.recent
 assert.equal(less.hours,259)
 assert.equal(run(two.replace('02-13','02-12')).nursing.recent.hours,0)
 assert.equal(run(two.replace('02-13','02-14')).nursing.combined.recent.length,2)
 assert.equal(run(two.replace('02-13','02-14')).nursing.recent.months,2)
 assert.equal(run(one,{gate_ANMAC_submitted:'2026-04-15'}).nursing.recent.hours,0)
 assert.equal(run(one,{},[{...proof,letter:''}]).nursing.recent.hours,0)
 assert.equal(run(one,{},[{...proof,proof:'no'}]).nursing.recent.hours,0)
 assert.equal(run(one.replace('paid 20','unpaid 20')).nursing.recent.hours,0)
 assert.equal(run(job('2024-02-29','2024-02-29',24)).nursing.recent.hours,24)
 assert.equal(run(job('2024-02-29','2024-02-29',24.01)).nursing.recent.hours,0)
 const cross=job('2021-03-01','2021-07-15',320)
 const split={...proof,recentRange:'2021-04-16 至 2021-07-15',recentPaid:'260'}
 assert.equal(run(cross).nursing.rows[0].part,split.recentRange)
 assert.deepEqual(run(cross,{},[split]).nursing.recent,expected)
 assert.equal(run(cross,{gate_ANMAC_submitted:'2026-04-17'},[split]).nursing.recent.hours,0)
 assert.equal(run(cross,{},[{...split,recentPaid:321}]).nursing.recent.hours,0)
 const local={nurse:'local',gate_ANMAC_modifiedDate:'2026-04-16'}
 assert.deepEqual(run(two,local).nursing.recent,expected)
 const mismatch=extra=>evaluate(x,{...base,...recommendInputs(r,base),...extra},evidence,r)[0].issues.filter(s=>s.includes('已核实记录'))
 assert.equal(mismatch({}).length,0)
 assert.equal(mismatch({[key+'Hours']:261,[key+'Months']:4,gate_ANMAC_auHours:300,gate_ANMAC_auMonths:5}).length,4)
 assert.deepEqual(run(job('2025-04-16','2026-04-15',1040)).nursing.au,{months:12,hours:1040})
 const abroad={...proof,...overseas}
 assert.deepEqual(run(job('2023-04-16','2026-04-15',3120),{},[abroad]).nursing.off,{months:36,hours:3120})
 if(code!=='254111'){
  const service=job('2023-04-16','2024-04-15',1800)
  assert.equal(run(service,{gate_ANMAC_generalDate:'2023-04-16'},[abroad]).nursing.registered.UK,1800)
  assert.equal(run(service,{gate_ANMAC_generalDate:'2023-04-17'},[abroad]).nursing.registered.UK,undefined)
 }
 audit.push([ruleVersion,code,'"'+x.name+'"',r.nursing.recent.months,r.nursing.recent.hours,short.months,less.hours,3].join(','))
}
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-ANMAC-days-20.csv',audit.join('\n')+'\n')
console.log('ANMAC · 20 occupations, exact dates, split shifts, cross-claims, declarations and 5-year cutoffs passed')
