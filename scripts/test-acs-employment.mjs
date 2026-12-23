import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {evaluate,rules,activeField} from '../pr/rules.js'
import {materialField,confirmed} from '../pr/materials.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
let jobs=0,total=0,applicable=0
for(const x of rows){
 const groups=rules(x,evidence)
 let any=false
 for(const group of groups){
  for(const f of group.fields.filter(materialField)){
   assert(!f.values&&!f.date&&!f.unit&&!f.multiline)
   any=true;total++
  }
  if(!group.a.startsWith('ACS'))continue
  jobs++
  const p={authority:group.name,acsPath:'post',post:'days',gate_ACS_mode:'staff'}
  const proof={relevant:'yes',eligibility:'yes',proof:'yes'}
  const test=(changes={},other={},source='2020-01-01 - 2020-12-31')=>analyse(x,{...p,...other},prepare('Completion date: 2019-12-31',source+' '+x.name+' paid 38 hours per week'),{asOf:'2025-12',decisions:[{...proof,...changes}]})
  const r=test()
  assert.equal(r.periods.checked,12,x.name)
  assert.equal(r.days.verified.total,366)
  assert(!r.entries[0].acsProof.ready)
  assert.equal(test({proof:''}).periods.checked,0)
  assert.equal(test({proof:'no'}).periods.checked,0)
  assert.equal(test({hours:'19'}).periods.checked,0)
  assert.equal(test({relevant:'no'}).periods.checked,0)
  assert.equal(test({proof:''}).days.verified.total,0)
  assert(!('gate_ACS_start' in recommendInputs(r,p)))
  const answer=evaluate(x,{...p,gate_ACS_reference:'yes'},evidence,r).find(a=>a.name===group.name)
  assert(answer.details.some(s=>s.includes(confirmed)&&s.includes('工作证明载有')),x.name)
  assert(!answer.issues.some(s=>s.includes('工作证明载有')||s.includes('需至少两种不同薪资')))
  const refs=Object.fromEntries('company website name issued dates status hours pay location title duties signature contact'.split(' ').map(k=>['acsRef_'+k,'yes']))
  const docs={...refs,acsPay_start_slip:'employer',acsPay_start_bank:'external',acsPay_start_match:'yes',acsPay_end_tax:'external',acsPay_end_fund:'employer',acsPay_end_match:'yes'}
  const detailed=test(docs)
  assert.equal(detailed.entries[0].acsProof.ready,true)
  for(let i=0;i<2;i++)assert.deepEqual(test(docs).entries,detailed.entries)
  assert.equal(recommendInputs(detailed,p).gate_ACS_start,2)
  assert.equal(recommendInputs(detailed,p).gate_ACS_end,2)
  assert.equal(test({...docs,acsPay_start_bank:'employer'}).entries[0].acsProof.ready,false)
  assert.equal(test({...docs,acsPay_end_tax:''}).entries[0].acsProof.ready,false)
  assert.equal(test(docs,{gate_ACS_mode:'agency'}).entries[0].acsProof.ready,false)
  assert.equal(test({...docs,acsRef_host:'yes'},{gate_ACS_mode:'agency'}).entries[0].acsProof.ready,true)
  assert(!test(docs,{gate_ACS_mode:'self'}).entries[0].acsProof)
  assert(!test(docs,{post:'py'}).entries[0].acsProof)
  assert.deepEqual(test(docs,{},'2020-01-15 - 2020-12-11').entries[0].acsProof.payments.map(v=>v.month),['2020-01','2020-12'])
  assert.equal(test({...docs,current:true},{},'2020-01-01 - Present').entries[0].acsProof.payments[1].label,'在职近期')
 }
 if(any)applicable++
}
assert.equal(jobs,35)
assert.equal(applicable,690)
console.log({jobs,applicable,total})


let active=0
for(const x of rows)for(const group of rules(x,evidence)){
 const scope={authority:group.name}
 const applicable=group.fields.filter(f=>materialField(f)&&!f.branchOnly&&(!f.when||f.when(scope))&&activeField(f.key,scope))
 if(!applicable.length)continue
 const check=answer=>evaluate(x,{...scope,...Object.fromEntries(applicable.map(f=>[f.key,answer]))},evidence).find(r=>r.name===group.name)
 const assumed=check(''),yes=check('yes'),no=check('no')
 for(const f of applicable){
  const channel=f.key==='specialAward'?'details':'issues'
  assert(assumed[channel].includes('待核 · '+f.label),f.key)
  assert(yes.details.includes(confirmed+' · '+f.label),f.key)
  assert(no[channel].includes('未满足或缺件 · '+f.label),f.key)
  active++
 }
}
console.log(active+' initially active material entries: assumed, self-confirmed, missing checked')

