import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion} from '../pr/rules.js'
import {initialise,prepare,allResults} from '../pr/assessment-record.js'
import {localDraft} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)

const work='2025-01-01 - 2025-12-31 Chef paid 38 hours per week in Australia'
const variants=['','JRFA pay period: 2025-12-15 - 2025-12-31','最終薪期：2025-12-31 至 2026-01-06\n薪期：2024-12-11 至 2024-12-31','Pay period: 2024-11-01 - 2024-11-30','薪期：2024-11-01 至 2024-11-30\n工资周期：2024-12-01 至 2024-12-31','Payroll period: 2024-12-01 to 2024-12-31\nPayroll period: 2024-12-01 to 2024-12-31']
let baseline
for(const sample of variants){
 const normal=[mask([work,sample].filter(Boolean).join('\n'))]
 const {fields}=localDraft({normal,local:[],categories:['duties']},false)
 const parsed=prepare('',fields.duties)
 assert.equal(parsed.employment.jobs.length,1)
 if(sample)assert(parsed.employment.jobs[0].payDraft||parsed.employment.jobs[0].finalPayDraft)
 const results=[...allResults(parsed,'2026-11',fields)]
 assert.equal(results.length,714)
 if(!baseline){baseline=results;continue}
 for(const [i,[id,[[name],branches]]] of results.entries()){
  assert.equal(id,baseline[i][0])
  assert.equal(branches.length,baseline[i][1][1].length)
  for(const [j,row] of branches.entries()){
   const orig=baseline[i][1][1][j]
   for(const key of ['authority','entries','periods','criteria','days','offsets','warnings']){
    assert.deepEqual(row[key],orig[key],name+' '+row.authority+' '+key+' '+sample)
   }
  }
 }
}
const rows=[['版本','代碼索引','職業','機構分支','版式','工作及判定差異'],...baseline.map(([id,[[name],branches]])=>[ruleVersion,id,name,branches.length,variants.length,0])]
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-pay-isolation.csv'),'\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(ruleVersion,714,'occupations /',baseline.reduce((n,[,[,b]])=>n+b.length,0),'branches payroll isolation passed')

