import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
const csv=[['版本','職業','逐份學歷案例','各案重播','逐項撤回']]
const input={vaRegion:'cn',vaEra:'split',vaSpeed:'priority',vaReady:'yes',vaRoute:'new',vet_submission:'2025-01-01',
 cqv1_Month:'2008-09',cqv1_Status:'suitable',cqv1_Type:'bachelor',cqv1_Transfer:'no',cqv1_Outcome:'yes',
 cqv2_Month:'2008-10',cqv2_Status:'suitable',cqv2_Type:'master',cqv2_Transfer:'yes',cqv2_from1:'yes',cqv2_Previous:'yes',cqv2_Outcome:'yes',cqv2_BA:'1',cqv2_Bachelor:'yes',
 cqv4_Month:'2016-09',cqv4_Status:'suitable',cqv4_Type:'doctor',cqv4_Transfer:'no',cqv4_Outcome:'yes',cqv4_BA:'1',cqv4_MA:'2',cqv4_Doctor:'yes'}
const prep={cqv1_Status:'prepare',cqv2_Status:'external',cqv4_Status:'waiting',cqv4_Number:'yes'}
let total=0
for(const [idx,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[idx],idx)
 const g=rules(x,evidence).find(r=>r.a==='VETASSESS')
 if(!g){
  for(const r of evaluate(x,input,evidence))assert(!r.materials.some(m=>m.key.startsWith('cqv')))
  continue
 }
 const start=total
 function check(o,ok=false){
  const p={...input,...o,authority:g.name}
  const get=q=>evaluate(x,q,evidence).find(r=>r.name===g.name)
  const r=get(p)
  assert.deepEqual(get(p),r)
  assert.deepEqual(get(Object.fromEntries(Object.entries(p).reverse())),r)
  const combined=r.details.join(' ')
  if(p.vaRegion==='cn'&&p.vaEra==='split'){
   assert.equal(combined.includes('逐份 CQV 结果已由本人确认'),ok,x.name+JSON.stringify(o))
   assert.equal(combined.includes('加急前完成 CQV'),!ok)
  }
  total++
  return {materials:r.materials.filter(m=>m.key.startsWith('cqv')),issues:r.issues.join(' '),combined}
 }
 for(const malformed of [['2008-09'],{toString:'2008-09'},200809,'2008-09\n']){
  const profile=Object.freeze({...input,authority:g.name,cqv1_Month:malformed})
  const r=evaluate(x,profile,evidence).find(v=>v.name===g.name)
  assert(r.issues.some(v=>v.includes('有效颁发年月')),x.name)
  assert(!r.details.join(' ').includes('逐份 CQV 结果已由本人确认'))
  assert.deepEqual(evaluate(x,profile,evidence).find(v=>v.name===g.name),r)
 }
 const a=check({},true)
 assert.deepEqual(a.materials.map(m=>m.key),['cqv1_Outcome','cqv2_Outcome','cqv2_Previous','cqv2_Bachelor','cqv4_Outcome','cqv4_Doctor'])
 for(const m of a.materials){
  for(const value of ['','no']){
   const b=check({[m.key]:value})
   assert(b.issues.includes(m.label))
   assert.deepEqual(b.materials.filter(r=>r.key!==m.key),a.materials.filter(r=>r.key!==m.key))
  }
 }
 for(const [o,reason] of [
  [{cqv1_Month:'1981-12'},'1981 年或更早'],[{cqv1_Month:'2008-13'},'有效颁发年月'],[{cqv4_Month:'2025-02'},'晚于预计递交'],
  [{cqv2_BA:'2'},'关联有效'],[{cqv4_MA:'1'},'类别与所选'],[{cqv4_MA:'3'},'关联有效'],
  [{cqv1_Month:'2011-12'},'晚于本学历'],[{cqv4_Status:'failed'},'结果不支持'],
  [{cqv2_from1:''},'请关联转入'],[{cqv2_from4:'yes'},'转学分来源编号或时间无效'],
  [{cqv1_Transfer:'yes',cqv1_Previous:'yes',cqv1_from2:'yes',cqv1_Month:'2008-10'},'循环关联']]){
  assert(check(o).issues.includes(reason),reason)
 }
 check({cqv4_Transfer:'yes',cqv4_Previous:'yes',cqv4_from1:'yes',cqv4_from2:'yes'},true)
 assert(check({cqv1_Month:'1982-01'},true).combined.includes('1982-01 · 适用学位认证报告'))
 assert(check({cqv1_Month:'2008-10'},true).combined.includes('2008-10 · 适用学位在线验证报告'))
 assert(check({cqv2_Status:'waiting',cqv2_Number:'yes'}).combined.includes('可用于普通申请递件'))
 assert(!check({cqv2_Status:'waiting',cqv2_Number:'no'}).combined.includes('可用于普通申请递件'))
 for(const o of [{vaRegion:'other'},{vaEra:'old'}])assert.deepEqual(check(o).materials,[])
 const b=check(prep)
 const keys=b.materials.map(m=>m.key)
 assert(keys.includes('cqv1_Old')&&keys.includes('cqv2_New')&&!keys.includes('cqv1_New')&&!keys.includes('cqv2_Old'))
 assert(!check({...prep,cqv2_Type:'masterOnly'}).materials.some(m=>m.key==='cqv2_Graduation'))
 const answers=Object.fromEntries(keys.map(k=>[k,'yes']))
 assert(check({...prep,...answers}).materials.every(m=>m.state==='yes'))
 for(const m of b.materials){
  const c=check({...prep,...answers,[m.key]:'no'})
  assert(c.issues.includes(m.label))
  assert.deepEqual(c.materials.filter(r=>r.state!=='yes').map(r=>r.key),[m.key])
 }
 csv.push([ruleVersion,x.name,total-start,3,keys.length+a.materials.length*2])
}
assert.equal(csv.length,363)
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-cqv.csv'),'\ufeff'+csv.map(row=>row.map(s=>JSON.stringify(s)).join(',')).join('\r\n'))
console.log(ruleVersion,total,'cross-period CQV scenarios x3',csv[1])

