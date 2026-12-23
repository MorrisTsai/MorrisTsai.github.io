import assert from 'node:assert/strict'
import {writeFileSync,readFileSync} from 'node:fs'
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

let first
for(let i=0;i<7;i++){
 const normal=['Graduate in Melbourne',...['study','work','registration','letter'].map(key=>mask(readFileSync(new URL('./demo-aoac144-'+key+'.txt',import.meta.url),'utf8').trim()))]
 const draft=localDraft({normal,local:[],categories:['background','study','duties','proof','proof']},false)
 assert.doesNotMatch(draft.text,/Sample Example|Example University/)
 const {study,duties,other}=draft.fields
 assert.match(study,/OST101/)
 assert.match(duties,/38 hours/)
 assert.match(other,/general registration/)
 assert.match(other,/Suitable for migration/)
 const results=[...allResults(prepare(study,duties),'2026-11',draft.fields)]
 assert.equal(new Set(results.map(([id])=>id)).size,714)
 assert.equal(results.length,714)
 assert.ok(results.find(([,[[name]]])=>name==='Osteopath')[1][1][0].osteo)
 if(!i)first={draft,results}
 else {
  assert.deepEqual(draft,first.draft)
  results.forEach((row,j)=>assert.deepEqual(row,first.results[j],'Replay '+(i+1)+' '+row[0]))
 }
}
const rows=[['版本','本機重播案例','職業代碼及序號','職業','機構分支','重播次數','逐欄差異'],...first.results.map(([id,[[name],branches]])=>[ruleVersion,'AOAC synthetic',id,name,branches.map(b=>b.authority).join(' / '),7,0])]
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-osteo-batch.csv'),'\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(ruleVersion,714,'×7',first.results.reduce((n,[,[,b]])=>n+b.length,0),'branches')

