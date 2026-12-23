import {buildFinder} from '../pr/search.js'
import {submittedRank,supportLines,majorChoices} from '../pr/submitted.js'
import {enrich} from '../pr/discover.js'
import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import assert from 'node:assert/strict'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
import {initialise} from '../pr/assessment-record.js'
initialise(rows,index,evidence)
const search=buildFinder(rows,index,evidence)
const rank=(study,...work)=>submittedRank(rows,search,evidence,{study,work},'2025-12')
import {ruleVersion} from '../pr/rules.js'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
const groups=new Map()
for(const row of rows)for(const pg of row.pages){
 const record=evidence.pages[pg.slug]
 assert.equal(record.hash,pg.hash)
 for(const term of record.majors){
  if(!groups.has(term))groups.set(term,[])
  groups.get(term).push(row)
 }
}
const audit=[['版本','職業','代碼','專業','找職業','提交後排序','三次逐項比對']]
for(const [term,expected] of groups){
 const text='Major: '+term
 const exact=search('主修：'+term)
 const result=rank(text)
 assert.deepEqual(rank(text),result,term)
 assert.deepEqual(rank(text),result,term)
 const directRows=exact.map(v=>v.row.i).sort((a,b)=>a-b)
 const submittedRows=result.filter(v=>v.support?.degrees.length).map(v=>v.row.i).sort((a,b)=>a-b)
 assert.deepEqual(submittedRows,directRows,term)
 const links=majorChoices(result,[],search)
 assert.equal(links.length,1,term)
 assert.equal(links[0].count,directRows.length,term)
 assert.deepEqual(search(links[0].query),exact,term)
 assert.deepEqual(majorChoices(result,exact.map(m=>m.row),search),[])
 for(const row of expected){
  assert(exact.some(m=>m.row===row),row.name+' '+term)
  const i=result.findIndex(m=>m.row===row)
  assert(i>=0,row.name+' '+term)
  const m=result[i]
  assert(m.support?.degrees.includes(term)&&!m.requestedOnly&&!m.career,row.name+' '+term)
  assert(supportLines(m).some(t=>t.includes(term)))
  audit.push([ruleVersion,row.name,row.code,term,'已找到',i+1,'一致'])
 }
}
assert.equal(audit.length,1058)
import {fieldKey} from '../pr/vet-study.js'
import {discoveryFields} from '../pr/study-fields.js'
const supplemental=new Set(),coverage=new Set(rows.filter(r=>r.pages.some(p=>evidence.pages[p.slug].majors.length)))
const extra=[audit[0]]
for(const row of rows){
 const terms=discoveryFields(row)
 if(row.conflict||!row.authorities.length)assert.deepEqual(terms,[])
 for(const term of terms){
  coverage.add(row)
  supplemental.add(term)
  assert(search('主修：'+term).some(m=>m.row===row&&m.reason.includes('专业方向探索')),row.name+' '+term)
 }
}
assert.equal(coverage.size,690)
for(const term of supplemental){
 const query='主修：'+term
 const manual=search(query)
 const submitted=rank(query)
 assert.deepEqual(rank(query),submitted,term)
 assert.deepEqual(rank(query),submitted,term)
 const direct=submitted.filter(m=>m.support?.degrees.length)
 assert.deepEqual(direct.map(m=>m.row.i).sort(),manual.map(m=>m.row.i).sort(),term)
 for(const m of direct.filter(m=>m.support.exploratory)){
  assert(!m.career&&!m.requestedOnly,term)
  const original=manual.find(v=>v.row===m.row).hits[0]
  assert.deepEqual(m.support.exploratory,[original])
  assert.equal(fieldKey(original,true),fieldKey(term,true))
  assert(supportLines(m).some(t=>t.includes('专业方向探索')&&t.includes(original)),term)
  assert(!supportLines(m).some(t=>t.includes('专页示例')),term)
  extra.push([ruleVersion,m.row.name,m.row.code,term,'探索',submitted.indexOf(m)+1,'一致'])
 }
}
for(const [term,code] of [['Veterinary Science','234711'],['獸醫學','234711'],['Civil Engineering','233211'],['土木工程','233211'],['Computer Science','261311'],['Accounting','221111']]){
 assert.equal(search('Major: '+term)[0].row.code,code,term)
 assert.equal(rank('Major: '+term)[0].row.code,code,term)
 assert.equal(rank('Bachelor of '+term)[0].row.code,code,term)
 assert(!rank('Major: '+term+'\nAward revoked').some(m=>m.support?.exploratory),term)
 assert(!rank('Minor: '+term).some(m=>m.support?.exploratory),term)
 assert(!rank('','Major: '+term).some(m=>m.support?.exploratory),term)
}
assert.equal(rank('Major: Veterinary Science','2021-01 - 2024-12 Software Engineer paid 38 hours per week')[0].row.name,'Software Engineer')
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-exploratory-fields.csv'),'\ufeff'+extra.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(coverage.size,'ordinary occupations,',supplemental.size,'extra field names,',extra.length-1,'exploratory links ×3')
const shipping='Shipping and Logistics'
const labelsFor=study=>rank(study).map(m=>m.row.name)
const fleet=['Fleet Manager','Transport Company Manager']
assert.deepEqual(search(shipping).slice(0,2).map(m=>m.row.name),fleet)
assert.deepEqual(labelsFor('主修：'+shipping),fleet)
assert.deepEqual(labelsFor('Bachelor of '+shipping),fleet)
assert.deepEqual(labelsFor('Major: '+shipping+'\nAward revoked'),[])
assert.deepEqual(labelsFor('Major: '+shipping+'\nAward revoked\n=== 文件分隔 ===\nMajor: Graphic Design'),['Graphic Designer'])
for(const prefix of ['Minor: ','Major: Not ','辅修：','主修：未完成','Planned major: '])assert.deepEqual(labelsFor(prefix+shipping),[],prefix)
assert.equal(rank('Major: '+shipping,'2021-01 - 2024-12 Software Engineer paid 38 hours per week')[0].row.name,'Software Engineer')
assert.deepEqual(labelsFor('Bachelor of Business Administration'),[])
assert(!search('主修：'+shipping,true,true).some(m=>m.reason?.includes('专业示例')))
assert(!search(shipping,false,false,false).some(m=>m.reason?.includes('专业示例')))
for(const row of rows)for(const q of [row.name,row.cn,row.code].filter(Boolean))assert(search(q).some(m=>m.row===row&&m.score>=10000),q)
const stale=buildFinder(rows,index,{pages:{'fleet-manager':{majors:[shipping],hash:'changed'}}})
assert(!stale(shipping).some(m=>m.reason?.includes('专业示例')))
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-VET-major-search.csv'),'\ufeff'+audit.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log('Verified '+groups.size+' distinct fields, 1057 occupation matches, manual and submitted ×3, 714 names and codes')


const engineeringStudy='Bachelor of Engineering\nCIV101 結構力學 6 credits HD\nCIV102 土壤力學 6 credits HD\nABC103 English Literature 6 credits HD'
assert.equal(rank(engineeringStudy)[0].row.code,'233211')
assert(!rank(engineeringStudy).some(m=>m.row.code==='312512'))
assert.equal(rank('Major: Mechanical Engineering Technology')[0].row.code,'312512')

