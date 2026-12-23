import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {boardReport} from '../pr/board-registration.js'
import {localDraft} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'
import {ruleVersion} from '../pr/rules.js'

const x={name:'Podiatrist'}
const key='gate_PodBA_clinical'
const rows=[['版本','語言','先後','總數','情境','自動時數','證據衝突','重播']]
const award='PodBA Award date: 2024-12-01'
const groups=[
 ['PodBA Assessed clinical placement: ',' to ',' hours'],
 ['PodBA 已考核臨床實習：',' 至 ',' 小時'],
 ['PodBA 已考核临床实习：',' 到 ',' 小时'],
 ['Ahpra Assessed professional placement: ',' - ',' hrs']
]
const run=(docs,mode='portfolio',manual='')=>{
 const normal=docs.map(v=>mask(v))
 const p=localDraft({normal,categories:docs.map(()=>'proof'),local:[]},false).fields
 return boardReport(x,'PodBA',{...p,gate_PodBA_plan:mode,[key]:manual},{study:[]})
}
for(const [index,[label,sep,unit]] of groups.entries()){
 for(const amount of [999.99,1000,1000.01]){
  const part=label+'2024-01-01'+sep+'2024-02-29 250.25'+unit
  const next=label+'2024-03-01'+sep+'2024-11-30 '+(amount-250.25).toFixed(2)+unit
  const total=label+amount+unit
  for(const [scenario,items,pass] of [
   ['兩段',[part,next],true],['跨檔重複',[next,part,next,part,total],true],
   ['總數重複',[total,part,next,total],true],['單檔',[part+'\n'+next+'\n'+total],true],
   ['相差百分之一小時',[part,next,label+(amount+.01).toFixed(2)+unit],false],
   ['跨日重疊',[part,next.replace('03-01','02-29'),total],false],
   ['同日不同時數',[part,next,part.replace('250.25','250.24')],false],
   ['晚於授予日',[part,next.replace('11-30','12-02')],false],
   ['日期無效',[part.replace('02-29','02-30'),next],false],
   ['授予日衝突',[part,next,award.replace('12-01','12-02')],false]
  ])for(const rev of [false,true]){
   const docs=[award,...items]
   if(rev)docs.reverse()
   const r=run(docs),ev=r.evidence
   for(let i=1;i<3;i++)assert.deepEqual(run(docs),r)
   assert.equal(ev.inputs[key],pass?String(amount):undefined,JSON.stringify({docs,ev}))
   assert.equal(ev.issues.length===0,pass)
   assert.deepEqual(ev.certificateIssues,[])
   assert(!run(docs,'listed').evidence.inputs[key])
   if(pass){
    const checked=run(docs,'portfolio',String(amount))
    assert.equal(checked.notes.some(t=>t.includes('低于建议值')),amount<1000)
    assert(checked.matrix.some(v=>v.label==='临床实践'&&v.value.startsWith(amount+' 小时')))
   }
   rows.push([ruleVersion,index+1,rev?'逆序':'正序',amount,scenario,ev.inputs[key]||'留空',ev.issues.join(' / '),'一致'])
  }
 }
}
assert.equal(rows.length,241)
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-podPlacement-boundaries.csv'),'\ufeff'+rows.map(r=>r.map(v=>JSON.stringify(v)).join(',')).join('\r\n'))
console.log(ruleVersion,'240 placements × 3, 4 layouts, duplicated files, declaration conflicts and advisory boundaries verified')

