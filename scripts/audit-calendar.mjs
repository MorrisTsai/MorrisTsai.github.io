import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {witness} from './field-scenarios.mjs'
import {sidCheck} from '../pr/sid.js'
import {checkedInputs,calendarLimits} from '../pr/assessment-dates.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {specialRoutes,specialChecks} from '../pr/special-routes.js'
import {enrich} from '../pr/discover.js'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
const fields=[]
for(const [i,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[i],i)
 for(const g of [...rules(x,evidence),...specialRoutes(x)])for(const f of g.fields.filter(f=>f.date))fields.push({i,x,g,f})
}
const table=[['版本','職業序號','英文名稱','評估機構','欄位','標題','分支','有效日期','無效日期','重跑一致']]
assert.deepEqual(calendarLimits,{min:'1900-01-01',max:'2099-12-31'})
const legal=['1900-01-01','2000-02-29','2024-02-29','2099-12-31']
const bad=['1900-02-29','2025-02-29','2025-04-31','2025-00-10','2025-10-00','1899-12-31','2100-01-01','2025-1-1','2024-02-29\n',['2024-02-29'],false,0,{}]
for(const {i,x,g,f} of fields){
 const p=witness(f,g),id=[i,x.name,g.name,f.key].join('/')
 const run=profile=>g.sid?sidCheck(g,profile):(g.a?evaluate(x,profile,evidence):specialChecks(x,profile)).find(r=>r.name===g.name)
 for(const v of [...legal,...bad]){
  const profile=Object.freeze({...p,[f.key]:v})
  const {errors,values}=checkedInputs([f],profile)
  const valid=legal.includes(v)
  assert.equal(errors.has(f.key),!valid,id)
  assert.equal(values[f.key],valid?v:undefined,id)
  if(!['2025-02-29','2000-02-29','2100-01-01'].includes(v))continue
  const result=run(profile)
  assert.equal(result.issues.some(s=>s.startsWith('日期无效 · '+f.label)),!valid,id+' '+v)
  assert.deepEqual(result,run(profile),id)
 }
 table.push([ruleVersion,i+1,x.name,g.name,f.key,f.label,f.branchOnly?'分支':'一般',legal.length,bad.length,'通過'])
}
assert.equal(fields.length,5777)
console.log('Calendar checks',fields.length)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-calendar.csv'),'\ufeff'+table.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
