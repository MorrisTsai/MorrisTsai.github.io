import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
import {rules,evaluate} from '../pr/rules.js'
import {osap} from '../pr/osap.js'
const rows=catalog.occupations.filter(x=>!x.pages.length&&x.authorities.length)
assert.equal(rows.length,328)
const names=new Set()
for(const x of rows)for(const g of rules(x)){
 names.add(g.a)
 assert(g.fields.some(f=>f.key.startsWith('gate_')&&!/_(timing|issued|expiry|inviteDate)$/.test(f.key)),x.name)
}
const test=(name,authority,p,extra={})=>{
 const x=rows.find(x=>x.name===name)
 assert(x,name)
 const result=evaluate(x,{...p,authority,...Object.fromEntries(Object.entries(extra).map(([k,v])=>['gate_'+authority.split(' ')[0]+'_'+k,String(v)]))})
 assert.equal(result.length,1)
 return result[0].issues.join('\n')
}
const chef=(path,extra,profile={})=>test('Chef','TRA',{traPath:path,...profile},extra)
assert.match(chef('msa',{visa:'ordinary',passport:'China'}),/命中 OSAP/)
assert.doesNotMatch(chef('msa',{visa:'ordinary',passport:'other'}),/命中 OSAP/)
assert.match(chef('msa',{employee:'yes',employeeDocs:1}),/尚差 1种/)
assert.doesNotMatch(chef('msa',{employee:'yes',employeeDocs:2}),/尚差 1种/)
assert.match(chef('msa',{offSelf:'yes',offSelfDocs:2}),/每年.*尚差 1种/)
assert.doesNotMatch(chef('jrp',{employee:'yes',employeeDocs:0},{jrpMonths:6}),/JRWA · 从|尚差 2种/)
assert.match(chef('jrp',{},{jrpMonths:5}),/JRWA · 从/)
assert.match(test('Electrician (General)','TRA',{traPath:'os1',osType:'nf'},{visa:'ordinary'}),/选项无效 · Pathway 1 · 执照与培训/)
assert.equal(Object.keys(osap).length,29)
let combos=0
for(const [c,table] of Object.entries(osap)){
 const x=rows.find(x=>x.codes['2013']===c)
 for(const passport of table==='*'?['other']:table){
  assert.match(test(x.name,'TRA',{traPath:'msa'},{visa:'ordinary',passport}),/命中 OSAP/,c)
  combos++
 }
}
const software=(extra,p={})=>test('Software Engineer','ACS',{degree:'Bachelor',ict:'major',field:'related',acsPath:'general',...p},extra)
assert.match(software({study:'b3',ratio:32.99,related:64.99,hours:19.5}),/课程比例与/)
assert.match(software({study:'b3',ratio:33,related:64.99}),/不足 65/)
assert.doesNotMatch(software({study:'b3',ratio:33,related:65,hours:20}),/课程比例与|不足 65|尚差/)
assert.doesNotMatch(software({study:'b3',ratio:22},{ict:'minor'}),/课程比例与/)
assert.match(software({study:'b3',ratio:21.99},{ict:'minor'}),/课程比例与/)
assert.match(software({rpl:1},{acsPath:'rpl'}),/尚差 1种/)
const timing={timing:'yes',inviteDate:'2026-12-20',issued:'2023-12-21'}
assert.match(software(timing),/超过两年/)
assert.doesNotMatch(software({...timing,issued:'2024-12-21'}),/超过两年|边界日期/)
assert.match(software({...timing,issued:'2024-12-20'}),/边界日期/)
assert.match(software({...timing,issued:'2024-12-19'}),/超过两年/)
assert.match(software({...timing,expiry:'2025-01-01'}),/已过期/)
assert.match(software({...timing,issued:'2025-02-29'}),/日期无效/)
assert.match(test('Cardiologist','MedBA',{reg:'other'},{entry:'standard',supervision:46}),/尚差 1周/)
assert.doesNotMatch(test('Cardiologist','MedBA',{reg:'general'},{entry:'standard',supervision:0,...timing,issued:'2010-01-01'}),/尚差|超过三年|AMC/)
for(const agency of ['CAANZ','IPA','CPAA']){
 const account=band2=>test('Accountant (General)',agency,{degree:'Bachelor'},{language:'test',band2})
 assert.match(account(6.5),/写作 尚差 0.5分/)
 assert.doesNotMatch(account(7),/写作 尚差/)
}
assert.match(test('Middle School Teacher','AITSL',{practice:45},{setting:'split',primary:9,lower:36}),/尚差 1天/)
assert.match(test('Retail Pharmacist','APharmC',{pharm:'knowledge'},{awardDate:'after',after:47}),/尚差 1个月/)
assert.doesNotMatch(test('Retail Pharmacist','APharmC',{pharm:'knowledge'},{awardDate:'before',before:36,after:0}),/尚差/)
assert.match(test('Interpreter','NAATI',{},{cert:'pending'}),/仅 Recognised/)
assert.match(test('Speech Pathologist','SPA',{},{route:'os',months:61,hours:2000,recent:999}),/尚差 1小时/)
assert.doesNotMatch(test('Speech Pathologist','SPA',{},{route:'os',months:60,hours:2000,recent:999}),/尚差 1小时/)
console.log(rows.length,'occupations',names.size,'authority groups',combos,'designated passport cases passed')
const survey=p=>test('Surveyor','ISNSW',{},p)
assert.match(survey({path:'c',marine:23}),/尚差 1个月/)
assert.doesNotMatch(survey({path:'c',marine:24,study:0}),/本科等值|尚差/)
assert.match(survey({path:'b',study:47}),/尚差 1个月/)
assert.match(survey({...timing,issued:'2024-12-19'}),/超过两年/)
assert.match(survey({era:'current',current:'PTE',currentPTE3:53}),/尚差 1分/)
assert.doesNotMatch(survey({era:'prior',prior:'PTE',priorPTE3:53,current:'PTE',currentPTE3:1}),/尚差/)

