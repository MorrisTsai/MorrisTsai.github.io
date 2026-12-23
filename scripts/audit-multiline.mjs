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
 for(const g of [...rules(x,evidence),...specialRoutes(x)])for(const f of g.fields.filter(f=>f.multiline))fields.push({i,x,g,f})
}
const table=[['版本','職業序號','英文名稱','評估機構','欄位','標題','有效格式','錯值數','與留白逐項比對']]
for(const {i,x,g,f} of fields){
 const p=witness(f,g),id=[i,x.name,g.name,f.key].join('/')
 const run=profile=>evaluate(x,profile,evidence).find(r=>r.name===g.name)
 const {issues:blank,...expected}=run(Object.freeze(p))
 const bad=[['2025-01-01'],{toString:'yes'},false,true,0,100]
 let first
 for(const v of bad){
  const profile=Object.freeze({...p,[f.key]:v})
  const result=run(profile)
  assert(result.issues.includes('文本格式无效 · '+f.label),id)
  const {issues,...rest}=result
  assert.deepEqual(rest,expected,id)
  if(first)assert.deepEqual(result,first,id)
  first=result
 }
 for(const v of ['課程 1\n工作 2','Unit A\r\nUnit B','0','']){
  const profile=Object.freeze({...p,[f.key]:v})
  const {errors,values}=checkedInputs([f],profile)
  assert.equal(errors.size,0,id)
  assert.equal(values[f.key],v,id)
  assert.deepEqual(run(profile),run(profile),id)
 }
 table.push([ruleVersion,i+1,x.name,g.name,f.key,f.label,4,bad.length,'通過'])
}
assert.equal(fields.length,89)
console.log('Text checks',fields.length)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-multiline.csv'),'\ufeff'+table.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
