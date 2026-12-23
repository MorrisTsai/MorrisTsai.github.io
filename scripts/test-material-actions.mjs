import {writeFileSync} from 'node:fs'
import {evaluate} from '../pr/rules.js'
import {specialChecks} from '../pr/special-routes.js'
import {materialCheck,confirmed,assumed} from '../pr/materials.js'
import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,ruleVersion} from '../pr/rules.js'
import {specialRoutes} from '../pr/special-routes.js'
import {bulkAnswers,materialField} from '../pr/materials.js'
import {witness} from './field-scenarios.mjs'

// Pure unit fixture. No browser, storage or network.
class Item extends EventTarget{
 children=[]
 value=''
 append(...nodes){this.children.push(...nodes)}
 insertBefore(node){this.children.unshift(node)}
 setAttribute(name,v){this[name]=v}
}
globalThis.document={createElement:()=>new Item()}
const table=[['版本','清冊序號','職業','機構','欄位','核對內容','勾選','取消','缺件','取消缺件','批量代勾']]
for(const [i,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[i],i)
 for(const [groups,assess] of [[rules(x,evidence),evaluate],[specialRoutes(x),specialChecks]])for(const g of groups){
  for(const f of g.fields.filter(materialField)){
   const p=witness(f,g)
   assert(p)
   const host=new Item(),field=new Item()
   materialCheck(host,field,f.label)
   const [label,absent]=host.children[0].children
   const [box,status]=label.children
   const key=x.name+' '+g.name+' '+f.key
   const events=[]
   for(const type of ['input','change'])field.addEventListener(type,()=>events.push(type))
   const form={elements:{[f.key]:field}}
   const check=(v,caption)=>{
    assert.equal(field.value,v,key)
    assert.equal(box.checked,v==='yes',key)
    assert.equal(status.textContent,caption,key)
    assert.deepEqual(bulkAnswers(form,{[f.key]:'yes'}),[],key)
    const row=assess(x,{...p,[f.key]:field.value},evidence).find(r=>r.name===g.name)
    const proof=row?.materials.find(m=>m.key===f.key)
    assert.equal(proof?.state,v||'pending',key)
    assert.equal(row.details.includes(confirmed+' · '+f.label),v==='yes',key)
    return row
   }
   const before=check('',assumed)
   box.checked=true
   box.onchange(new Event('change'))
   check('yes',confirmed)
   box.checked=false
   box.onchange(new Event('change'))
   assert.deepEqual(check('',assumed),before,key)
   absent.onclick()
   check('no','缺件或不符合')
   absent.onclick()
   assert.deepEqual(check('',assumed),before,key)
   assert.equal(events.join(','),'input,change,input,change,input,change,input,change',key)
   table.push([ruleVersion,i+1,x.name,g.name,f.key,f.label,confirmed,'恢復原判定','缺件或不符合','恢復原判定','無'])
  }
 }
}
assert.equal(table.length-1,18023+32)
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+table.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(ruleVersion,table.length-1,'material controls × 5 report states verified')

