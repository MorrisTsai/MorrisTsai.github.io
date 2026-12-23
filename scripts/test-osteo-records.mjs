import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {localDraft} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
import {awards} from '../pr/osteopathy.js'
import {documentBreak} from '../pr/course-ledger.js'
import {serviceRecords} from '../pr/report-audit.js'
const x=all.find(x=>x.name==='Osteopath'),k='gate_AOAC_'
const table=[['版本','案例','文件順序','試算路徑','推薦輸入','衝突','重播','合成文件']]
const reg=['Certificate of general registration as an osteopath','Registration start date: 2024-01-01','Registration expiry date: 2024-12-31']
const letter=['AOAC Migration Skills Assessment','Outcome: Suitable for migration purposes','Date of issue: 2024-07-10','Valid until: 2026-06-30']
const profile={basis:'reg',timing:'yes',window:'yes',asAt:'2024-07-01',inviteDate:'2025-01-01',submission:'2024-07-01',visaDay:'2025-01-05'}
for(const rev of [false,true]){
 function test(label,docs,extra={},study='',choice){
  const run=()=>{
   const normal=(rev?[...docs].reverse():docs).map(v=>mask(v.join('\n')))
   const {fields}=localDraft({normal,local:[],categories:normal.map(()=>'proof')},false)
   const p={...fields,authority:'AOAC',...Object.fromEntries(Object.entries({...profile,...extra}).map(([key,v])=>[k+key,v]))}
   const r=analyse(x,p,prepare(study,''),{asOf:'2026-11',choice})
   const inputs=recommendInputs(r,p)
   for(const key of ['current','standing','ausUni','anzoc','nzDecision','registrationProof','letterLimit','award'])assert(!inputs[k+key])
   const checked=evaluate(x,{...inputs,...p},evidence,r)[0]
   return {r,inputs,checked,audit:serviceRecords(r)}
  }
  const v=run()
  for(let n=1;n<3;n++)assert.deepEqual(run(),v)
  const {osteo:o}=v.r
  table.push([ruleVersion,label,rev?'逆序':'正序',extra.basis||profile.basis,Object.entries(v.inputs).map(([key,value])=>key.slice(k.length)+'='+value).join(' / '),o.issues.join(' / '),'一致',docs.map(d=>d.join(' | ')).join(' // ')])
  return {...v,o}
 }
 const expected={gate_AOAC_from:'2024-01-01',gate_AOAC_until:'2024-12-31',gate_AOAC_outcome:'suitable',gate_AOAC_decision:'2024-07-10',gate_AOAC_issued:'2024-07-10',gate_AOAC_expiry:'2026-06-30'}
 for(const docs of [[letter,reg],[letter,letter,reg],[reg,reg,letter],[reg,['AOAC 移民評估結果函','評估結果：適合移民','簽發日：2024年7月10日','有效期至：2026年6月30日']],[reg,['Australasian Osteopathic Accreditation Council','Migration Skills Assessment','Your skills are suitable for migration purposes.','Issued on: 10 July 2024','Expiry date: 30 June 2026']]]){
  const t=test('兩類分開',docs)
  assert.deepEqual(t.inputs,expected,JSON.stringify(t.o))
  assert.deepEqual(t.o.issues,[])
 }
 for(const verdict of ['Not suitable','unsuitable','not suitable for migration purposes','不適合移民','不适合']){
  const t=test('否定結果',[reg,[letter[0],'Result: '+verdict,...letter.slice(2)]])
  assert.equal(t.inputs[k+'outcome'],'pending')
  assert(!t.inputs[k+'issued']&&!t.inputs[k+'decision'])
  assert.match(t.checked.issues.join(' '),/不适合/)
 }
 for(const docs of [[letter,[...letter.slice(0,2),'Issued on: 2024-07-11']],[letter,[letter[0],'Outcome: not suitable',...letter.slice(2)]],[letter.slice(0,2),[letter[0],...letter.slice(2)]],[letter.concat(reg)],[letter.concat('Form 1C')],[letter.concat('Date of issue: 2024-02-30')],[letter.concat('Outcome: suitable pending confirmation')],[letter.concat('Valid until: 01/02/2026')],[letter.slice(0,3).concat('Valid until: 2024-06-01')]]){
  const t=test('拒絕拼接或衝突',docs)
  assert(!t.inputs[k+'issued']&&!t.inputs[k+'outcome'],JSON.stringify(t.o))
  assert(t.o.conflicts?.length)
 }
 for(const docs of [[reg.slice(0,2),[reg[0],reg[2]]],[reg,reg.slice(0,2).concat('Registration expiry: 2025-01-01')],[reg.slice(0,2).concat('Registration expiry: 2023-01-01')],...['limited','provisional','non-practising'].map(v=>[[reg[0].replace('general',v),...reg.slice(1)]])]){
  const t=test('註冊期間衝突',[letter,...docs])
  assert(!t.inputs[k+'from']&&!t.inputs[k+'until'])
  assert.equal(t.inputs[k+'decision'],expected.gate_AOAC_decision)
  assert(t.o.conflicts?.length)
 }
 for(const extra of [{decision:'2024-07-11'},{expiry:'2026-06-29'},{until:'2024-12-30'},{outcome:'submitted'},{submission:'2025-01-01'},{visaDay:'2026-07-01'}]){
  const t=test('申報或日期衝突',[reg,letter],extra)
  assert(t.o.conflicts?.length)
  assert.match(t.checked.issues.join(' '),/暂停邀请时点/)
 }
 for(const d of [[reg],[[letter[0],letter[2]]],[['AOAC Form 1A']],[['AOAC Form 1B','AOAC Stage 1: 2024-07-10']],[['AOAC Written: 80%']]]){
  const t=test('不推斷結論',d)
  assert(!t.inputs[k+'outcome']&&!t.inputs[k+'issued'])
 }
 assert(!test('機構隔離',[['OsteoBA Migration outcome: 2024-07-10']]).inputs[k+'decision'])
 for(const route of ['cap','spa','tt']){
  const t=test('註冊途徑隔離',[reg,letter],{basis:'pending',route})
  assert.deepEqual(t.inputs,{})
 }
 for(const [id,name] of Object.entries(awards)){
  const [school,title]=name.split(' · '),basis=id==='unitec'?'unitec':'degree'
  const degree=title.replace(' / ','/\n')
  const end='Completion date: 2024-02-29'
  const opts={basis,window:'no'}
  for(const v of [title,degree,title.replace(' / ',' / '),title.replace(' / ','\n/ ')]){
   const study=mask(school+'\n'+v+'\n'+end)
   assert(study.startsWith('[学校]'))
   const t=test('完整學位 '+id,[letter],opts,study)
   assert.equal(t.o.qualification?.id,id,study)
   assert.equal(t.inputs[k+'awardDate'],'2024-02-29')
  }
  for(const incomplete of [title.split(' / ')[1],degree.replace('/\n','/\n'+documentBreak+'\n'),title+' pending',title+'\n'+documentBreak+'\nBachelor of Laws']){
   const t=test('非完整或跨檔 '+id,[letter],opts,incomplete+'\n'+end)
   assert(!t.o.qualification&&!t.inputs[k+'awardDate'],incomplete)
  }
  const multi=title+'\n'+end+'\n'+documentBreak+'\nBachelor of Laws\nCompletion date: 2022-06-30'
  const a=test('指定學歷 '+id,[letter],opts,multi,'1')
  assert.equal(a.inputs[k+'awardDate'],'2024-02-29')
  assert(!test('另一學歷 '+id,[letter],opts,multi,'2').inputs[k+'awardDate'])
  assert(!test('日期不一致 '+id,[letter],{...opts,awardDate:'2024-03-01'},multi,'1').inputs[k+'awardDate'])
 }
}
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-osteo-records.csv'),'\ufeff'+table.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(ruleVersion,table.length-1,'AOAC proof, award and outcome cases ×3 passed')

