import {buildFinder} from '../pr/search.js'
import {enrich} from '../pr/discover.js'
import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import assert from 'node:assert/strict'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
const search=buildFinder(rows,index)
assert.equal(search('').length,714)
assert.throws(()=>buildFinder(rows,index.slice(1)))
for(const [q,code] of Object.entries({
 '写代码':'261312','寫程式':'261312','軟體工程師':'261313','做帳':'221111','廣告投放':'225111',
 '照顧老人':'254412','幼教':'241111','資料分析':'224114','土木工程':'233211','做蛋糕':'351112',
 'Software Architect':'261313','Software Developer':'261312','做網站':'261212','串接 API':'261312',
 '我平常幫公司做網站，串接 API，維護後台':'261312','做網站 用 React':'261212',
 '我在餐廳炒菜':'351411','架構設計':'261313','開發網站':'261212'
})){
 const results=search(q)
 assert.equal(results[0]?.row.code,code,q)
 assert.deepEqual(search(q),results)
}
assert(!search('土木工程').some(x=>x.row.code.startsWith('3312')))
assert(!search('Java').some(x=>x.row.code==='261212'))
assert.equal(search('写代码').length,5)
assert.equal(search('zzzznosuchjob').length,0)
assert.equal(search('Software Architect')[0].reason,'ABS 别名或细分职业')
for(const row of rows){
 assert(index[row.i].abs.length)
 for(const q of [row.name,row.cn,...Object.values(row.codes)]){
  assert(search(q).some(x=>x.row===row&&x.score>=10000),q)
 }
}
console.log('Verified all names and codes for',rows.length,'occupations and fixed ranking cases')
assert.equal(search('Technical Product Manager. Game Developer. Built game mechanics with artists.',true)[0].row.code,'261211')
assert.equal(search('Product Manager. Market research, pricing and product marketing',true)[0].row.code,'225113')
assert.equal(search('art creative designer high detail experience',true).length,0)
assert.equal(search('Software Engineer built Python APIs',true)[0].row.code,'261313')
console.log('Document context cases passed')

for(const row of rows)for(const title of [row.name,row.cn]){
 const hits=search(title,true)
 assert.equal(hits[0]?.row.name,row.name,title)
}
for(const [title,code] of Object.entries({'Chief Mate 1,500 GT 24 hour voyage 8 hours per day':'231214','Ship Captain':'231213','Engineer Watchkeeper':'231212','Marine Surveyor':'231215','土木工程技术员':'312212'})){
 assert.deepEqual(search(title,true).map(x=>x.row.code),[code],title)
}
assert(!search('Work experience paid 20 hours per week in Australia 2023-01-01',true).length)
assert(search('Marine Surveyor and Surveyor',true).some(x=>x.row.name==='Surveyor'))
assert(search('土木工程技术员，木工',true).some(x=>x.row.code.startsWith('3312')))
console.log('All 1428 English/Chinese document titles and isolated fragments checked')


import {careerRank,careerLabel} from '../pr/career.js'
const rank=(...documents)=>careerRank(search(documents.join(' '),true),documents,'2025-12')
for(const row of rows)for(const title of [row.name,row.cn]){
 const first=rank('2022-01 - 2023-12 '+title+' paid 38 hours per week')[0]
 assert.equal(first.row.name,row.name,title)
 assert.equal(first.career?.months,24,title)
 assert.deepEqual(first.career.sources.map(r=>[r.doc,r.line,r.from,r.until]),[[1,1,'2022-01','2023-12']])
}
const junior='2022-01 - 2022-12 Procurement Specialist paid 38 hours per week'
const senior='2023-01 - 2024-12 Purchasing Manager paid 38 hours per week'
for(const cases of [[junior,senior],[senior,junior],[junior+'\n'+senior],[senior+'\n'+junior]]){
 const result=rank(...cases)
 assert.equal(result[0].row.name,'Procurement Manager')
 assert.equal(result[0].career.months,24)
 assert.equal(result[1].career.months,12)
 assert.deepEqual(rank(...cases),result)
 assert.match(careerLabel(result[0].career),/2024-12/)
}
assert.equal(rank(senior,senior)[0].career.months,24)
assert.equal(rank(junior.replace('2022-12','present'),senior)[0].career.ongoing,true)
for(const text of ['never worked as','assistant to','reported to','seeking','volunteer','student of','no experience as']){
 const result=rank(senior.replace('Purchasing',text+' Purchasing'))
 assert(!result.some(m=>m.career),text)
}
assert(!rank('2022-01 - 2023-12','Purchasing Manager').some(m=>m.career))
assert(!rank('2026-01 - 2026-12 Purchasing Manager').some(m=>m.career))
assert.equal(rank('2023-01 - 2024-12 Post Office Manager')[0].row.name,'Post Office Manager')
console.log('1428 dated document titles · occupation, source, calendar months, overlapping roles and promotion order passed')


for(const input of ['Psychological assessment and intervention','Clinical Psychologist. Psychological assessment','Clinical Assessment','Assessment'])assert.ok(!search(input,true).some(v=>v.row.code==='262115'),input)
for(const [input,target] of [['Cyber security assessment','262115'],['Clinical psychology','272311'],['Educational and developmental psychology','272312'],['Organizational psychology','272313'],['Counselling psychology','272399']])assert.equal(search(input,true)[0]?.row.code,target,input)

for(const [job,code] of [['Translator','272413'],['Interpreter','272412']]){
 const work=job+' paid 40 hours per week\nProfessional '+(job==='Translator'?'Translation':'Interpreting')+' in medical settings'
 assert.equal(search(work,true)[0]?.row.code,code)
 assert(!search(work,true).some(m=>m.row.code.startsWith('2544')))
 assert(search(work+'\nRegistered Nurse (Medical)',true).some(m=>m.row.code==='254418'))
}

for(const job of ['Hospital Pharmacist','Retail Pharmacist']){
 const body=job+' in Australia paid 21 hours per week\nMedication review and dispensing medicines\nPatient-centred medication management and health promotion'
 assert.deepEqual(search(body,true).map(v=>v.row.name),[job])
 for(const [code,name] of [['399913','Dispensing Optician'],['254414','Registered Nurse (Community Health)'],['224213','Health Information Manager']])assert(search(body+'\n'+name,true).some(v=>v.row.code===code),name)
}

for(const job of ['Hospital Pharmacist','Retail Pharmacist']){
 const doc=job+' in Australia paid 21 hours per week\nFull registration from: 2014-01-01\nFirst payslip: 2014-01-12\nLast payslip: 2020-12-23\nMedication review and dispensing medicines\nPatient-centred medication management and health promotion'
 assert.deepEqual(search(doc,true).map(v=>v.row.name),[job])
}
assert(search('First Aid Trainer',true).some(v=>v.row.name==='First Aid Trainer'))
