import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {ruleVersion} from '../pr/rules.js'
import {submittedEvidence,shortlistCheck} from '../pr/submitted.js'
import {documentBreak} from '../pr/course-ledger.js'
import {analyse,initialise,prepare} from '../pr/assessment-record.js'
import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
import {checkedSelection,localDraft,reviewPlan,combineEvidence} from '../pr/intake-transfer.js'
const job='2023-01 - 2024-12 Software Engineer paid 38 hours per week'
const study='Bachelor of Computer Science\nCompletion date: 2022-04-30\nFIT101 Software Engineering 6 credits HD\nFIT102 Database Systems 6 credits HD'
import {submittedRank} from '../pr/submitted.js'
import {buildFinder} from '../pr/search.js'
const chef='2025-01 - 2025-06 Chef paid 38 hours per week'
const revoked=study+'\nAward status: revoked'
const unpaid=job+'\nPaid: No'
function select(normal,categories,omit,reassign=false){
 const text=normal.join('\n')
 const {source,values}=reviewPlan(text,normal,categories)
 const picked=values.flatMap(v=>!omit.test(v.text)?[v]:reassign?[{...v,key:'other'}]:[])
 const safe=checkedSelection(text,source,picked)
 assert(safe.notes.length,normal.join(' '))
 return combineEvidence(safe.values,source)
}
for(const status of ['Paid: No','帶薪：否','Employment: none','Paid: unknown']){
 for(const doc of [job+'\n'+status,status+'\n'+job,job+'\n'+'More details\n'.repeat(21)+status]){
 const fields=localDraft({normal:[doc],categories:['duties'],local:[]},false).fields
 assert.notEqual(prepare('',fields.duties||'').employment.jobs[0]?.paid,'yes',doc)
 for(const move of [true,false])assert.equal(select([doc,chef],['duties','duties'],new RegExp(status),move).duties,chef)
 }
 const doc=job+'\n'+status+'\n'+chef
 const fields=localDraft({normal:[doc],categories:['duties'],local:[]},false).fields
 assert.equal(prepare('',fields.duties).employment.jobs.at(-1)?.paid,'yes',doc)
 assert.equal(select([doc],['duties'],new RegExp(status)).duties,chef)
}
for(const normal of [[revoked,study],[revoked+'\n'+study]]){
 assert.equal(select(normal,normal.map(()=>'study'),/revoked/).study,study)
}
const normal=[revoked,unpaid],categories=['study','duties']
const partial=select(normal,categories,/revoked|Paid: No/)
assert.deepEqual(partial,{})
const full=localDraft({normal,categories,local:[]},false).fields
assert.equal(full.study,revoked)
assert.equal(full.duties,unpaid)
const search=buildFinder(all,index),asOf='2025-12'
const rows=[['version','occupation','scenario','runs','branches']]
for(const [scenario,f] of [['complete',full],['omitted',partial]]){
 const data={study:f.study||'',work:f.duties?[f.duties]:[]}
 const rank=()=>submittedRank(all,search,evidence,data,asOf)
 const first=rank()
 for(let i=1;i<3;i++)assert.deepEqual(rank(),first)
 for(const x of all){
  const run=()=>submittedEvidence([x],data,asOf)[0]
  const result=run()
  for(let i=1;i<3;i++)assert.deepEqual(run(),result,x.name)
  for(const b of result?.branches||[])assert.equal(b.months,0,x.name)
  rows.push([ruleVersion,x.name,scenario,3,result?.branches?.length||0])
 }
}
assert.equal(rows.length,1429)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-selection-status.csv'),'\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log('Selection boundaries, pay and qualification status, 714 occupations × 2 scenarios × 3 passed')
