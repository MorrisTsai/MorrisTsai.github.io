import {specialRoutes} from '../pr/special-routes.js'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {ruleVersion,activeField} from '../pr/rules.js'
import {witness} from './field-scenarios.mjs'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules} from '../pr/rules.js'
const cases=[['版本','清冊序號','職業','機構','欄位','題目','分支專用','觸發條件範例（模擬，僅驗證顯示）']]
const gaps={},external=new Set(),invalid=new Set()
let total=0,tested=0
for(const [i,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[i],i)
 for(const g of [...rules(x,evidence),...specialRoutes(x)]){
  for(const f of g.fields){
   total++
   const p=witness(f,g)
   if(!p){gaps[f.key]=(gaps[f.key]||0)+1;continue}
   for(const [key,v] of Object.entries(p)){
    if(key==='authority')continue
    const dep=g.fields.find(r=>r.key===key)
    if(!dep)external.add(key)
    if(dep?.values&&!Object.hasOwn(dep.values,v)||dep?.unit&&+v>dep.max)invalid.add(key)
   }
   assert(activeField(f.key,p)&&(!f.when||f.when(p)))
   cases.push([ruleVersion,i+1,x.name,g.name,f.key,f.label,f.branchOnly||['preOrder','specialAward'].includes(f.key)?'是':'',JSON.stringify(p)])
   tested++
  }
 }
}
console.log({total,tested,gaps,external,invalid})
assert.equal(invalid.size,0)
assert.equal(tested,total)
assert.equal(total,28890+31*2+32*3+35*12+362*17+57*6+129+362*42+5+134+4*11+32*2) // Includes JRFA milestones and conditional NQF qualifications
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-field-scenarios.csv'),'\ufeff'+cases.map(row=>row.map(cell=>'"'+String(cell).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')

