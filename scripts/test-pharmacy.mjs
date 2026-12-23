import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {profiles,relevance} from '../pr/relevance.js'

import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {stabilise} from '../pr/structure.js'
import {writeFileSync} from 'node:fs'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
import {au,nz,exam} from '../pr/pharmacy-programs.js'
const roles=all.filter(x=>x.authorities.includes('APharmC'))
assert.deepEqual(roles.map(x=>x.codes['2013']),['251511','251513'])
assert.deepEqual(exam,[[20,10,10,15,45],[20,30,30,10,10]])
const profile=(pharm,o={})=>({authority:'APharmC',pharm,...Object.fromEntries(Object.entries({submission:'2026-01-01',timing:'no',completed:'2013-12-31',claim:'yes',requested:'no',...o}).map(([k,v])=>['gate_APharmC_'+k,String(v)]))})
const issues=(pharm,o)=>evaluate(roles[0],profile(pharm,o),evidence)[0].issues.join('\n')
const csv=[['code','stream','variant','months','replays']]
const paths=[
 ['intl',{country:'au',ausCourse:'au18'}],['intl',{country:'nz',nzCourse:'nz0'}],
 ['nz',{country:'nz',nzBasis:'degree',nzReg:'nz',nzCourse:'nz1'}],['nz',{country:'other',nzBasis:'review',nzReg:'au'}],
 ['knowledge',{country:'other',entry:'degree',opra:'pass'}],['knowledge',{country:'uk',entry:'transfer',opra:'legacy'}],
 ['comp',{country:'ie',compBasis:'degree',compReg:'us',caop:'pass'}],['comp',{country:'other',compBasis:'review',compReg:'uk',caop:'second'}],
 ...['reg','expired','work','phd'].map(change=>['update',{change}])
]
for(const x of roles){
 const apRole=x.name.startsWith('Retail')?'retail':'hospital'
 const study=`Academic Transcript
Bachelor of Pharmacy
Course Code: P3001
Completion date: 2013-12-31
PHAR101 Pharmacology 6 credits PASS
PHAR102 Clinical Pharmacy 6 credits HD
PHAR103 Toxicology 6 credits FAIL
PHAR104 Drug Monitoring 6 credits PASS`
 const jobs=`2014-01 - 2020-12 ${x.name} in Australia paid 21 hours per week
Medication review and dispensing medicines
2020-01 - 2025-12 ${x.name} in Australia paid 38 hours per week
Patient-centred medication management and health promotion`
 const run=(route='intl',g={},d={},body=jobs)=>{
  const good={relevant:'yes',proof:'yes',apRole,apFrom:'2014-01-01',apTo:'2025-12-31',apSigned:'yes',apService:'yes',apVerified:'yes',apProof:'tax',apNew:'yes',...d}
  return analyse(x,profile(route,g),prepare(study,body),{asOf:'2026-06',decisions:[good,good]}).pharmacy
 }
 for(const [route,g] of paths){
  const p=profile(route,{previous:g.change==='expired'?'2021-01-01':'2024-01-01',changed:'2025-01-01',regStart:'2014-01-01',...g})
  const fields=rules(x,evidence)[0].fields.filter(f=>!f.when||f.when(p))
  for(const f of fields)if(!p[f.key])p[f.key]=f.values?Object.keys(f.values)[0]:f.date?'2028-01-01':f.unit?String(f.min):'yes'
  const result=evaluate(x,p,evidence)
  assert.deepEqual(result[0].issues,[],JSON.stringify([route,p,result[0].issues]))
  assert.deepEqual(result,evaluate(x,p,evidence))
  assert.deepEqual(result,evaluate(x,p,evidence))
  const r=run(route,g)
  assert.deepEqual(r,run(route,g));assert.deepEqual(r,run(route,g))
  const enabled=['intl','nz'].includes(route)||g.change==='work'
  assert.equal(r.timeline.length,enabled?120:0,JSON.stringify(r.rows))
  assert.equal(r.inputs.gate_APharmC_months,enabled?120:undefined)
  for(const [i,m] of r.timeline.entries()){
   const source=i<60?1:2
   assert.deepEqual(m,{month:new Date(Date.UTC(2016,i,1)).toISOString().slice(0,7),source,sources:i<48?[1]:i<60?[1,2]:[2],hours:source===1?21:38,role:apRole,region:'au'})
  }
  assert.deepEqual(r.courses.map(c=>c.candidate),[true,true,false,true])
  assert.deepEqual(r.matches,['au18'])
  assert.deepEqual(r.topics[0][3].courses,['PHAR101'])
  assert.deepEqual(r.topics[1][2].jobs,[1])
  csv.push([x.codes['2013'],route,g.change||g.compBasis||g.entry||g.nzBasis||g.country,r.timeline.length,3])
 }
 const count=(d,p={},route='intl',body=jobs)=>run(route,p,d,body).timeline.length
 for(const o of [{apRole:'intern'},{apRole:'industry'},{apService:'no'},{apSigned:''},{apVerified:'no'},{apFrom:'2026-01-01'},{apTo:'2015-12-31'},{apProof:''},{apProof:'pay'},{paid:'no'},{relevant:''},{proof:''},{hours:20},{region:'off'}])assert.equal(count(o),0,JSON.stringify(o))
 assert.equal(count({hours:20.01}),120)
 assert.equal(count({apNew:'no'},{change:'work'},'update'),0)
 assert.equal(count({region:'off',apOff:'yes'},{},'nz'),120)
 assert.equal(count({region:'off'},{},'nz'),0)
 assert.equal(count({apFrom:'2025-01-02'}),11)
 assert.equal(count({apFrom:'2025-01-01'}),12)
 assert.equal(count({apFrom:'2024-02-01',apTo:'2024-02-29'}),1)
 assert.equal(count({apFrom:'2024-02-01',apTo:'2024-02-28'}),0)
 assert.equal(count({},{submission:'2026-01-02'}),119)
 assert.equal(count({},{claim:'no'}),0)
 const document=jobs.replace('Medication review','Full registration from: 2014-01-01\nFull registration until: 2020-12-31\nFirst payslip: 2014-01-12\nLast payslip: 2020-12-23\nMedication review').replace('Patient-centred','\u5b8c\u6574\u8a3b\u518a\u8d77\u59cb\u65e5\uff1a2020-01-01\n\u5b8c\u6574\u8a3b\u518a\u8986\u84cb\u81f3\uff1a2025-12-31\n\u9996\u6708\u5de5\u8cc7\u55ae\u65e5\u671f\uff1a2020-01-12\n\u672b\u6708\u5de5\u8cc7\u55ae\u65e5\u671f\uff1a2025-12-12\nPatient-centred')
 const inferred={apProof:'pay',apFrom:undefined,apTo:undefined}
 assert.equal(count(inferred,{},'intl',document),120)
 assert.equal(count(inferred,{},'intl',document.replace('Medication review','First payslip: 2014-01-13\nMedication review')),72)
 if(process.argv[2])writeFileSync(process.argv[2]+'/demo-apc-'+apRole+'-proof.txt',document)
 const pay={apProof:'pay',apFirst:'2014-01-02',apLast:'2020-12-15'}
 assert.equal(count(pay),60)
 assert.equal(count({...pay,apFirst:'2014-02-01'}),0)
 assert.equal(count({...pay,apLast:'2021-01-01'}),0)
 if(process.argv[2])for(const [k,v] of Object.entries({study,jobs}))writeFileSync(process.argv[2]+'/demo-apc-'+apRole+'-'+k+'.txt',v)
}
for(const route of ['comp','knowledge']){
 assert.match(issues(route,{completed:'2005-12-31',before:35}),/尚差 1个月/)
 assert.doesNotMatch(issues(route,{completed:'2005-12-31',before:36}),/尚差/)
 assert.match(issues(route,{completed:'2006-01-01'}),/当天/)
 assert.match(issues(route,{completed:'2006-01-02',after:47}),/尚差 1个月/)
 assert.doesNotMatch(issues(route,{completed:'2006-01-02',after:48}),/尚差/)
}
assert.match(issues('comp',{caop:'failed'}),/转 Knowledge/)
assert.match(issues('comp',{country:'other',compBasis:'degree'}),/直接学历/)
assert.match(issues('knowledge',{country:'ie',entry:'degree'}),/通常 Knowledge/)
assert.match(issues('intl',{country:'other'}),/仅适用澳新/)
assert.match(issues('nz',{regEnd:'2025-12-31'}),/注册日期/)
assert.match(issues('update',{previous:'2025-01-01',change:'phd',changed:'2024-01-01'}),/变更日期/)
assert.match(issues('intl',{months:11}),/尚差 1个月/)
assert.doesNotMatch(issues('intl',{months:12}),/尚差/)
for(const [i,a] of au.entries()){
 const d=new Date(Date.parse(a[6])+86400000).toISOString().slice(0,10)
 assert.match(issues('intl',{country:'au',ausCourse:'au'+i,completed:d}),/届满/)
 assert.doesNotMatch(issues('intl',{country:'au',ausCourse:'au'+i,completed:a[6]}),/届满/)
}
for(const [i,title] of nz.entries())assert(evaluate(roles[0],profile('nz',{nzBasis:'degree',country:'nz',nzCourse:'nz'+i}),evidence)[0].details.join(' ').includes(title))
for(const n of [180,181]){
 const d=new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10)
 assert.equal(issues('intl',{requested:'yes',request:'2026-01-01',response:d}).includes('不在通知后'),n>180)
}
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-APharmC.csv',csv.map(r=>r.join(',')).join('\n')+'\n')
console.log('APharmC · 24 variants × 3, 1200 monthly comparisons, evidence, exam, degree and deadline boundaries passed')

assert.match(issues('update',{previous:'2023-01-01',change:'work'}),/已达三周年/)
assert.doesNotMatch(issues('update',{previous:'2023-01-02',change:'work'}),/已达三周年/)
assert.match(issues('update',{previous:'2024-01-01',change:'expired'}),/未过三周年/)
assert.doesNotMatch(issues('update',{previous:'2021-01-01',change:'reg'}),/已达三周年/)
