import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {witness} from './field-scenarios.mjs'
import {sidCheck} from '../pr/sid.js'
import {checkedInputs} from '../pr/assessment-dates.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {specialRoutes,specialChecks} from '../pr/special-routes.js'
import {enrich} from '../pr/discover.js'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
const fields=[]
for(const [i,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[i],i)
 for(const g of [...rules(x,evidence),...specialRoutes(x)])for(const f of g.fields.filter(f=>!f.date&&!f.unit&&!f.multiline))fields.push({i,x,g,f})
}
const table=[['版本','職業序號','英文名稱','評估機構','欄位','標題','類別','選項數','錯值數','與留白逐項比對']]
const counts={choice:0,binary:0}
for(const {i,x,g,f} of fields){
 const p=witness(f,g),id=[i,x.name,g.name,f.key].join('/')
 const run=profile=>g.sid?sidCheck(g,profile):(g.a?evaluate(x,profile,evidence):specialChecks(x,profile)).find(r=>r.name===g.name)
 const valid=Object.keys(f.values||{yes:1,no:1})
 const bad=[[valid[0]],{toString:valid[0]},false,true,0,'constructor','__proto__','unknown-invalid',' '+valid[0]]
 const tag=f.values?'choice':'binary'
 counts[tag]++
 for(const v of [...valid,...bad]){
  const profile=Object.freeze({...p,[f.key]:v})
  const {errors,values}=checkedInputs([f],profile)
  const ok=!bad.includes(v)
  assert.equal(errors.has(f.key),!ok,id)
  assert.equal(values[f.key],ok?v:undefined,id)
 }
 const base=run(Object.freeze(p))
 const malformed=run(Object.freeze({...p,[f.key]:bad[0]}))
 const {issues,...rest}=malformed,{issues:blank,...expected}=base
 assert(issues.includes('选项无效 · '+f.label),id)
 assert.deepEqual(rest,expected,id)
 const other=run(Object.freeze({...p,[f.key]:bad[1]}))
 assert.deepEqual(other,malformed,id)
 table.push([ruleVersion,i+1,x.name,g.name,f.key,f.label,tag,valid.length,bad.length,'通過'])
}
assert.deepEqual(counts,{choice:13504,binary:26490+32})
console.log(counts)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-choices.csv'),'\ufeff'+table.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
