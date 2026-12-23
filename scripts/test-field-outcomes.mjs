import {sidCheck} from '../pr/sid.js'
// Exercise each applicable, ordinary form field in its own active context.
// Dedicated branch ledgers have separate suites for their combined decisions.
import assert from 'node:assert/strict'
import {witness} from './field-scenarios.mjs'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate} from '../pr/rules.js'
import {specialRoutes,specialChecks} from '../pr/special-routes.js'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {ruleVersion} from '../pr/rules.js'
const counts={date:0,number:0,option:0,answer:0,vet:0},problems=new Map()
const tested=[['版本','職業序號','英文名稱','評估機構','欄位','項目','類型','實測輸入','檢查']]
for(const [i,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[i],i)
 for(const group of [...rules(x,evidence),...specialRoutes(x)]){
  const packs=new Map()
  for(const f of group.fields){
   if(f.branchOnly)continue
   if(['preOrder','specialAward'].includes(f.key)){
    const ordered=f.key==='preOrder'
    const issue=ordered?'资历前分支的先后顺序及不重叠性待核实':'特殊资格尚未核对'
    const checks=x.pages.flatMap(pg=>pg.paths.map(path=>Boolean(ordered?path.pre:path.manual)))
    assert(checks.some(Boolean),x.name)
    for(const answer of ['','no','yes']){
     const result=evaluate(x,{authority:group.name,[f.key]:answer},evidence).find(g=>g.name===group.name)
     assert.deepEqual(result.branches.map(b=>b.issues.includes(issue)),checks.map(flag=>flag&&answer!=='yes'),x.name)
    }
    tested.push([ruleVersion,i+1,x.name,group.name,f.key,f.label,'vet','空白 / no / yes','僅影響適用的分支'])
    counts.vet++
    continue
   }
   const p=witness(f,group)
   assert(p,f.key)
   const key=JSON.stringify(p)
   if(!packs.has(key))packs.set(key,{p,fields:[]})
   packs.get(key).fields.push(f)
  }
  for(const {p,fields} of packs.values()){
   const run=(get,only)=>{
    const profile={...p,...Object.fromEntries((only?[only]:fields).map(f=>[f.key,get(f)]))}
    if(group.sid)return sidCheck(group,profile)
    return (group.a?evaluate(x,profile,evidence):specialChecks(x,profile)).find(r=>r.name===group.name)
   }
   const invalid=f=>f.date?'2025-02-29':f.unit?'-1':f.values?'__not_an_option__':'no'
   const valid=f=>f.date?'2024-02-29':f.unit?'0':f.values?Object.keys(f.values).find(k=>k!=='pending'&&k!=='other')||Object.keys(f.values)[0]:'yes'
   const neg=run(invalid),pos=run(valid)
   for(const f of fields){
    const key=f.date?'date':f.unit?'number':f.values?'option':'answer'
    const reject=r=>r.issues.some(line=>line.includes(f.label))
    const rejected=reject(neg)||reject(run(invalid,f))
    const accept=r=>key==='number'||!group.a&&!group.sid&&key==='answer'||r.details.some(line=>line.includes(f.label))||valid(f)==='pending'&&r.issues.some(line=>line.includes(f.label)&&line.includes(f.values.pending))
    const accepted=accept(pos)||accept(run(valid,f))
    if(!rejected||!accepted){
     problems.set(f.key,[group.name,f.label,rejected,accepted,valid(f)])
     continue
    }
    counts[key]++
    tested.push([ruleVersion,i+1,x.name,group.name,f.key,f.label,key,invalid(f),valid(f)==='pending'?'僅可選待核，繼續提示':key==='number'?'拒絕負數':key==='answer'?'確認與缺件分開':'無效值與有效值分開'])
   }
  }
 }
}
console.log(counts,problems.size,[...problems].slice(0,10))
assert.equal(problems.size,0)
assert.equal(tested.length-1,27946+31*2+32*3+35*12+362*17+57*6+129+362*42+5+134+4*11+32*2) // Includes JRFA milestones and conditional NQF qualifications
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-field-outcomes.csv'),'\ufeff'+tested.map(row=>row.map(cell=>'"'+String(cell).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')

