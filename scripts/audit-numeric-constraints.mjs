import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {witness} from './field-scenarios.mjs'
import {sidCheck} from '../pr/sid.js'
import {numberLimits,numberIssue,checkedNumbers} from '../pr/number-limits.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {specialRoutes,specialChecks} from '../pr/special-routes.js'
import {enrich} from '../pr/discover.js'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
const fields=[]
for(const [i,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[i],i)
 for(const g of [...rules(x,evidence),...specialRoutes(x)])for(const f of g.fields.filter(f=>f.unit))fields.push({i,x,g,f})
}
const table=[['版本','職業序號','英文名稱','評估機構','欄位','標題','單位','表單上限','輸入間隔','分支','錯誤間隔','超出上限','負數','合法刻度']]
const tally=new Map()
for(const {i,x,g,f} of fields){
 const step=f.step??(f.unit==='分'?0.5:1),cap=f.max??(f.unit==='分'?9:f.unit==='个月'?960:30000)
 assert.deepEqual(numberLimits(f),{step,min:0,max:cap})
 assert([1,10,0.5,0.1,0.01,0.001,'any'].includes(step))
 assert(Number.isInteger(cap)&&cap>0)
 tally.set(step,(tally.get(step)||0)+1)
 const p=witness(f,g)
 assert(p)
 const name=x.name+' '+g.name+' '+f.key
 const run=v=>{
  const profile=Object.freeze(v===undefined?{...p}:{...p,[f.key]:String(v)})
  const r=g.sid?sidCheck(g,profile):(g.a?evaluate(x,profile,evidence):specialChecks(x,profile)).find(r=>r.name===g.name)
  return r
 }
 const blank=run()
 const fail=v=>{
  const message=numberIssue(f,v)
  assert(message.includes(f.label),name+' '+v)
  const {values}=checkedNumbers([f],Object.freeze({...p,[f.key]:v}))
  assert(!Object.hasOwn(values,f.key),name)
  const invalid=run(v)
  assert(invalid.issues.includes(message),name+' '+v+' '+message)
  // Invalid claims must never create a positive detail or help a branch.
  for(const k of ['details','branches','materials'])assert.deepEqual(invalid[k],blank[k],name+' '+k)
 }
 const sample=step==='any'?'0.0000001':String(step)
 const over=cap+(step==='any'?1:step)
 const invalidStep=step==='any'?'不限精度':String(step/2)
 fail('-1')
 fail(over)
 if(step!=='any')fail(invalidStep)
 for(const v of ['0',sample,String(cap)]){
  assert.equal(numberIssue(f,v),'',name+' '+v)
  const source=Object.freeze({...p,[f.key]:v})
  assert.equal(checkedNumbers([f],source).values[f.key],v)
 }
 const valid=run(sample)
 assert(!valid.issues.some(t=>t.startsWith('数值无效 · '+f.label)||t.startsWith('超出输入范围 · '+f.label)),name)
 table.push([ruleVersion,i+1,x.name,g.name,f.key,f.label,f.unit,cap,step,f.branchOnly?'分支':'一般',invalidStep,over,-1,sample])
}
const field={key:'v',label:'test',unit:'分'}
for(const v of ['0x05','2.49999999999999999','9.0000000000000001','1e-9999','   ','1,5','NaN','Infinity',true,[],{},'2.51',-1])assert(numberIssue(field,v),String(v))
for(const v of [null,undefined,'','0',0,'5e-1','9.000','08.50','5000e-4','.5',0.5,9])assert.equal(numberIssue(field,v),'',String(v))
const file={...field,step:'any',max:5}
assert(numberIssue(file,'5.000000000000000001'))
assert.equal(numberIssue(file,'0.00000000000000001'),'')
assert.equal(fields.length,5620+32)
assert.equal(fields.filter(({f})=>f.branchOnly).length,30)
console.log(ruleVersion,fields.length,'numeric fields, invalid increment, cap, negative, valid and typed checks',Object.fromEntries(tally))
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-numeric-scan.csv'),'\ufeff'+table.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))

const limits=[['版本','職業序號','職業','機構','欄位','條件','分支','下限','單位','低一格','測試']]
for(const {i,x,g,f} of fields){
 if(f.branchOnly)continue
 const step=numberLimits(f).step
 const cases=[]
 const add=(key,options)=>{for(const [v,min] of Object.entries(options))cases.push([{[key]:v},min])}
 if(f.key==='jrpMonths')add('gate_TRA_stage',{entry:0,work:6,final:12})
 else if(f.key==='imlWork')add('imlDegree',{yes:36,no:60})
 else if(f.key==='cwaWork'){
  const type=g.fields.find(q=>q.key==='cwaType')
  const general=['Community Worker','Welfare Worker'].includes(x.name)
  assert.equal(Object.hasOwn(type.values,'non'),!general,x.name)
  if(general){
   const invalid=evaluate(x,{authority:g.name,cwaType:'non',cwaWork:'23'},evidence).find(r=>r.name===g.name)
   assert(invalid.issues.includes('选项无效 · '+type.label))
   assert(![...invalid.issues,...invalid.details].some(s=>s.includes(f.label)))
  }
  add('cwaType',{related:x.name==='Welfare Worker'?24:12,...(general?{}:{non:24})})
 }
 else if(f.key==='qsWork')add('qsPath',{one:12,two:24,three:24,four:12})
 else if(f.key==='poWa')add('poRoute',{482:12,regional:24,perth:36})
 else if(f.key==='sidMonths')add('sidTraining',g.licensed?{yes:48,no:72}:{yes:36,no:60})
 else if(f.min>0)cases.push([{},f.min])
 if(!cases.length)continue
 const p=witness(f,g)
 for(const [extra,limit] of cases){
  const name=[x.name,g.name,f.key,JSON.stringify(extra)].join(' ')
  const run=v=>{
   const profile={...p,...extra,[f.key]:String(v)}
   const result=g.sid?sidCheck(g,profile):(g.a?evaluate(x,profile,evidence):specialChecks(x,profile)).find(r=>r.name===g.name)
   return result.issues.filter(s=>s.includes(f.label)&&s.includes('尚差'))
  }
  assert.equal(numberIssue(f,limit),'',name)
  assert.deepEqual(run(limit),[],name)
  const less=Number((limit-step).toFixed(6))
  if(limit>0){
   assert(less>=0,name)
   assert.equal(numberIssue(f,less),'',name)
   assert(run(less).length,name+' '+less+' below '+limit)
  }
  limits.push([ruleVersion,i+1,x.name,g.name,f.key,f.label,Object.entries(extra).map(v=>v.join('=')).join(' / '),limit,f.unit,limit?less:'','欄位下限通過'])
 }
}
assert.equal(limits.length-1,4607+32)
console.log('Numeric minimum checks',limits.length-1)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-numeric-minima.csv'),'\ufeff'+limits.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))

