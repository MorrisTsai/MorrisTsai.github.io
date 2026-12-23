import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {mixedEvidence} from '../pr/acs-employment.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const report=[['版本','代碼','職業','途徑','順序','測試','核實日數','比對']]
const checklist={
 staff:'reference start end external',
 agency:'reference start end external agency',
 unavailable:'declaration unaltered refusal supervisor relationship refereeService applicantService refDetails start end external',
 self:'declaration unaltered owner businessRegistration businessLetter contracts clients income',
 freelance:'clients income'
}
const periods=[
 ['staff','2020-01-01','2020-06-30'],
 ['self','2020-05-01','2020-09-30'],
 ['freelance','2020-10-01','2020-12-31'],
 ['agency','2021-01-01','2021-02-28'],
 ['unavailable','2021-02-01','2021-12-31']
]
const decisions=periods.map(([mode,from,to])=>{
 const o={acsType:mode,relevant:'yes',proof:'yes',eligibility:'yes',['acs_'+mode+'_from']:from,['acs_'+mode+'_to']:to}
 for(const k of checklist[mode].split(' '))o['acsMix_'+mode+'_'+k]=['start','end'].includes(k)?'2':'yes'
 assert.equal(mixedEvidence(o).issues.length,0)
 assert.equal(mixedEvidence(o).details.length,checklist[mode].split(' ').length)
 for(const k of checklist[mode].split(' ')){
  for(const v of ['start','end'].includes(k)?['',1,-1,2.5,'xx']:['','no']){
   const bad=mixedEvidence({...o,['acsMix_'+mode+'_'+k]:v})
   assert.equal(bad.issues.length,1)
  }
 }
 return o
})
const variants=[
 ['完整',-1,{}],['缺受雇信',0,{acsMix_staff_reference:'no'}],['自僱未核',1,{acsMix_self_owner:''}],
 ['接案日期短缺',2,{acs_freelance_from:'2020-10-02'}],['派遣少一種',3,{acsMix_agency_start:'1'}],
 ['見證不同日',4,{acs_unavailable_signed:'2021-12-31',acs_unavailable_witnessed:'2022-01-01'}],
 ['清除類型',2,{acsType:''}],['更換類型',1,{acsType:'freelance'}],['未知類型',0,{acsType:'other'}],
 ['主動排除',1,{relevant:'no',acsMix_self_owner:'no'}]]
const calendar=excluded=>{
 const days=new Set()
 for(const [i,[,a,b]] of periods.entries())if(i!==excluded)for(let t=Date.parse(a);t<=Date.parse(b);t+=86400000)days.add(t)
 return days.size
}
for(const x of rows)for(const g of rules(x,evidence).filter(g=>g.a==='ACS')){
 const name=x.name,code=x.codes[2022]||x.codes[2013]
 for(const order of [[0,1,2,3,4],[4,3,2,1,0]]){
  const input=prepare('Completion date: 2019-12-31',order.map(i=>periods[i].slice(1).join(' - ')+' '+name+' paid 38 hours per week').join('\n'))
  for(const acsPath of ['general','post','rpl']){
   const p={acsPath,authority:g.name,post:'days',gate_ACS_mode:'mixed',gate_ACS_submission:'2022-01-01'}
   assert(evaluate(x,p,evidence)[0].issues.some(v=>v.includes('混合经历')))
   for(const [label,excluded,edit] of variants){
    const expected=calendar(excluded)
    const run=()=>{
     const r=analyse(x,p,input,{asOf:'2021-12',decisions:order.map(i=>i===excluded?{...decisions[i],...edit}:decisions[i])})
     assert.equal(r.entries.length,5)
     const days=acsPath==='post'?r.days.verified.total:r.acsService.checked.days
     assert.equal(days,expected,[name,acsPath,label,JSON.stringify(r.entries.map(e=>e.reasons))].join(' '))
     const fields=recommendInputs(r,p)
     assert(!Object.keys(fields).some(k=>/^gate_ACS_(start|end|external|agency|reference|income)$/.test(k)))
     if(acsPath==='post')assert.equal(fields.gate_ACS_postDays,days)
     const result=evaluate(x,{...p,...fields},evidence,r)[0]
     const gaps=result.issues.filter(v=>v.startsWith('ACS 工作第 '))
     if(excluded<0||edit.relevant==='no')assert.deepEqual(gaps,[])
     else assert(gaps.length&&gaps.every(v=>v.startsWith('ACS 工作第 '+(order.indexOf(excluded)+1)+' 段')),label+JSON.stringify(gaps))
     if(acsPath==='post'&&excluded===1)assert(evaluate(x,{...p,gate_ACS_postDays:731},evidence,r)[0].issues.some(v=>v.includes('所报毕业后')))
     return {r,fields,result}
    }
    const first=run()
    assert.deepEqual(run(),first)
    assert.deepEqual(run(),first)
    report.push([ruleVersion,code,name,acsPath,order[0]?'反向':'正向',label,expected,'三次逐項一致'])
   }
  }
 }
}
assert.equal(report.length-1,35*2*3*variants.length)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-acs-mixed.csv'),'\ufeff'+report.map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log(ruleVersion,report.length-1,'mixed occupation cases ×3 passed')

