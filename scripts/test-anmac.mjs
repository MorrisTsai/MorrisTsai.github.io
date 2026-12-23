import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate,rules,activeField} from '../pr/rules.js'
import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {specialties,paidTotal} from '../pr/anmac.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const nurses=rows.filter(x=>x.authorities.includes('ANMAC'))
assert.equal(nurses.length,20)
const x=nurses.find(r=>r.name==='Registered Nurse (Aged Care)')
const map=g=>Object.fromEntries(Object.entries(g).map(([k,v])=>['gate_ANMAC_'+k,String(v)]))
const assess=(g={},job=x,route='other',p={})=>evaluate(job,{authority:'ANMAC',nurse:route,...map(g),...p})[0]
const issues=(...a)=>assess(...a).issues.join('\n')
const proof={proof:'yes',relevant:'yes',letter:'yes'}
const line='2024-01 - 2024-03 Registered Nurse (Aged Care) paid 20 hours per week in Australia total paid hours: 260'
const run=(work=line,decisions=[proof],job=x)=>analyse(job,{authority:'ANMAC'},prepare('',work),{asOf:'2025-12',decisions})
for(const job of nurses){
 const code=job.codes['2013']
 const defs=rules(job).find(g=>g.a==='ANMAC')
 assert.equal(defs.fields.length,new Set(defs.fields.map(f=>f.key)).size)
 const visible=p=>defs.fields.filter(f=>activeField(f.key,p)&&(!f.when||f.when(p))).map(f=>f.key)
 const local=visible({nurse:'local'}),full=visible({nurse:'other'})
 const exempt=['254499','254111','411411'].includes(code)
 assert.equal(local.includes('rnHours'),!exempt)
 assert(!local.includes('fullHours')&&!local.includes('gate_ANMAC_language'))
 assert(full.includes('gate_ANMAC_language')&&full.includes(exempt?'fullHours':'rnHours'))
 assert.equal(full.includes('gate_ANMAC_registeredHours'),code!=='254111')
 assert.match(issues({},job,'other',exempt?{fullMonths:2,fullHours:259}:{rnMonths:2,rnHours:259}),/尚差 1小时/)
 assert.equal(run(line.replace('Registered Nurse (Aged Care)',specialties[code][0]),[],job).entries[0].related,'direct',job.name)
 const r=run(line,[proof],job)
 assert.deepEqual(r.nursing.recent,{months:3,hours:260})
 assert.equal(recommendInputs(r,{nurse:'other'})[exempt?'fullHours':'rnHours'],260)
 assert.equal(recommendInputs(r,{nurse:'local'}).rnHours,exempt?undefined:260)
}
assert.equal(paidTotal('Total paid hours: 3,120.50'),'3120.50')
for(const v of ['20 hours per week','Total paid hours: 20 per week','Total paid hours: 123 and total paid hours: 124','estimated total paid hours: 3120','unpaid'])assert.equal(paidTotal(v),'',v)
assert.equal(run(line,[]).nursing.recent.hours,0)
assert.equal(run(line,[{...proof,letter:''}]).nursing.recent.hours,0)
assert.equal(run(line.replace('total paid hours: 260','')).nursing.recent.hours,0)
assert.equal(run(line+'\n'+line,[proof,proof]).nursing.au.hours,0)
const cross=run(line.replace('2024-01 - 2024-03','2020-12 - 2021-02')).nursing
assert.equal(cross.recent.hours,0)
assert.equal(cross.au.hours,260)
assert.equal(run(line.replace('2024-01 - 2024-03','2021-01 - 2021-03')).nursing.recent.hours,260)
assert.equal(run(line.replace('2024-01 -','2024-01-14 -')).nursing.au.hours,0)
assert.match(issues({claim:'both',auMonths:12,auHours:1039,offMonths:35,offHours:3120}),/暂无一地/)
assert.doesNotMatch(issues({claim:'both',auMonths:1,auHours:1,offMonths:36,offHours:3120}),/暂无一地/)
assert.doesNotMatch(issues({claim:'au',auMonths:12,auHours:1040}),/暂无一地/)
assert.match(issues({reg:'UK',country:'IE'},nurses.find(r=>r.name==='Midwife')),/同一国家/)
assert.match(issues({reg:'UK',country:'SG',degree:'bn',worked:'CA',generalDate:'2017-01-01'}),/1800 小时须/)
assert.match(issues({country:'SG',degree:'bn',generalDate:'2017-01-01'}),/2017-01-01 之后/)
assert.doesNotMatch(issues({country:'UK',degree:'bn'}),/1800|一般护理注册/)
assert.match(issues({country:'other',exam:'exempt'}),/须提供监管考试/)
const common={submitted:'2026-01-01',test1:'2024-02-01',test2:'2025-02-01',sittings:'two',language:'ielts',overall1:7,overall2:7,score10:6.5,score11:7,score12:7,score13:7,score20:7,score21:6.5,score22:7,score23:7}
const lang=g=>issues({...common,...g})
assert.doesNotMatch(lang({}),/未达到|低于合并|总分|不超过 12|未满两年/)
assert.match(lang({test2:'2025-02-02'}),/相隔不超过/)
assert.match(lang({submitted:'2026-02-01'}),/未满两年/)
assert.match(lang({score20:6.5}),/听力未达到/)
assert.match(lang({score21:6}),/阅读低于合并/)
assert.match(lang({overall1:6.5}),/总分须/)
assert.match(lang({language:'oet',grade10:4,grade11:4,grade12:2,grade13:4,grade20:4,grade21:4,grade22:3,grade23:4}),/低于合并底线 C\+/)
for(const [language,overall1,score10,score11,score12,score13] of [['pte',66,66,66,56,66],['toefl',95,24,24,24,23],['cam',185,185,185,176,185]]){
 const test={sittings:'one',language,overall1,score10,score11,score12,score13}
 assert.doesNotMatch(lang(test),/未达到|总分|低于合并/)
 assert.match(lang({...test,score12:score12-1}),/写作未达到/)
}
console.log('ANMAC · 20 jobs · Modified / Full · reference hours, regions, recency, 5 exams passed')

const timing={timing:'yes',issued:'2024-02-29',inviteDate:'2026-02-28'}
assert.match(issues(timing),/边界日期/)
assert.match(issues({...timing,inviteDate:'2026-03-01'}),/超过两年/)
assert.doesNotMatch(issues({...timing,inviteDate:'2026-02-27'}),/超过两年|边界日期/)
for(const job of nurses){
 for(const other of nurses)if(job!==other){
  assert.notEqual(run(line.replace('Registered Nurse (Aged Care)',other.name),[],job).entries[0].related,'direct',job.name+' / '+other.name)
 }
}
console.log('20 ANMAC titles · 380 distinct cross-occupation negatives and validity boundaries passed')

const year=(n,h)=>n+'-01 - '+n+'-12 Registered Nurse paid 35 hours per week overseas employment total paid hours: '+h
const rn=country=>({region:'off',proof:'yes',rnProof:'yes',country,relevant:'no'})
const combined=run([year(2016,1000),year(2017,900),year(2018,900),year(2019,1200)].join('\n'),[rn('UK'),rn('UK'),rn('UK'),rn('CA')])
assert.deepEqual(combined.nursing.registered,{UK:1800,CA:1200})
assert.equal(combined.nursing.off.hours,0)
const overseas=(reg,worked)=>({nurse:'other',...map({reg,worked,country:'SG',degree:'bn'})})
assert.equal(recommendInputs(combined,overseas('UK','UK')).gate_ANMAC_registeredHours,1800)
assert.equal(recommendInputs(combined,overseas('UK','CA')).gate_ANMAC_registeredHours,undefined)
assert.equal(recommendInputs(combined,overseas('CA','CA')).gate_ANMAC_registeredHours,1200)
assert.deepEqual(run(year(2018,900)+'\n'+year(2018,900),[rn('UK'),rn('UK')]).nursing.registered,{})
console.log('ANMAC · 2017 cut-off, overlapping jobs and country-specific registration hours passed')
