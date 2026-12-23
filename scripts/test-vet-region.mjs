import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {materialField} from '../pr/materials.js'
import {cqvSource,prioritySource} from '../pr/vet-region.js'
const csv=[['版本','職業','地區及加急案例','每案逐欄重播','欄位','材料']]
const base={Region:'other',Award:'registrar',Units:'yes',Iran:'no',Speed:'standard'}
const cn={Region:'cn',Era:'new',Type:'degree',Status:'suitable',Transfer:'no'}
const fast={Speed:'priority',Route:'new',Ready:'yes'}
const mixed={Region:'multi',Areacn:'yes',Areaeu:'yes',Areaph:'yes',Arealb:'yes',Supplement:'replace',Licence:'held',Equiv:'yes',Iran:'yes',Units:'no'}
let runs=0
for(const [idx,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[idx],idx)
 for(const g of rules(x,evidence)){
  const fs=g.fields.filter(f=>/^va[A-Z]/.test(f.key))
  if(g.a!=='VETASSESS'){assert.equal(fs.length,0);continue}
  assert(g.links.includes(cqvSource)&&g.links.includes(prioritySource))
  assert.equal(fs.length,42)
  const ms=fs.filter(materialField)
  assert.equal(ms.length,24)
  const all=Object.fromEntries(ms.map(f=>[f.key,'yes']))
  const start=runs
  const check=(values,keys,issue,detail)=>{
   const p={authority:g.name,...all,...Object.fromEntries(Object.entries({...base,...values}).map(([k,v])=>['va'+k,v]))}
   const get=()=>evaluate(x,p,evidence).find(r=>r.name===g.name)
   const r=get()
   for(let i=0;i<2;i++)assert.deepEqual(get(),r)
   const active=r.materials.filter(m=>/^va[A-Z]/.test(m.key))
   const expected=keys.split(' ').filter(Boolean).sort()
   assert.deepEqual(active.map(m=>m.key.slice(2)).sort(),expected,x.name)
   const problems=r.issues.filter(s=>/^(递件|多地区学历|1981|多份大陆|CQV|须先独立|请另核该层级)/.test(s)||s.includes('递件 · '))
   if(issue)assert.match(problems.join(' '),issue)
   else assert.deepEqual(problems,[])
   if(detail)assert.match(r.details.join(' '),detail)
   if(p.vaSpeed==='standard')assert(!r.details.some(s=>s.includes('加急单独核对')))
   runs++
  }
  const normal='AwardCopy Transcript'
  check({...cn,Region:'other',Outcome:'no',Licence:'held',Equiv:'yes'},normal)
  check({Region:'eu',Supplement:'replace',Award:'pending',Transcript:'no'},'SupplementAll')
  check({Region:'eu',Supplement:'extra',Award:'temporary'},normal+' SupplementCopy')
  check({Region:'eu',Supplement:'none',Units:'no'},normal+' Outline')
  check({Region:'ph',Licence:'held'},normal+' Exam LicenceCopy')
  check({Region:'ph',Licence:'passed'},normal+' Exam')
  check({Region:'ph',Licence:'na'},normal)
  check({Region:'lb',Equiv:'pending'},normal,/黎巴嫩/)
  check({Region:'lb',Equiv:'no',Iran:'yes'},normal+' Notice')
  check({...cn,...mixed,...fast},normal+' Outcome SupplementAll Exam LicenceCopy Approval Notice Outline',null,/完整欧洲补充说明仅替代/)
  check({...cn,...mixed,Areacn:'no',Areaph:'no',Arealb:'no',Areaeu:'no'},normal+' Notice Outline',/多地区/)
  check({...cn,Era:'early'},normal,/1981/)
  check({...cn,Era:'split'},normal,/跨验证时期/)
  check({...cn,Status:'failed'},normal,/CQV 结果不支持/)
  check({...cn,...fast,Status:'waiting'},normal+' Number',/尚未出结果/,/普通申请递件.*加急前完成 CQV/)
  check({...cn,Status:'waiting'},normal+' Number',/尚未出结果/,/普通申请递件/)
  check({...cn,Type:'doctor',Transfer:'yes'},normal+' Doctor Previous Outcome')
  check({...cn,Type:'master'},normal+' Bachelor Outcome')
  const prep=normal+' Identity Photo Exceptions'
  const degree=prep+' Degree Chinese English Templates'
  check({...cn,Status:'prepare',Type:'masterOnly'},degree+' Bachelor New',/独立申请/)
  check({...cn,Status:'external',Era:'old'},degree+' Graduation Old',/独立申请/)
  check({...cn,Status:'prepare',Type:'other'},prep,/另核该层级/)
  for(const route of ['new','renew','different','failed','review','other'])
   check({...cn,...fast,Route:route},normal+' Outcome',null,/failed|review/.test(route)?/不适用加急/:route==='other'?/需确认申请类别/:/机构核准/)
  check({...cn,...fast,Ready:'no'},normal+' Outcome',null,/需确认一次交齐/)
  csv.push([ruleVersion,x.name,runs-start,3,fs.length,ms.length])
 }
}
assert.equal(csv.length,363)
assert.equal(runs,362*28)
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-vet-region.csv'),'\ufeff'+csv.map(row=>row.map(s=>JSON.stringify(s)).join(',')).join('\r\n'))
console.log(ruleVersion,runs,'regional and priority scenarios ×3 across 362 VETASSESS occupations')

