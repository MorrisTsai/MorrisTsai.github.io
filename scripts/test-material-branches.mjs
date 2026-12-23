import {specialRoutes,specialChecks} from '../pr/special-routes.js'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {ruleVersion} from '../pr/rules.js'
import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate} from '../pr/rules.js'
import {materialField,confirmed,bindJobConfirmations} from '../pr/materials.js'

function controls(){
 const o={proof:'yes',relevant:'yes',eligibility:'yes'}
 const field=type=>Object.assign(new EventTarget(),{type,value:'yes'})
 const answers={proof:field('select-one'),relevant:field('select-one'),eligibility:field('select-one')}
 const facts=Object.fromEntries(['start','end','hours','paid','region','body','startDay','endDay','current'].map(k=>[k,field(k==='hours'?'number':'text')]))
 bindJobConfirmations(o,answers,facts,facts.current)
 return {o,answers,facts}
}
for(const name of Object.keys(controls().facts)){
 const a=controls(),b=controls()
 const event=new Event(name==='hours'?'input':'change')
 a.facts[name].dispatchEvent(event)
 assert.equal(a.o.proof,'',name)
 assert.equal(a.answers.proof.value,'',name)
 assert.equal(a.o.relevant,name==='body'?'':'yes',name)
 assert.equal(a.o.eligibility,name==='region'?'yes':'',name)
 assert.equal(b.o.proof,'yes')
 a.o.proof='no'
 a.facts[name].dispatchEvent(event)
 assert.equal(a.o.proof,'no')
}
import {witness} from './field-scenarios.mjs'
const missed={},gaps=new Map(),branch=new Map()
const cases=[['版本','清冊序號','職業','機構','欄位','材料項目','測試時的顯示條件（模擬）','預設','確認','缺件','判定位置']]
let tested=0,count=0,specialCount=0
for(const [i,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[i],i)
 for(const g of [...rules(x,evidence),...specialRoutes(x).map(g=>({...g,special:true}))]){
  const groups=new Map()
  for(const f of g.fields.filter(materialField)){
   count++
   const p=witness(f,g)
   if(!p){missed[f.key]=(missed[f.key]||0)+1;gaps.set(f.key,[g.a,f.label,String(f.when)]);continue}
   if(f.branchOnly)branch.set(f.key,p)
   const id=JSON.stringify(p)
   if(!groups.has(id))groups.set(id,{p,fields:[]})
   groups.get(id).fields.push(f)
  }
  for(const {p,fields} of groups.values()){
   const check=v=>{
    const input={...p,...Object.fromEntries(fields.map(f=>[f.key,v]))}
    return (g.special?specialChecks(x,input):evaluate(x,input,evidence)).find(r=>r.name===g.name)
   }
   const blank=check(''),yes=check('yes'),no=check('no')
   for(const f of fields){
    const scoped=!!f.branchOnly||f.key==='specialAward'
    for(const [report,state] of [[blank,'pending'],[yes,'yes'],[no,'no']]){
     assert.deepEqual(report.materials.filter(m=>m.key===f.key),[{key:f.key,label:f.label,state,scoped}],x.name+' '+f.key)
    }
    if(f.key==='specialAward'){
     specialCount++
     const branch=x.pages[0].paths.findIndex(path=>path.manual)
     assert(branch>=0)
     const run=specialAward=>evaluate(x,{...p,specialAward},evidence).find(r=>r.name===g.name)
     const off=run(''),on=run('yes')
     assert.deepEqual(off.issues,on.issues)
     assert.deepEqual(off.branches,run('no').branches)
     assert(off.branches[branch].issues.includes('特殊资格尚未核对'))
     const expected=structuredClone(off.branches)
     expected[branch].issues=expected[branch].issues.filter(t=>t!=='特殊资格尚未核对')
     assert.deepEqual(on.branches,expected,x.name)
    }
    assert((scoped?blank.details:blank.issues).includes('待核 · '+f.label),x.name+' '+f.key)
    assert(yes.details.includes(confirmed+' · '+f.label),x.name+' '+f.key)
    assert((scoped?no.details:no.issues).includes('未满足或缺件 · '+f.label),x.name+' '+f.key)
    cases.push([ruleVersion,i+1,x.name,g.name,f.key,f.label,JSON.stringify(p),'待核',confirmed,'未滿足或缺件',g.special?'專項':scoped?'分支另判':'一般判定'])
    tested++
   }
  }
 }
}
console.log({count,tested,missed})
assert.equal(tested,count,JSON.stringify([...gaps]))
assert.equal(specialCount,10)
// One independent renewal declaration per CMBA, PodBA and legal occupation.
assert.equal(count,5+4115+31+32+35*12+362*12+57*5+103+362*24+32)
assert.equal(branch.size,13)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-material-branches.csv'),'\ufeff'+cases.map(row=>row.map(cell=>JSON.stringify(String(cell)).replaceAll('\\"','""')).join(',')).join('\r\n')+'\r\n')

