import assert from 'node:assert/strict'
import {join} from 'node:path'
import {writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate,ruleVersion,rules} from '../pr/rules.js'
const output=[['版本','職業','代碼','總學分','每學年','填報比例','原始 ICT 學分','結果','三次逐項比對']]
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
let excluded=0
for(const x of rows){
 const authority=x.authorities.find(v=>v.startsWith('ACS'))
 if(!authority)continue
 const code=x.codes[2022]||x.codes[2013]
 const fields=rules(x,evidence).flatMap(g=>g.fields)
 const controls=fields.filter(f=>['gate_ACS_yearCredits','gate_ACS_awardCredits','gate_ACS_loadProof'].includes(f.key))
 if(['224114','224115','224999'].includes(code)){
  assert.equal(controls.length,0)
  excluded++
  continue
 }
 assert.equal(controls.length,3)
 for(const [whole,year] of [[7200,4800],[24000,8000],[1500,500],[1250,625],[9600,4800],[6000,6000],[10000,3333]]){
  for(const delta of [-1,0,1]){
   if(year+delta>whole)continue
   for(const fromFile of [true,false]){
    const pct=Math.floor((year+delta)*10000/whole)
    const p={authority,degree:'Diploma',ict:'major',field:'related',acsPath:'general',gate_ACS_research:'none',gate_ACS_study:'dLoad',gate_ACS_related:100,gate_ACS_ratio:pct/100,gate_ACS_yearCredits:year/100,gate_ACS_awardCredits:whole/100,gate_ACS_loadProof:'yes'}
    assert(controls.every(f=>f.when(p)&&!f.when({...p,gate_ACS_study:'d1'})&&!f.when({...p,acsPath:'rpl'})))
    const ledger=fromFile?{acsSummary:{bounds:{},program:1,total:whole/100,computing:(year+delta)/100,specific:(year+delta)/100}}:null
    const run=()=>evaluate(x,p,evidence,ledger)[0]
    const result=run()
    assert.deepEqual(run(),result)
    assert.deepEqual(run(),result)
    const expected=fromFile?delta>=0:pct*whole>=year*10000
    assert.equal(result.details.some(s=>s.includes('达到一个学年')),expected)
    assert.equal(result.details.some(s=>s.includes('尚差')&&s.includes('ICT 学分')),!expected)
    assert.equal(result.issues.some(s=>s.includes('课程比例与所报')),!expected)
    assert(!result.details.some(s=>s.endsWith(' · 辅修')))
    output.push([ruleVersion,x.name,code,whole/100,year/100,pct/100,fromFile?(year+delta)/100:'按填報比例',expected?'滿一學年':'不足','一致'])
   }
  }
 }
}
assert.equal(excluded,3)
assert.equal(output.length-1,32*40)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-acs-annual-load.csv'),'\ufeff'+output.map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log(ruleVersion,output.length-1,'ACS academic load boundaries x3, exact credits and manual ratios verified')

