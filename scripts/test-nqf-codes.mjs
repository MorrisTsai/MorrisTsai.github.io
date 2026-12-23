import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {nqf,careMatches} from '../pr/childcare.js'
import {ruleVersion} from '../pr/rules.js'
const key=s=>s.normalize('NFKC').replaceAll('‐','-').toUpperCase()
const map=new Map(),cases=[]
for(const row of nqf){
 const source=row.id===636?['TEAC12MV2','TEAC11M','TEAC12M','C154 FDZ-M V1 with C143 CM. ver1','C143FDZ with C143CZU','TEAC20M-T, ver 1','TEAC18MT','TEAC18MTV1']:
  row.id===595?['EBECB/EBECS','EBECB','EBECS']:row.code.split(' / ').flatMap(c=>c.split(',').map(v=>v.trim()))
 for(const code of new Set([...source,...(row.info?.codes||[])])){
  if(!code||code==='See notes')continue
  cases.push({row,code})
  if(!map.has(key(code)))map.set(key(code),new Set())
  map.get(key(code)).add(row.key)
 }
}
const report=[['版本','表單選項','來源列號','代碼','全部候選','自動帶入','原文與大小寫','未授予及撤銷','重跑']]
for(const {row,code} of cases){
 const expected=[...map.get(key(code))]
 const baseline=careMatches('Course Code: '+code)
 assert.deepEqual(baseline.matches,expected,code)
 if(expected.length>1||[710,869].includes(row.id))assert.deepEqual(baseline.inputs,{},code)
 else assert.equal(baseline.inputs.gate_ACECQA_item,row.key,code)
 for(const line of ['Course Code: '+code,'課程代碼：'+code.toLowerCase(),'Qualification code: '+code.toUpperCase()]){
  assert.deepEqual(careMatches(line),baseline,code)
  for(const text of [line+' - not awarded',line+'\nAward status: withdrawn',line+'\n課程狀態：未完成']){
   const held=careMatches(text)
   assert.deepEqual(held.matches,expected,code)
   assert.deepEqual(held.inputs,{},code)
   assert(held.alerts.some(a=>a.includes('暂停自动带入')),code)
  }
 }
 report.push([ruleVersion,row.key,row.id+1,code,expected.join(' | '),baseline.inputs.gate_ACECQA_item||'待核','通過','通過',3])
}
assert.equal(cases.length,643)
for(const line of ['Course code: 31520.11','Course code: MTeach(unknown)','Course code: BEDECP(NEW)','course code: 31520.1A','Course code: ver 1','2022-12-30','2019/12/31','Course code: XCHC50121','Course code: CHC50121-test'])assert.deepEqual(careMatches(line).matches,[],line)
console.log('NQF',cases.length,'mappings',map.size,'normalized codes',cases.filter(({code})=>map.get(key(code)).size>1).length,'ambiguous mappings')
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-NQF-codes.csv'),'\ufeff'+report.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
