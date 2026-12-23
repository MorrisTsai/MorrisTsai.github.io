import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {evaluate,ruleVersion} from '../pr/rules.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
import {rules} from '../pr/rules.js'
import {vetJobEvidence,needsChart,chartSource,employmentSource} from '../pr/vet-evidence.js'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const root=process.argv[2]||'../Migration/validation'
const file=join(root,'org','VETASSESS-chart-2026-07.pdf')
assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),'0c4127dd56822c622f34fe9eae809c415666710dae312bfe41041164e8cd23c5')
const pdf=execFileSync('python',['-c',"import pymupdf,sys;sys.stdout.buffer.write((' '.join(p.get_text() for p in pymupdf.open(sys.argv[1]))).encode())",file],{encoding:'utf8'})
const codes=pdf.match(/\b\d{6}\b/g)
assert.equal(codes.length,64)
assert.equal(new Set(codes).size,58)
const staff={vetEvidence:'staff',vetLetter:'yes',vetPositions:'yes',vetSalary:'yes',vetSigner:'yes'}
const self={vetEvidence:'self',vetOwnerDuties:'yes',vetIncome:'yes',vetSupplement:'yes'}
const routes=[
 {...staff,vetPayment:'slips',vetSlips:'2'},
 {...staff,vetPayment:'bank',vetDeposits:'2',vetBankNames:'yes'},
 {...staff,vetPayment:'tax',vetTaxNames:'yes'},
 {...staff,vetPayment:'fund',vetFundNames:'yes'},
 {...self,vetBusiness:'registration',vetRegistration:'yes'},
 {...self,vetBusiness:'letter',vetRepresentative:'yes'}
]
const company={vetChart:'company',vetChartHead:'yes',vetChartRoles:'yes',vetChartLines:'yes'}
const declaration={vetChart:'declaration',vetChartWhy:'yes',vetChartStatement:'yes'}
const out=[['版本','職業','機構','組織圖清單代碼','證明途徑','逐項缺件','逐段重播','官方來源']]
const summary=[['版本','職業','清冊代碼','官方條目數','組織圖','替代聲明','來源']]
let groups=0,count=0,checks=0
const matched=new Set()
for(const x of rows)for(const g of rules(x,evidence)){
 if(g.a!=='VETASSESS'){
  assert(!g.fields.some(f=>f.key==='vetChart'||f.key==='vetEvidence'))
  continue
 }
 groups++
 const code=Object.values(x.codes).find(c=>codes.includes(c))
 assert.equal(needsChart(x),!!code)
 assert.equal(g.links.includes(chartSource),!!code)
 assert(g.links.includes(employmentSource))
 assert.equal(g.fields.some(f=>f.key==='vetChart'),!!code)
 if(code){
  matched.add(code)
  summary.push([ruleVersion,x.name,code,codes.filter(c=>c===code).length,'已測','已測',chartSource])
 }
 const p={authority:g.name,vet_submission:'2025-01-01',degree:'Bachelor',field:'related'}
 const scoped=(v,r)=>evaluate(x,{...p,...v},evidence,r).find(q=>q.name===g.name)
 const keys=g.fields.filter(f=>f.key==='vetEvidence'||Object.keys({...routes[0],...routes[1],...routes[2],...routes[3],...routes[4],...routes[5],...company,...declaration}).includes(f.key))
 const failure=v=>scoped(v).issues.filter(issue=>keys.some(f=>issue.includes(f.label)))
 let cases=0,missing=0
 for(const type of routes)for(const proof of code?[company,declaration]:[{}]){
  const valid={...type,...proof}
  assert.deepEqual(failure(valid),[],x.name)
  assert.deepEqual(vetJobEvidence(valid,!!code).issues,[])
  for(const [k,value] of Object.entries(valid)){
   const invalid=value==='yes'?'no':value==='2'?'1':''
   const wrong={...valid,[k]:invalid}
   assert(failure(wrong).length,x.name+' '+k)
   assert(vetJobEvidence(wrong,!!code).issues.length)
   if(value==='2')assert(failure({...valid,[k]:'2.5'}).length)
   missing++
  }
  count++;cases++
 }
 const input=prepare('Completion date: 2022-12-31',['2023','2024'].map(y=>y+'-01-01 - '+y+'-12-31 '+x.name+' paid 38 hours per week').join('\n'))
 const checked={relevant:'yes',proof:'yes',vetEligible:'yes'}
 const run=(a={},b={})=>{
  const decisions=[{...checked,...routes[1],...company,...a},{...checked,...routes[5],...declaration,...b}]
  const profile={...p,vetEvidence:'individual'}
  const r=analyse(x,profile,input,{asOf:'2024-12',decisions})
  const answer=scoped(profile,r)
  const fields=recommendInputs(r,profile)
  assert(!keys.some(f=>f.key in fields))
  return {r,answer,fields}
 }
 for(const [a,b,n] of [[{},{},24],[{vetDeposits:1},{},12],[{},{vetIncome:'no'},12],[{vetChartHead:'no'},{vetChartWhy:''},code?0:24],[{vetPayment:'tax'},{vetBusiness:'registration'},0],[{relevant:'no'},{},12]]){
  const first=run(a,b)
  assert.equal(first.r.periods.checked,n,x.name)
  assert.deepEqual(run(a,b),first)
  assert.deepEqual(run(a,b),first)
  if(n===24||a.relevant==='no')assert(!first.answer.issues.some(t=>t.startsWith('VETASSESS 第 ')))
  else assert(first.answer.issues.some(t=>t.startsWith('VETASSESS 第 ')))
  checks++
 }
 out.push([ruleVersion,x.name,g.name,code||'清單未列',cases,missing,'三次逐項一致',employmentSource])
}
assert.equal(groups,362)
assert.equal(summary.length,58)
assert.deepEqual([...new Set(codes.filter(c=>!matched.has(c)))],['070499'])
assert.equal(count,2514)
const save=(name,data)=>writeFileSync(join(root,'RewardSchool-vet-'+name+'.csv'),'\ufeff'+data.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
save('evidence',out)
save('chart-audit',summary)
console.log(ruleVersion,{groups,count,checks,chart:matched.size})

