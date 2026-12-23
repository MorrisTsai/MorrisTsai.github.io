import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate,rules,ruleVersion} from '../pr/rules.js'
import {allResults,analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {stabilise} from '../pr/structure.js'
import {chiroEvidence} from '../pr/chiro.js'
import {chiroHashes,programs} from '../pr/chiro-data.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const x=all.find(x=>x.codes['2013']==='252111')
const prefix='gate_CCEA_',fields=rules(x,evidence)[0].fields
assert.equal(new Set(fields.map(f=>f.key)).size,fields.length)
const profile=v=>({authority:'CCEA',confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries(v).map(([k,t])=>[prefix+k,String(t)]))})
const base={route:'foreign',form:'foreign',timing:'no',recency:'skip',program:'us0_0',graduate:'2017-12-31',accredit:'yes',applied:'2026-01-01',identity:'yes',receipt:'yes',translation:'yes',degree:'award',transcript:'yes',practice:'current',places:2,letters:2,boardScores:'yes',resume:'cv',audit:'yes',letter:'2026-03-01',stageDate:'2026-06-01',last:'2026-06-04',cst:'scores',result:'scores',challenge:'skip',basic:50}
for(let i=1;i<=10;i++){
 base['attempt'+i]=1
 if(i<=7)base['cst'+i]=80
 if(i>=3&&i<=6)base['mark'+i]=50
 if(i>6)base['pass'+i]='yes'
 if(i<=8)base['map'+(i-1)]='yes'
}
const run=v=>evaluate(x,profile({...base,...v}),evidence)[0]
const errors=v=>run(v).issues.join('\n')
const c={route:'exam',form:'exam',graduate:'2018-01-01'}
const a={route:'local',form:'local',citizen:'yes',localProof:'registered',unrestricted:'yes'}
const d={route:'update',form:'update',prior:'yes',priorDate:'2020-01-01',resumeUpdate:'yes'}
const e={route:'board',form:'board',direction:'yes',directed:'both',directedPass:'yes',osce:'yes',lastBoard:'2026-01-01'}
for(const v of [{},c,a,d,e]){
 const r=run(v)
 if(v===e)assert.match(errors(v),/不能单独/)
 else assert.deepEqual(r.issues,[])
 for(let i=0;i<2;i++)assert.deepEqual(run(v),r)
}
const csv=['version,program,award,from,until,route']
for(const [program,[name,y,end]] of Object.entries(programs)){
 const local=program.startsWith('au'),route=local?'local':'foreign'
 const v={program,route,form:route,graduate:end&&end<'2026-01-01'?end:'2025-12-31',citizen:'yes',localProof:'recent',recent:'yes'}
 assert.equal(errors(v),'',program+' '+errors(v))
 if(y)assert.match(errors({...v,graduate:(+y-1)+'-12-31'}),/超出表列/)
 if(end)assert.match(errors({...v,graduate:new Date(Date.parse(end)+86400000).toISOString().slice(0,10)}),/超出表列|Form C/)
 csv.push([ruleVersion,program,'"'+name+'"',y,end,route].join(','))
}
assert.equal(csv.length,53)
assert.match(errors({graduate:'2018-01-01'}),/Form C/)
assert.match(errors({letters:1}),/辖区与/)
assert.match(errors({letters:2.1}),/整数/)
assert.match(errors({last:'2026-05-31'}),/早于首考/)
assert.match(errors({last:'2029-01-01'}),/按申请日/)
assert.match(errors({last:'2029-07-02'}),/重考全部/)
assert.match(errors({challenge:'review',received:'2024-02-29',lodged:'2024-03-28'}),/28 日边界/)
assert.equal(errors({challenge:'appeal',received:'2024-02-29',lodged:'2024-03-27'}),'')
assert.equal(errors({...a,stageDate:'bad',last:'bad',attempt5:10,cst3:0,letters:0}),'')
assert.equal(errors({stageDate:'2026-05-29',last:'2026-05-31',cst1:0}),'')
assert.match(errors({stageDate:'2026-05-29',last:'2026-06-01',cst1:0}),/CST/)
for(let i=1;i<=10;i++){
 const key='attempt'+i
 assert.match(errors({...c,[key]:4}),/超出输入范围/)
 assert.match(errors({...c,[key]:1.5}),/整数/)
 assert.equal(errors({...c,[key]:3}),'')
 if(i<=7)assert.match(errors({['cst'+i]:79.99}),/CST/)
 if(i>=3&&i<=6)assert.match(errors({['mark'+i]:49.99}),/尚差/)
 if(i>6)assert.match(errors({['pass'+i]:'no',[key]:3}),/用尽/)
 if(i<=8)assert.match(errors({...c,['map'+(i-1)]:'no'}),/Form C/)
}
assert.equal(errors({basic:1,attempt1:10}),'')
assert.match(errors({...c,basic:49.99}),/基础笔试/)
const doc=readFileSync(new URL('./demo-chiro.txt',import.meta.url),'utf8').trim().replaceAll('\r','')
const go=()=>{
 const draft=stabilise(doc,[doc],[])
 const other=draft.values.filter(r=>r.key==='other').map(r=>r.text).join(' · ')
 const p={...profile({route:'foreign'}),other}
 const report=analyse(x,p,prepare('',''),{asOf:'2026-11'})
 return [report.chiro,recommendInputs(report,p)]
}
const [r,inputs]=go()
assert.deepEqual(r.issues,[])
assert.equal(r.rows.length,26)
for(const [name,v] of Object.entries(inputs))assert.equal(v,String(base[name.slice(prefix.length)]),name)
for(let i=0;i<2;i++)assert.deepEqual(go(),[r,inputs])
const conflict=chiroEvidence(doc+'\nCCEA Section 3: 25%\nCCEA CST 7: 101%',{})
assert.equal(conflict.issues.length,2)
assert(!conflict.inputs.gate_CCEA_mark3)
const testBatch=allResults(prepare('',''),'2026-11',{other:doc,gate_CCEA_route:'exam',gate_CCEA_form:'local'})
let checked=false
for(const [,[[name],branches]] of testBatch)if(name===x.name){
 const branch=branches.find(row=>row.authority==='CCEA')
 assert.deepEqual(branch.chiro,r)
 assert(branch.criteria[0].issues.some(t=>t.includes('能力评估依据')))
 checked=true
 break
}
assert(checked)
if(process.argv[2]){
 for(const [f,h] of Object.entries(chiroHashes))assert.equal(createHash('sha256').update(readFileSync(process.argv[2]+'/org/'+f)).digest('hex'),h,f)
 writeFileSync(process.argv[2]+'/RewardSchool-CCEA.csv','\ufeff'+csv.join('\n')+'\n')
}
console.log('CCEA · 52 program rows, forms A–E, 10 sections, 7 CST marks, 26 evidence rows × 3, date windows and conflicts passed')
