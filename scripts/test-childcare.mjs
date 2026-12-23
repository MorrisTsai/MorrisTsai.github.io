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
import {careMatches,careRole,carePlacements,careChecks,nqf,nqfSearch} from '../pr/childcare.js'
const occupations=Object.fromEntries(all.filter(x=>x.authorities.includes('ACECQA')).map(x=>[careRole(x),x]))
assert.deepEqual(Object.keys(occupations).sort(),['centre','leader','osh','teacher','worker'])
const gates=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>['gate_ACECQA_'+k,String(v)]))
const study=`Bachelor of Early Childhood Education
Academic Transcript
EDU101 Child Development 6 credits HD
EDU102 Teaching methods 6 credits HD
Placement 1: supervised childcare ages 0-35 months 10 days
Placement 2: supervised preschool ages 3-5 years 30 days
Placement 3: supervised school ages 6-8 years 5 days`,body=`2020-01 - 2025-12 Child Care Centre Manager in Australia paid 20 hours per week
Managed staff, budgets, compliance and recruitment
2025-01 - 2025-12 Child Care Centre Manager in Australia paid 38 hours per week`
const verified={paid:'yes',proof:'yes',relevant:'yes',aceDocs:'yes',aceReg:'yes',aceHours:'yes',base:40,aceRole:'centre'}
const decisions=[verified,{...verified,base:38}]
const run=(role,fields={},ds=decisions,s=study,j=body)=>analyse(occupations[role],{authority:'ACECQA',...gates({path:'dual',submission:'2026-01-01',award:'2021-12-31',...fields})},prepare(s,j),{asOf:'2026-06',decisions:ds})
const issues=(role,fields)=>evaluate(occupations[role],{authority:'ACECQA',...gates(fields)},evidence)[0].issues.join('\n')
const actualFields=new Map()
for(const role of ['teacher','worker','leader','centre']){
 const fields=rules(occupations[role],evidence).find(g=>g.a==='ACECQA').fields
 const base=gates({path:'list'})
 for(const row of nqf){
  const p={...base,...gates({item:row.key})}
  const extra=fields.filter(f=>f.when&&!f.when(base)&&f.when(p)).map(f=>f.key.replace(/^gate_ACECQA_/,''))
  assert.equal(extra.includes('condition'),row.review,row.key)
  assert.equal(extra.includes('enrol'),row.cut?.key==='enrol',row.key)
  assert.equal(extra.includes('issuedCode'),!!row.info?.chain,row.key)
  assert.equal(extra.includes('issuer'),[7,8,1197,1198,1199].includes(row.id))
  assert.equal(extra.includes('historicIssuer'),[967,968].includes(row.id))
  assert.equal(extra.includes('actualTitle'),[710,869].includes(row.id))
  assert.equal(extra.includes('conversion'),[406,1149].includes(row.id))
  assert.equal(extra.includes('length'),[406,1149].includes(row.id))
  if(actualFields.has(row.key))assert.deepEqual(extra,actualFields.get(row.key),row.key)
  else actualFields.set(row.key,extra)
 }
}
const paths={}
for(const fields of actualFields.values()){
 const group=fields.includes('condition')?'confirmation':fields.some(k=>k!=='enrol')?'specific':'standard'
 paths[group]=(paths[group]||0)+1
}
console.log('NQF additional questions',paths)
const csv=[['id','level','scope','restriction','date','extra','state','boundary','scope_check','rank_check','conditional_inputs']]
assert.equal(nqf.length,1304)
assert.equal(nqf.filter(r=>r.where==='National').length,950)
assert.equal(nqfSearch('CHC50121').length,1)
assert.equal(nqf.filter(r=>r.review).length,49)
const categories={approval:233,alias:120,queensland:354,codes:20,names:163,transition:5,dates:5,conversion:1,exclusion:2,successor:10,history:2,currency:2}
for(const r of nqf){
 if(r.note&&!r.info)assert(r.condition||r.state,r.key)
 if(r.info)assert(r.extra&&!r.extra.startsWith('名录第'),r.key)
 for(const title of r.info?.titles||[])assert(nqfSearch(title).includes(r),title)
}
for(const [text,expected] of [
 ['CHC30125',['n109']],['CHC50121',['n106']],['D4011',[]],['CHC30221',[]],['CHC40221',[]],
 ['EU70 Master of Education (Early Years)',[]],['EU70',['n869']],['500/1901/6',['n320']],
 ['2022-03-01 1997 1999 4044',[]],['Course code: MHEC',['n8','n1197']],['CHC50121 CHC50113',['n83','n106']]
]){
 const one=careMatches(text)
 assert.deepEqual(one.matches,expected,text)
 if(expected.length!==1||text==='EU70')assert.deepEqual(one.inputs,{},text)
 if(['D4011','CHC30221','CHC40221'].includes(text)||text.includes('Early Years'))assert(one.alerts.length)
 for(let i=0;i<2;i++)assert.deepEqual(careMatches(text),one)
}
for(const text of ['CHC50121 - withdrawn','未完成 CHC50121','退學 D5005 Graduate Diploma of Early Childhood Education','D5005 Graduate Diploma of Early Childhood Education (incomplete)','Not awarded D5005 Graduate Diploma of Early Childhood Education','EU70 Master of Education (Early Childhood Teaching) pending','CHC50121 awarded\nCHC50121 discontinued','CHC50121 discontinued\nCHC50121 awarded']){
 const held=careMatches(text)
 assert.deepEqual(held.inputs,{},text)
 for(const role of ['teacher','leader','worker','centre']){
  const replay=()=>run(role,{path:'list'},[],study+'\n'+text).care
  const first=replay()
  assert.equal(first.inputs.gate_ACECQA_item,undefined,text)
  assert.equal(first.inputs.gate_ACECQA_issuedCode,undefined,text)
  assert.equal(first.inputs.gate_ACECQA_actualTitle,undefined,text)
  assert.deepEqual(first.alerts,held.alerts,text)
  assert.deepEqual(first,replay(),text)
  assert.deepEqual(first,replay(),text)
 }
 assert(held.alerts.some(s=>s.includes('暂停自动带入')),text)
}
assert.equal(careMatches('Other unit withdrawn\nCHC50121 awarded').inputs.gate_ACECQA_issuedCode,'CHC50121')
for(const [title,id,choice] of [['D5005 Graduate Diploma of Early Childhood Education','n710','diploma'],['EU70 Master of Education (Early Childhood Teaching)','n869','teaching']]){
 const fields={gate_ACECQA_actualTitle:choice,gate_ACECQA_item:id}
 assert.deepEqual(careMatches(title).inputs,fields)
 assert.deepEqual(careMatches(title.replace(' ','\n')).inputs,{})
 assert.deepEqual(careMatches(title+'\nD4011').inputs,{})
 assert.equal(run('centre',{path:'list'},[],study+'\n'+title).care.inputs.gate_ACECQA_actualTitle,choice)
}

for(const [kind,n] of Object.entries(categories))assert.equal(nqf.filter(r=>r.info?.kind===kind).length,n)
for(const r of nqf.filter(r=>r.info?.aliases))for(const alias of r.info.aliases)assert(nqfSearch(alias).includes(r))
for(const code of ['E330CR','E330 DA','E330DA','E30RO','E330WE','E330T']){
 const result=run('centre',{path:'list'},[],study+'\n'+code).care
 assert(result.matches.includes('n363')&&result.matches.includes('n369'))
 assert.equal(result.inputs.gate_ACECQA_item,undefined)
}
for(const role of ['teacher','centre','leader','worker']){
 const at=(id,o)=>issues(role,{path:'list',item:'n'+id,...o})
 for(const [id,combination] of [[153,'certificate'],[718,'bridge'],[1125,'social'],[1126,'socialECE'],[1232,'diploma'],[1239,'education'],[1240,'bachelor']]){
  assert.match(at(id,{combination:'other'}),/配套资格不符/)
  assert.doesNotMatch(at(id,{combination}),/配套资格不符/)
 }
 assert.match(at(1126,{combination:'social'}),/配套资格不符/)
 for(const id of [260,330,346,366,370,485,486,487,640,889,931,965,966,969,1051,1132,1205,1224,1231,1233,1239,1240,1242]){
  const stream=({346:'electives',485:'care',486:'care',640:'both',1051:'mj'})[id]||'early'
  assert.match(at(id,{stream:'other'}),/专业方向不符/)
  assert.doesNotMatch(at(id,{stream}),/专业方向不符/)
 }
 assert.match(at(1051,{stream:'early'}),/专业方向不符/)
 for(const row of nqf.filter(r=>r.info?.chain)){
  for(const issuedCode of row.info.chain)
   assert.equal(at(row.id,{issuedCode}).includes('证书代码不属于'),!row.code.split(/,\s*/).includes(issuedCode))
 }
 for(const [id,actualTitle] of [[710,'diploma'],[869,'teaching']]){
  for(const t of ['diploma','embedded','teaching','years','other'])
   assert.equal(at(id,{actualTitle:t}).includes('课程名称不符'),t!==actualTitle)
 }
 for(const id of [7,8,1197,1198,1199]){
  for(const award of ['2025-12-31','2026-01-01','2028-12-31','2029-01-01'])
   assert.equal(at(id,{issuer:'transfer',award}).includes('衔接授予'),award<'2026-01-01'||id>8&&award>'2028-12-31')
 }
 for(const id of [406,1149]){
  const valid=id===406?{conversion:'arts',length:'one'}:{conversion:'officer',length:'two'}
  assert.doesNotMatch(at(id,valid),/转换课程入学背景待核|转换课程学制不符/)
  assert.match(at(id,{conversion:'other',length:'other'}),/转换课程入学背景待核.*\n.*转换课程学制不符/)
 }
 for(const id of [967,968])for(const [historicIssuer,from,to] of [['kindergarten',1900,1973],['college',1983,1989],['university',1989,2099]]){
  for(const year of [1900,1973,1974,1982,1983,1988,1989,1990])
   assert.equal(at(id,{historicIssuer,award:year+'-12-31'}).includes('授予年代与历史校名'),year<from||year>to)
 }
 for(const id of [57,74]){
  assert.match(at(id,{award:'2012-08-26'}),/培训登记有效期边界/)
  assert.doesNotMatch(at(id,{award:'2012-08-25'}),/培训登记有效期边界/)
 }
 assert.match(at(949,{enrol:'2022-02-28'}),/早于名录所列开课/)
 assert.doesNotMatch(at(949,{enrol:'2022-03-01'}),/早于名录所列开课/)
 for(const award of ['1996-12-31','1997-01-01','1999-12-31','2000-01-01'])
  assert.equal(at(1162,{award}).includes('核对证书签发月份'),award<'1997-01-01'||award>'1999-12-31')
 for(const [id,keys] of [[238,['infant','primary']],[262,['combined']],[263,['combined']],[720,['m36']],[721,['m03','m36','both']],[723,['m03','m36','both']],[724,['m36']],[1348,['b5','b12']]]){
  assert.match(at(id,{}),/待选择 · 证书或成绩单列明的专业方向/)
  for(const focus of ['infant','primary','combined','m03','m36','both','b5','b12','other','pending'])
   assert.equal(at(id,{focus}).includes('名录方向须为'),!keys.includes(focus))
 }
 for(const id of [716,720])for(const entryDegree of ['education','related','both','other','pending'])
  assert.equal(at(id,{entryDegree}).includes('入学资格不符'),!['both',id===716?'education':'related'].includes(entryDegree))
 assert.match(at(1240,{dipLength:'other',award:'1996-12-31'}),/须为一年制/)
 assert.doesNotMatch(at(1240,{dipLength:'year',award:'1996-12-31'}),/须为一年制|须于 1997 年前/)
 assert.match(at(1240,{dipLength:'year',award:'1997-01-01'}),/须于 1997 年前/)
 for(const [id,start,before] of [[320,'2007-11-01','2007-10-31'],[321,'2014-05-01','2014-04-30'],[322,'2000-09-01','2000-08-31']]){
  assert.match(at(id,{award:before}),/核对证书签发月份/)
  assert.doesNotMatch(at(id,{award:start}),/核对证书签发月份/)
 }
 assert.doesNotMatch(at(322,{award:'2010-10-31'}),/核对证书签发月份/)
 assert.match(at(322,{award:'2010-11-01'}),/核对证书签发月份/)
 assert.match(at(260,{enrol:'2006-12-31'}),/入学早于名录/)
 assert.doesNotMatch(at(260,{enrol:'2007-01-01'}),/入学早于名录/)
 for(const row of nqf){
  const result=at(row.id,{})
  assert.equal(result.includes('已核对名录补充说明'),row.review,role+row.key)
 }
}
for(const row of nqf){
 const check=(role,changes={})=>{
  const o={item:row.key,path:'list',award:'1990-01-01',enrol:'1987-01-01',registration:'full',...changes},warnings=[]
  const details=[]
  careChecks(occupations[role],gates(o),k=>o[k],warnings,details)
  assert(details.every(v=>typeof v==='string'&&v.length),row.key)
  assert.equal(details.includes('名录第 '+(row.id+1)+' 项有补充说明，请对照 ACECQA 原文核实。'),row.note&&!row.info,row.key)
  if(row.info)assert(details.includes(row.extra))
  assert(!warnings.join().includes('undefined'))
  return warnings.join('\n')
 }
 const basic=check('teacher')
 assert.equal(basic.includes('昆州限定'),row.where!=='National',row.key)
 assert.equal(basic.includes('名录资格低于'),row.level!=='ECT',row.key)
 assert.equal(check('centre').includes('名录资格低于'),row.level==='Certificate III')
 assert.ok(!check('worker').includes('名录资格低于'))
 if(row.cut){
  assert.ok(!row.cut.unknown)
  const before=new Date(Date.parse(row.cut.date)-86400000).toISOString().slice(0,10)
  assert.match(check('teacher',{[row.cut.key]:row.cut.date}),/期限/)
  assert.doesNotMatch(check('teacher',{[row.cut.key]:before}),/期限/)
 }
 if(row.state)assert.equal(check('teacher',{registration:'inactive'}).includes('教师注册状态'),!['WA','VIC'].includes(row.state))
 csv.push([row.id,row.level,row.where,row.cut?.key,row.cut?.date,row.review,row.state,row.cut?'pass':'na','pass','pass',actualFields.get(row.key).join('|')])
}
assert.match(issues('teacher',{english:'ielts',version:'general',band0:7.5,band1:8,band2:7,band3:7}),/ECT · IELTS 听力/)
assert.match(issues('leader',{path:'dual',target:'Diploma',hours:279}),/少于 280/)
assert.match(issues('worker',{path:'dual',target:'Certificate III',hours:159}),/少于 160/)
assert.doesNotMatch(issues('worker',{path:'dual',target:'Certificate III',hours:160}),/少于 160/)
assert.match(issues('teacher',{path:'list',parchment:'letter',completion:'2025-02-28',submission:'2025-08-29'}),/超过六个月/)
assert.match(issues('teacher',{english:'islpr',submission:'2026-03-01',test:'2023-02-28'}),/三年内/)
assert.match(issues('worker',{path:'former',former:'wa',approved:'2012-08-01'}),/旧法批准须早于/)
for(const role of Object.keys(occupations)){
 const one=run(role).care
 for(let i=0;i<2;i++)assert.deepEqual(run(role).care,one)
 if(role!=='centre')assert.equal(one.timeline.length,0)
}
const report=run('centre').care
assert.deepEqual(report.inputs,{centre:30,centreRecent:24})
for(let i=0;i<48;i++){
 const m=report.timeline[i],over=i>=36
 assert.deepEqual(m,{month:new Date(Date.UTC(2022,i,1)).toISOString().slice(0,7),source:over?2:1,sources:over?[1,2]:[1],fresh:i>=12,fraction:over?1:0.5})
}
assert.equal(run('centre',{submission:'2026-01-02'}).care.recent,23.5)
assert.equal(run('leader',{},decisions.map(d=>({...d,aceRole:'leader'}))).care.inputs.leaderWork,30)
for(const key of Object.keys(verified))assert.equal(run('centre',{},[{...verified,[key]:'no'}]).care.total,0,key)
assert.deepEqual(run('teacher').care.inputs,gatesNumber({days:45,infant:10,preschool:30}))
function gatesNumber(o){return Object.fromEntries(Object.entries(o).map(([k,v])=>['gate_ACECQA_'+k,v]))}
const line='Placement 1: supervised childcare ages 0-5 years 280 hours'
assert.deepEqual(run('leader',{target:'Diploma',lines:line}).care.inputs,gatesNumber({hours:280}))
for(const bad of [line+' per week',line+' failed',line+'\n'+line,line.replace('supervised','unsupervised')])assert.ok(!carePlacements(bad).some(v=>v.ok))
assert.equal(run('centre',{path:'list'},[],study+'\nCHC50121').care.inputs.gate_ACECQA_item,nqfSearch('CHC50121')[0].key)
if(process.argv[2])writeFileSync(process.argv[2],csv.map(v=>v.join(',')).join('\n')+'\n')
console.log('ACECQA',ruleVersion,nqf.length,'entries, five roles and full monthly replay passed')
