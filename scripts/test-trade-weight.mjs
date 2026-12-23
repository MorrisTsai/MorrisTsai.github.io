import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {weights,allocateWeight,completeWeight} from '../pr/trade-weight.js'
import {packages} from '../pr/tra-units.js'
import {trainingEvidence} from '../pr/trade-evidence.js'
import {localDraft} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'

const read=(id,lines)=>trainingEvidence({options:[[id]]},id+'\n'+lines.map(k=>k+' C').join('\n')).documents[0].packs[0]
const rows=id=>Object.entries(packages[id].units).filter(([,v])=>!v.groups.core).map(([id,u])=>({id,...u}))
// Independent enumeration assigns each whole unit to at most one group.
function brute(id,list){
 const {groups,total,minimum}=weights[id]
 const used=groups.map(()=>0)
 let best=0
 function step(i){
  if(i===list.length){
   const sum=used.reduce((s,t)=>s+t,0)
   if(groups.reduce((s,g,j)=>s+Math.max(g.min,used[j]),0)<=total||minimum&&groups.every((g,j)=>used[j]>=g.min))best=Math.max(best,Math.min(total,sum))
   return
  }
  step(i+1)
  const {points,groups:allowed}=list[i]
  for(const [j,g] of groups.entries())if(allowed[g.key]&&used[j]+points<=g.max){
   used[j]+=points
   step(i+1)
   used[j]-=points
  }
 }
 step(0)
 return best
}
let cases=0,branches=0
for(const [id,rule] of Object.entries(weights)){
 const pool=rows(id)
 assert.equal(allocateWeight(id,pool).short,0,id)
 const shared=pool.filter(v=>Object.keys(v.groups).length>1)
 assert(shared.length<=3)
 for(let n=0;n<16;n++){
  const batch=[...shared]
  for(let j=0;j<pool.length&&batch.length<9;j++){
   const row=pool[(n*7+j*13)%pool.length]
   if(!batch.includes(row))batch.push(row)
  }
  const plan=allocateWeight(id,batch)
  assert.equal(Math.min(plan.allocated,rule.total),brute(id,batch),id)
  assert.deepEqual(plan,allocateWeight(id,[...batch].reverse().concat(batch)))
  const ids=plan.groups.flatMap(v=>v.units)
  assert.equal(new Set(ids).size,ids.length)
  for(const g of plan.groups){
   assert.equal(g.points,g.units.reduce((s,k)=>s+packages[id].units[k].points,0))
   assert(g.points<=g.max)
   for(const code of g.units)assert(packages[id].units[code].groups[g.key])
  }
  assert(plan.allocated+plan.need<=rule.total||rule.minimum&&!plan.need)
  cases++
 }
 for(const [code,u] of Object.entries(packages[id].units)){
  for(const group of u.alternatives||[]){
   for(const path of group){
    const got=read(id,[code,...path]).rows[0].needs
    const label=group.map(p=>p.join(' + ')).join(' 或 ')
    assert(!got.includes(label),code)
    branches++
   }
  }
 }
}
const direct=read('UEE30820',['UEEEL0003','UEECD0043'])
const pair=read('UEE30820',['UEEEL0003','UEECD0044','UEECD0046'])
assert.deepEqual(direct.rows[0].needs,pair.rows[0].needs)
assert(read('UEE30820',['UEEEL0003','UEECD0044']).rows[0].needs.includes('UEECD0043 或 UEECD0046'))
const instrument=packages.UEE41120.units.UEEIC0042
assert.deepEqual(instrument.alternatives.map(o=>o.length),[2,4])
const whole=read('UEE41120',['UEEEL0046','UEEIC0014'])
assert.equal(whole.weight.allocated,60)
assert.deepEqual(whole.weight.outside,['UEEEL0046'])
assert.equal(read('UEE42220',['UEEHA0004','UEEHA0022','UEEHA0026']).weight.allocated,140)
const text=readFileSync(new URL('./demo-trade-lift.txt',import.meta.url),'utf8')
const study=localDraft({normal:[mask(text)],categories:['study'],local:[]},true).fields.study
const lift=trainingEvidence({options:[['UEE41120']]},study).documents[0].packs[0]
assert.equal(lift.total,440)
assert.equal(lift.core,360)
assert.equal(lift.weight.short,60)
assert.equal(lift.weight.groups[2].missing,40)
assert.equal(lift.weight.groups[0].points,20)
assert.equal(cases,320)
assert(branches>480)
console.log({qualifications:Object.keys(weights).length,cases,branches})


for(const [id,rule] of Object.entries(weights)){
 const pool=rows(id)
 for(const count of [0,1,3,5,9,17,pool.length]){
  const passed=new Set(pool.slice(0,count).map(v=>v.id))
  const plan=completeWeight(id,packages[id].units,passed)
  assert(plan,id)
  assert.equal(plan.allocation.reduce((n,r)=>n+r.points,0),plan.points)
  assert(rule.minimum?plan.points>=rule.total:plan.points===rule.total)
  assert.equal(new Set(plan.used.concat(plan.missing)).size,plan.used.length+plan.missing.length)
  assert(plan.used.every(c=>passed.has(c)))
  assert(plan.missing.every(c=>!passed.has(c)))
  assert.equal(plan.used.reduce((n,c)=>n+packages[id].units[c].points,0),plan.credit)
  for(const [i,g] of plan.allocation.entries()){
   assert(g.points>=rule.groups[i].min&&g.points<=rule.groups[i].max)
   assert.equal(g.points,g.units.reduce((n,c)=>n+packages[id].units[c].points,0))
   assert(g.units.every(c=>packages[id].units[c].groups[g.key]))
  }
 }
}
const forced=read('UEE41120',['UEEEL0026','BSBOPS203'])
assert.equal(forced.weight.allocated,40)
assert.equal(forced.weight.example.credit,20)
assert.equal(forced.weight.example.missing.length,1)
assert.equal(forced.weight.example.allocation[2].points,60)
console.log('140 verified full-catalogue completions and indivisible lift elective boundary passed')


const demo=name=>mask(readFileSync(new URL('demo-trade-'+name+'.txt',import.meta.url),'utf8'))
const trial=(id,...normal)=>trainingEvidence({options:[[id]]},localDraft({normal,categories:normal.map(()=>'study'),local:[]},true).fields.study).documents.flatMap(d=>d.packs)[0]
const jewel=trial('MEM30619',demo('jewellery'))
assert.equal(jewel.total,97)
assert.equal(jewel.weight.allocated,64)
assert.equal(jewel.weight.short,0)
const marine=rows('MEM30719').filter(r=>r.groups.A&&r.points%2===0)
assert.equal(allocateWeight('MEM30719',marine).short,1)
assert.equal(read('MEM40119',['TLILIC0003']).total,0)
assert.equal(read('MEM30919',['MEM50001']).total,1)
const tool=demo('toolmaking'),higher=demo('engineering')
const upgrade=trial('MEM40119',tool,higher).upgrades[0]
assert.equal(upgrade.plan.total,24)
assert.equal(upgrade.plan.short,0)
assert.deepEqual(upgrade.duplicates,['MEM07005'])
const ordinary=trial('MEM40119',higher,demo('jewellery')).upgrades[0]
assert.equal(ordinary.plan.total,36)
assert.equal(ordinary.plan.short,4)
assert.equal(trial('MEM40119',tool,higher.replace('MEM04020 C','MEM04020 NYC')).upgrades[0].plan.need,4)
for(const bad of [tool.replace(/MEM0[0-9]+ C/g,'MEM99999 C'),tool+'\nRevoked',tool.replace('R3','R1'),tool.replace('MEM31519','MEM31822'),tool.replace('Certificate III','Certificate II')])assert(!trial('MEM40119',higher,bad).upgrades)
assert.equal(trial('MEM40119',higher+'\n'+tool),undefined)
console.log('Engineering units, exact vs minimum points, Certificate III exclusions and advanced pathways checked')
