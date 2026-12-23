import {buildFinder} from '../pr/search.js'
import {submittedRank,supportLines} from '../pr/submitted.js'
import {enrich} from '../pr/discover.js'
import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import assert from 'node:assert/strict'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
import {initialise} from '../pr/assessment-record.js'
initialise(rows,index,evidence)
const search=buildFinder(rows,index)
const rank=(study,...work)=>submittedRank(rows,search,evidence,{study,work},'2025-12')
import {targetFit,submittedEvidence} from '../pr/submitted.js'
const study='Bachelor of Computer Science',work=['2020-01 to 2024-12 Software Engineer, 38 hours per week, paid. Designed software architecture, developed software and tested applications.']
for(const code of ['221111','261313','254412','135112']){
 const target=rows.find(x=>x.code===code)
 const results=submittedRank(rows,search,evidence,{study,work,targets:[target]},'2025-12')
 const previews=submittedEvidence([target,...results.slice(0,4).map(m=>m.row)],{study,work},'2025-12')
 const fit=targetFit(target,results,previews)
 assert.equal(fit.state,code==='135112'?'pending':code==='261313'?'related':'mismatch',code)
 assert.equal(targetFit(target,results,previews,true).state,'pending')
 assert.equal(targetFit(target,[],[]).state,'pending')
}
console.log('Target fit: mismatched, related, missing files, unclear ICT responsibilities passed')
