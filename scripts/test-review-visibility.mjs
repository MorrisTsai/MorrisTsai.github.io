import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,activeField,ruleVersion} from '../pr/rules.js'
import {specialRoutes} from '../pr/special-routes.js'
import {bulkAnswers,materialField,reviewVisibility} from '../pr/materials.js'
import {witness} from './field-scenarios.mjs'
import {msaInputs} from '../pr/msa.js'

function build(fields,values){
 return fields.map(f=>{
  const field={value:values[f.key]??''}
  if(materialField(f))field.syncMaterial=()=>{field.checked=field.value==='yes'}
  return {key:f.key,when:f.when,field}
 })
}
const views=(rows,values)=>reviewVisibility(rows,values,activeField)
const job={msa:{timeline:[{}],total:36,currency:36,counts:{employee:2}},entries:[{verified:true,msa:{ready:true}}]}
const proposals=msaInputs(job)
assert.equal(proposals.gate_TRA_template,'yes')
assert.equal(proposals.gate_TRA_pay,'yes')
const renewalJobs=[]
let cases=0,hidden=0,trade=0,cascade=0
for(const [i,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[i],i)
 const groups=[...rules(x,evidence),...specialRoutes(x)]
 const keys=groups.flatMap(g=>g.fields.map(f=>f.key))
 assert.equal(new Set(keys).size,keys.length,x.name+' repeated keys '+keys.filter((k,i)=>keys.indexOf(k)!==i))
 for(const g of groups){
  const fields=g.fields,materials=fields.filter(materialField)
  for(const f of materials)if(f.key.endsWith('_renewalProof')&&(['PodBA','CMBA'].includes(g.a)||g.a.startsWith('Legal')))renewalJobs.push(x.name)
  const form={elements:Object.fromEntries(build(fields,{}).map(r=>[r.key,r.field]))}
  for(const v of ['yes','no'])assert.deepEqual(bulkAnswers(form,Object.fromEntries(materials.map(f=>[f.key,v]))),[])
  if(form.elements.gate_TRA_template){
   const filled=Object.fromEntries(bulkAnswers(form,proposals))
   assert.equal(filled.gate_TRA_template,undefined)
   assert.equal(filled.gate_TRA_pay,undefined)
   assert.equal(filled.gate_TRA_employeeDocs,2)
   trade++
  }
  for(const f of materials){
   const p=witness(f,g)
   assert(p)
   const input={...p,[f.key]:'yes'}
   const rows=build(fields,input)
   const r=rows.find(t=>t.key===f.key)
   assert.equal(views(rows,input)[f.key],'yes',x.name+' '+f.key)
   assert.equal(r.field.checked,true)
   cases++
   for(const key of Object.keys(p)){
    if(key==='authority')continue
    const changed={...input,[key]:''}
    const old=activeField(f.key,changed)&&(!f.when||f.when(changed))
    const now=views(rows,changed)
    if(!r.hidden)continue
    if(old)cascade++
    assert.equal(r.field.value,'')
    assert.equal(r.field.checked,false)
    assert.equal(now[f.key],undefined)
    assert.equal(r.field.disabled,true)
    views(rows,{...input,[f.key]:''})
    assert.equal(r.field.checked,false)
    assert.equal(r.field.disabled,false)
    r.field.value='no'
    views(rows,{...changed,[f.key]:'no'})
    assert.equal(r.field.value,'no')
    hidden++
    break
   }
  }
 }
}
// A child may depend only on the prior selection of a now-hidden parent.
const nested=build([{key:'parent',when:p=>p.mode==='on',values:{opt:'option'}},{key:'child',label:'材料',when:p=>p.parent==='opt'}],{parent:'opt',child:'yes'})
assert.deepEqual(views(nested,{mode:'off',parent:'opt',child:'yes'}),{mode:'off'})
assert.equal(nested[1].field.value,'')
assert.equal(nested[1].hidden,true)
assert.equal(nested[1].field.disabled,true)
assert.deepEqual(renewalJobs.sort(),['Acupuncturist','Barrister','Podiatrist','Solicitor','Traditional Chinese Medicine Practitioner'])
assert.equal(hidden,renewalJobs.length+3192+31+32+35*12+362*12+57*5+14+362*23+32)
assert.equal(trade,138)
console.log(ruleVersion,{cases,hidden,trade,cascade})
assert.equal(cases,renewalJobs.length+4115+31+32+35*12+362*12+57*5+103+362*24+32)
assert(trade>0&&hidden>0)
