import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion,activeField} from '../pr/rules.js'
import {packages} from '../pr/tra-units.js'
import {tradeRef} from '../pr/trade.js'
import {osap} from '../pr/osap.js'
import {programs} from '../pr/tra-programs.js'
import {psaEvidence,programRef,psaGuide} from '../pr/provisional.js'
import {localDraft} from '../pr/intake-transfer.js'
import {documentBreak} from '../pr/course-ledger.js'
import {mask} from '../pr/mask.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const jobs=all.filter(x=>x.authorities.some(k=>k.split(' (')[0]==='TRA'))
assert.equal(jobs.length,138)
const raw=mask(readFileSync(new URL('demo-trade-provisional.txt',import.meta.url),'utf8'))
const study=localDraft({normal:[raw],categories:['study'],local:[]},true).fields.study
const chef=jobs.find(x=>x.name==='Chef')
const form=(x,answers={})=>({authority:x.authorities.find(a=>a.startsWith('TRA')),traPath:'psa',study,
 ...Object.fromEntries(Object.entries({psaGoal:'graduate',psaStart:'2023-02-01',psaAward:'2025-07-15',psaApply:'2025-07-16',psaName:'same',psaCredit:'none',...answers}).map(([k,v])=>['gate_TRA_'+k,v]))})
const check=(x,p)=>evaluate(x,p,evidence).find(a=>a.a==='TRA'||a.name?.startsWith('TRA'))||evaluate(x,p,evidence)[0]
const report=[['version','job','policyCode','policyTitle','page','row','programs','referenceOptions','activePSAFields']]
let matched=0
const policyCodes=new Set()
for(const x of jobs){
 const p=form(x),ref=programRef(x),trade=tradeRef(x)
 const group=rules(x,evidence).find(g=>g.a==='TRA')
 const fields=group.fields.filter(f=>(!f.when||f.when(p))&&activeField(f.key,p)).map(f=>f.key)
 assert.equal(new Set(fields).size,fields.length)
 assert(group.links.some(l=>l.startsWith(psaGuide)))
 assert(fields.includes('gate_TRA_psaPassport'))
 assert(!fields.some(k=>['gate_TRA_timing','gate_TRA_passport','gate_TRA_visa','jrpMonths','gate_TRA_osRole','gate_TRA_psaExtra','gate_TRA_psaNameProof'].includes(k)))
 const run=()=>check(x,p)
 const r=run()
 assert.deepEqual(r,run())
 assert.deepEqual(r,run())
 assert(r.issues.some(s=>s.includes('第 6 行 · SITHCCC030 的结果列标记为 RPL')),x.name)
 assert(!r.notes.some(s=>s.includes('36 个月')||s.includes('38 小时')||s.includes('积分邀请时点')))
 assert(!r.issues.some(s=>s.includes('薪酬证明')||s.includes('全职等值')))
 if(ref.code){
  assert(ref.programs.includes('PSA'))
  assert.equal(ref.programs.includes('JRP'),!trade.excluded)
  assert.equal(ref.programs.includes('MSA'),!trade.excluded)
  assert.equal(ref.programs.includes('OSAP'),!!osap[ref.code])
  assert.equal(ref.title,programs[ref.code].title)
  policyCodes.add(ref.code)
  matched++
 }else{
  assert.equal(x.name,'Cabinet Maker')
  assert(r.issues.some(s=>s.includes('附件一未匹配')))
 }
 assert.equal(fields.includes('gate_TRA_alternateAward'),!trade.options?.length)
 for(const traPath of ['jrp','os1','os2','msa']){
  const clean={authority:p.authority,traPath,study}
  const stale={...p,traPath,gate_TRA_psaCredit:'rpl',gate_TRA_psaName:'changed'}
  assert.deepEqual(check(x,stale),check(x,clean),x.name+' '+traPath)
 }
 report.push([ruleVersion,x.name,ref.code,ref.title,ref.page,ref.row,ref.programs?.join(' '),trade.options?.length||0,fields.length])
}
assert.equal(matched,137)
assert.equal(policyCodes.size,133)
assert.deepEqual([...policyCodes].sort(),Object.keys(programs).sort())
const analysis=analyse(chef,form(chef),prepare(study),{asOf:'2026-01'})
assert.deepEqual(recommendInputs(analysis,{traPath:'psa'}),{gate_TRA_course:'1',gate_TRA_psaStart:'2023-02-01',gate_TRA_psaAward:'2025-07-15'})
const messages=(answers={},x=chef)=>check(x,form(x,answers)).issues.join('\n')
assert.match(messages(),/第 6 行 · SITHCCC030 .*不符合 PSA/)
assert.match(messages(),/第 5 行有转学分/)
assert.match(messages({psaCredit:'rpl'}),/不符合本项目要求/)
assert.match(messages({psaCredit:'ct'}),/USI/)
assert.match(messages({psaName:'changed'}),/姓名变更证明/)
assert.match(messages({psaApply:'2025-07-15'}),/同日/)
assert.doesNotMatch(messages(),/同日/)
assert.match(messages({psaAward:'2025-02-29'}),/日期无效/)
assert.match(messages({psaStart:'2026-01-01'}),/开始学习日晚于/)
assert.match(messages({psaGoal:'entry'},jobs.find(v=>v.name==='Electrician (General)')),/不适用 JRP/)
const use=d=>messages({psaGoal:'entry',psaLetter:'yes',psaOutcome:'2024-02-29',psaApply:'2024-02-28',psaAward:'2024-01-01',psaUse:d})
assert.match(use('2027-02-28'),/三周年边界/)
assert.match(use('2027-03-01'),/超过三年/)
assert.doesNotMatch(use('2027-02-27'),/三周年边界|超过三年/)
const multi=study+'\n'+documentBreak+'\nMEM30219\nAward date: 2024-02-29'
assert.deepEqual(psaEvidence(multi).inputs,{})
assert.equal(psaEvidence(multi,'MEM30219').inputs.gate_TRA_psaAward,'2024-02-29')
assert.deepEqual(psaEvidence(study+'\nRevoked').inputs,{})
assert.equal(psaEvidence(study+'\nAward date: 2024-01-01').inputs.gate_TRA_psaAward,undefined)
assert.deepEqual(psaEvidence('CT scan\nNo RPL\nCredit transfer: none').flags,{ct:[],rpl:[]})
const dateInputs={gate_TRA_psaStart:'2023-02-01',gate_TRA_psaAward:'2025-07-15'}
for(const [i,month] of 'January February March April May June July August September October November December'.split(' ').entries()){
 for(const variant of [month,month.slice(0,3).toUpperCase(),month.toLowerCase()]){
  for(const d of [variant+' 18, 2025','18 '+variant+' 2025']){
   assert.equal(psaEvidence('Award date: '+d).inputs.gate_TRA_psaAward,'2025-'+String(i+1).padStart(2,'0')+'-18',d)
  }
 }
}
for(const value of ['15 July 2025','July 15, 2025','2025年7月15日','15/07/2025','2025.7.15']){
 const trace=psaEvidence('開學日期：2023年2月1日\n發證日期：'+value+'\nAward date: 2025-07-15')
 assert.deepEqual(trace.inputs,dateInputs)
 assert.deepEqual(trace.dateIssues,[])
}
for(const invalid of ['05/07/2025','2025-02-29','July 2025','2025-07-15 or later','2025-07-16\nAward date: 2025-07-15']){
 const trace=psaEvidence('Award date: '+invalid)
 assert.deepEqual(trace.inputs,{})
 assert(trace.dateIssues.length)
}
assert(psaEvidence('Award date: 2024-01-01\nCourse start date: 2024-03-01').dateIssues.length)
for(const v of ['No RPL granted','RPL: not granted','Credit transfers: 0','先前學習認可：無','RPL: none | CT: N/A','Legend: RPL = Recognition of prior learning']){
 assert.deepEqual(psaEvidence(v).flags,{rpl:[],ct:[]},v)
}
for(const v of ['RPL available','SITHCCC030 RPL pending','XYZ888 RPL','SITHCCC030 RPL\nSITHCCC030 C','SITHCCC030 RPL\nSITHCCC030 CT','SITHCCC030 RPL not granted']){
 const trace=psaEvidence(v)
 assert(trace.flags.rpl.length)
 assert.deepEqual(trace.confirmed,[],v)
}
const results=[['版本','職業','資格','測試單元','文件順序','日期與跨檔核對','直接認列及經認列轉入','帶入後重算及修改']]
for(const x of jobs)for(const [i,[id]] of (tradeRef(x).options||[]).entries()){
 const unit=Object.entries(packages[id].units).find(([,u])=>Object.hasOwn(u.groups,'core'))[0]
 const course=String(i+1),base=form(x,{course})
 const other=(id==='MEM30219'?'SIT40521':'MEM30219')+'\nAward date: 2021-02-01\nSITHCCC030 RPL'
 const chosen=id+'\nCourse start date: 1 Feb 2023\nAward date: 15 July 2025\n'+unit+' C'
 const exact=chosen.replace(id,id+' '+tradeRef(x).options[i][1])
 const initial={authority:base.authority,traPath:'psa',study:exact}
 const recompute=p=>recommendInputs(analyse(x,p,prepare(p.study),{asOf:'2026-01'}),p)
 const proposal=recompute(initial)
 assert.deepEqual(proposal,{gate_TRA_course:course,...dateInputs},x.name+' '+id)
 const applied={...initial,...proposal}
 assert.deepEqual(recompute(applied),proposal,x.name+' '+id+' retain filled fields')
 assert.deepEqual(recompute({...applied,gate_TRA_psaCredit:'none'}),proposal,x.name+' '+id+' retain after other answers')
 const held=recompute({...applied,study:exact+'\nAward date: 16 July 2025'})
 assert(!held.gate_TRA_psaAward)
 assert.deepEqual(recompute({...applied,gate_TRA_course:'other'}),{})
 const sep='\n'+documentBreak+'\n'
 for(const text of [chosen+sep+other,other+sep+chosen]){
  const profile={...base,study:text}
  const read=()=>recommendInputs(analyse(x,profile,prepare(text),{asOf:'2026-01'}),profile)
  for(let n=0;n<3;n++)assert.deepEqual(read(),dateInputs,x.name+' '+id)
  const errors=check(x,profile).issues
  assert(!errors.some(v=>v.includes('结果列标记')||v.includes('日期不一致')||v.includes('有 RPL 字样')),x.name)
  for(const status of ['RPL','CT based on RPL']){
   const source=text.replace(unit+' C\n',unit+' '+status+'\n')
   const replaced=text.startsWith(chosen)?source:text.slice(0,-1)+status
   const result=check(x,{...profile,study:replaced})
   const found=result.issues.filter(v=>v.includes('结果列标记'))
   assert.equal(found.length,1,x.name+' '+status)
   assert.equal(found[0].includes('基于 RPL 转入'),status.startsWith('CT'))
   assert(found[0].includes(unit)&&found[0].includes('材料 '+(text.startsWith(chosen)?1:2)+' 第 4 行'))
  }
 }
 assert.deepEqual(psaEvidence(chosen+sep+chosen,id).inputs,{})
 assert.deepEqual(psaEvidence(other,id).inputs,{})
 results.push([ruleVersion,x.name,id,unit,'雙向各三次','一致','通過','通過'])
}
assert.equal(results.length,143)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-PSA-credit.csv','\ufeff'+results.map(r=>r.map(v=>JSON.stringify(v)).join(',')).join('\r\n')+'\r\n')
console.log('PSA qualification and credit isolation',results.length-1)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-TRA-programs.csv',report.map(r=>r.map(k=>JSON.stringify(k??'')).join(',')).join('\n')+'\n')
console.log('TRA policy',policyCodes.size,'codes',matched,'matches, PSA × 3 and route isolation × 4 on',jobs.length,'jobs')

