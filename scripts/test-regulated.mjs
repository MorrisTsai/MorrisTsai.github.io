import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {profiles,relevance} from '../pr/relevance.js'

import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {maskFiles,mask} from '../pr/mask.js'
import {stabilise} from '../pr/structure.js'
import {writeFileSync} from 'node:fs'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)

import {buildFinder,professionalStudies,phrases} from '../pr/search.js'
import {practiceHours,hasPractice,shifted} from '../pr/practice.js'
const search=buildFinder(all,index),pool=profiles(all,index,evidence)
const items=all.filter(x=>x.authorities.some(a=>a!=='MedBA'&&hasPractice(a)||a.startsWith('Legal')))
assert.equal(items.length,8)
const csv=['version,code,title,authority,scenario,verified']
const close='2025-12'
const example='Subject Credits Grade\n'+['Administrative Law','Civil Procedure','Company Law','Contracts','Criminal Law and Procedure','Equity','Legal Ethics','Evidence','Australian Constitutional Law','Real Property','Personal Property','Torts'].map((s,i)=>'LAW'+(101+i)+' '+s+' 6 HD').join('\n')
assert.deepEqual(search('Acupuncturist total practice hours 300',true).map(r=>r.row.name),['Acupuncturist'])
assert.deepEqual(search(example,true).map(r=>r.row.name),['Solicitor','Barrister','Law Clerk'])
assert.equal(shifted('2024-02-29',1),'2025-02-28')
assert.equal(practiceHours('Total practice hours: 1,250.50'),'1250.50')
for(const s of ['20 hours per week','estimated total hours: 200','Total hours: 20 per week','CPD total hours: 24','total hours: 1 total hours: 5'])assert.equal(practiceHours(s),'')
for(const x of items){
 const authority=x.authorities[0],a=authority.split(' ')[0],law=a==='Legal'
 const profile=pool.get(x.name)
 assert.equal(relevance(professionalStudies[profile.code][0],profile,'course').related,'direct')
 assert.equal(relevance(phrases[profile.code][0],profile,'work').related,'direct')
 assert.notEqual(relevance('Never worked as '+x.name,profile,'work').related,'direct')
 const input=obj=>({authority,...Object.fromEntries(Object.entries(obj).map(([k,v])=>['gate_'+a+'_'+k,String(v)]))})
 const issues=o=>evaluate(x,input(o),evidence)[0].issues.join('\n')
 const add=(scenario,n)=>csv.push([ruleVersion,x.codes['2013']||x.codes['2022'],x.name,a,scenario,n].join(','))
 const run=(fields,study,duties,decisions=[])=>{
  const go=()=>analyse(x,input(fields),prepare(study,duties),{asOf:close,decisions})
  const r=go()
  assert.deepEqual(go(),r)
  return r
 }
 if(law){
  const history='2017-01 - 2023-12 '+x.name+' 38 hours per week\n2020-01 - 2021-12 '+x.name+' 19 hours per week'
  const proof={base:38,legalType:'foreign',legalProof:'yes'}
  const law=(fields={},study=example,decisions=[proof,proof])=>run({prep:'foreign',application:'2024-01-01',plt:'foreign',...fields},study,history,decisions).admission
  const span=(start,end,hours=38)=>start+' - '+end+' '+x.name+' '+hours+' hours per week'
  const exact=(work,decisions=[proof],extra={})=>run({prep:'foreign',application:'2024-03-15',plt:'foreign',...extra},example,work,decisions).admission
  const full=span('2017-03-15','2024-03-30')
  const seven=exact(full)
  assert.equal(seven.count,84,JSON.stringify(seven.history))
  assert.equal(seven.cut,'2024-03-14')
  assert.equal(seven.reached,seven.cut)
  assert.equal(seven.days,2557)
  assert.equal(exact(full,[proof],{application:'2024-03-14'}).count,83)
  assert.equal(exact(span('2017-03-15','2024-03-13')).count,83)
  assert.equal(exact(span('2017-03-15','2024-03-14',19)).count,42)
  const split=exact([span('2017-03-15','2020-02-28'),span('2020-02-29','2024-03-14')].join('\n'),[proof,proof])
  assert.equal(split.count,84)
  assert(!split.months.some(m=>m.overlap))
  const dup=exact([full,span('2020-02-29','2020-03-01',19)].join('\n'),[proof,proof])
  assert.equal(dup.months.reduce((n,m)=>n+m.overlap,0),2)
  assert.equal(dup.estimate,84)
  const supervised={...proof,legalType:'supervised',legalTraining:'yes',legalSystem:'yes'}
  assert.equal(exact(full,[supervised]).count,84)
  for(const key of ['legalTraining','legalSystem','legalProof'])assert.equal(exact(full,[{...supervised,[key]:''}]).count,0)
  for(const [type,start,need] of [['court','2009-03-15',180],['legal','2017-03-15',84]]){
   const fields={prep:'public',age:30,type}
   const job=[{...proof,legalType:type}]
   assert.equal(exact(span(start,'2024-03-14'),job,fields).count,need)
   assert.equal(exact(span(start,'2024-03-13'),job,fields).count,need-1)
   assert.equal(exact(full,[supervised],fields).count,0)
  }
  assert.equal(exact(full,[{...proof,endDay:''}]).count,0)
  assert.equal(exact(span('2020-02-29','2021-02-27')).count,12)
  assert.equal(exact(span('2024-01-31','2024-02-28')).count,1)
  add('NSW exact dates and supervised service',seven.days)
  const res=law()
  assert.equal(res.count,84)
  assert.equal(res.topics.length,11)
  for(const t of res.topics)assert(t.candidate,JSON.stringify(t))
  for(const [i,m] of res.months.entries()){
   assert.equal(m.month,(2017+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'))
   assert.deepEqual(m.sources,i>=36&&i<60?[1,2]:[1])
   assert.equal(m.ratio,1)
  }
  assert.equal(law({application:'2023-12-31'}).count,83)
  assert.equal(law({},example,[{...proof,hours:'19'}]).count,42)
  assert.equal(law({},example,[]).count,0)
  const publicLaw=law({prep:'public',type:'court',age:29},example,[{...proof,legalType:'court'}])
  assert.equal(publicLaw.need,180)
  assert.match(publicLaw.issues.join(' '),/30 岁/)
  assert.match(law({plt:'foreign'}).issues.join(' '),/Form P1/)
  assert.match(publicLaw.issues.join(' '),/Form P2/)
  assert.match(law({plt:'au',pltDate:'2017-01-01'}).issues.join(' '),/Form P3/)
  const local=law({prep:'au',academic:'2018-12-31',years:2.99,plt:'au',pltDate:'2019-01-01'})
  assert.match(local.issues.join(' '),/超过五年.*三年.*周年边界/)
  const bad=law({},example.replace('Personal Property','Other').replace('Evidence 6 HD','Evidence 6 F').replace('Australian Constitutional','Comparative Constitutional').replace('Contracts','Other')+'\nLAW112 Torts 6 D')
  assert.deepEqual(bad.topics.filter(t=>!t.candidate).map(t=>t.name),['合同法','证据法','联邦与州宪法','财产法','侵权法'])
  add('Priestley 11',11);add('NSW foreign practice FTE',res.count)
  continue
 }
 const d=x.name==='Acupuncturist'?'acu':'herbal'
 const proof={practiceProof:'yes',domain:'clinical',practiceDiv:d}
 const base={recency:'hours',reference:'2026-01-01',scope:'clinical',division:d,divisions:d,absence:'no'}
 const work=(dates,h)=>dates+' '+x.name+' total practice hours: '+h
 const annual=work('2025-03-01 - 2025-05-31',150),old=work('2023-01-01 - 2023-08-31',300)
 assert.equal(stabilise(annual,[annual],[]).values[0].key,'duties')
 const check=(s,f={},decisions=[proof,proof])=>run({...base,...f},'',s,decisions).practice
 const span='2022-01-01 - 2025-12-31 '+x.name
 const logs='2022-12 100h\n2023-01-01 to 2023-01-31 120h\n2024-02-29 8.25\n2024-12 171.75\n2025-01 150h'
 const source=span+' total practice hours 550\nPractice log:\n'+logs
 const block=check(source)
 assert.equal(block.met,true,x.name)
 assert.equal(block.rows.length,5)
 assert.equal(block.checks.at(-1).count,450)
 assert.match(block.rows[0].why.join(),/三年范围/)
 if(block.checks.length===2)assert.equal(block.checks[0].count,150)
 assert.deepEqual(block,check(source))
 const masked=mask(source)
 assert.equal(mask(masked),masked)
 assert.deepEqual(block,check(masked))
 assert.deepEqual(block,check(maskFiles([source])[0]))
 assert(!check(mask(source+'\n2025-09-31 5')).met)
 assert(!check(mask(source+'\n2025-09-01 35')).met)
 assert(!check(mask(source+'\n2025-09-01 5 hours per week')).met)
 assert(!mask(source+'\nPhone: 0412345678\nStudent ID: 123456789').match(/0412345678|123456789/))
 assert(!mask(source,'2024-02-29').includes('2024-02-29'))
 assert(!mask('2025-01 150').includes('2025-01 150'))
 assert.deepEqual(block,check(source.replace('Practice log:','執業明細：')))
 assert.deepEqual(block,check(source.replaceAll('\n','; ').replace('; Practice log:; ',' Practice log: ')))
 const manual=(practiceLog,job=span,attest={})=>check(job,{},[{...proof,practiceLog,...attest}])
 assert.deepEqual(block,manual(logs))
 assert.equal(manual(logs.split('\n').reverse().join('\n')).checks.at(-1).count,450)
 for(const bad of [logs+'\n2025-01 1',logs+'\n2022-02-29 5',logs+'\n2025-01-13 25',logs+'\n2020-01 10',logs+'\n2025-09 xx',logs+'\n2025-02-03 to 2025-01-01 2',logs+'\n2025-01 12 hours per week']){
  assert.equal(manual(bad).checks.at(-1).count,0,bad)
 }
 assert.equal(manual(logs,span,{practiceProof:'no'}).met,false)
 assert.equal(check(source.replace('550','549.99')).met,false)
 assert.equal(check(source.replace('150h','149.99h').replace('550','549.99')).checks.at(-1).gap,0.01)
 const concurrent=check(source+'\n'+work('2025-01-01 - 2025-01-15',100))
 assert.equal(concurrent.checks.at(-1).count,300)
 assert.deepEqual(concurrent.rows[4].overlap,[2])
 assert.deepEqual(concurrent.rows[5].overlap,[1])
 const separate=check(span+'\n=== 文件分隔 ===\nPractice log:\n2025-01 450h')
 assert(!separate.met)
 const current=span.replace('2025-12-31','Present')
 assert(!manual(logs,current).met)
 assert(manual(logs,current,{current:true}).met)
 assert(!manual(logs+'\n2026-01-01 1',current,{current:true}).met)
 add('dated practice ledger 3 years',block.checks.at(-1).count)
 add('overlap isolated',concurrent.checks.at(-1).count)
 const valid=check(old+'\n'+annual)
 assert(valid.met,x.name)
 assert.equal(valid.checks.at(-1).count,450)
 assert.equal(check(annual).met,!['AOAC','OCANZ'].includes(a))
 assert(!check(annual.replace('150','149.99')).met)
 assert(!check(annual,{},[]).met)
 assert(!check(annual.replace(x.name,'Never worked as '+x.name).replace('150','450')).met)
 assert(!check(annual.replace('150','450'),{},[{...proof,relevant:'no'}]).met)
 assert(!check(annual+'\n'+annual.replace('150','400')).met)
 assert(!check(old.replace('2023-01','2022-12').replace('300','500')).met)
 assert(!check(work('2025-12-31 - 2026-01-01',400)).met)
 assert(!check(work('2025-12-01 - 2025-12-01',150)).met)
 assert.equal(check(work('2024-12-01 - 2025-01-31',200)).checks.at(-1).count,200)
 const graduate={recency:'graduate',graduation:['CMBA','OCANZ'].includes(a)?'2024-01-02':'2025-01-02',approved:'yes'}
 assert(check('',graduate).met)
 assert(!check('',{...graduate,graduation:'2023-12-31'}).met)
 assert(!check('',{...graduate,approved:'no'}).met)
 assert.deepEqual(issues({division:d}),issues(base))
 add('36 month actual hours',valid.checks.at(-1).count)
 add('12 month alone',check(annual).met)
 if(a==='CMBA'){
  assert(!check(annual,{divisions:'acu+herbal'}).met)
  assert(check(annual,{divisions:'acu+herbal'},[{...proof,practiceDiv:'acu+herbal'}]).met)
 }
 if(a==='AOAC'||a==='CCEA')assert(!check(old+'\n'+annual,{},[{...proof,domain:'other'},{...proof,domain:'other'}]).met)
 if(a==='CCEA'){
  assert(!check(old.replace('300','450'),{absence:'yes'}).met)
  assert(check(annual,{absence:'yes'}).met)
  assert(!check(annual.replace('150','75')+'\n'+work('2025-06-01 - 2025-07-31',75),{scope:'other'},[proof,{...proof,domain:'other'}]).met)
  assert.match(issues({route:'foreign',stageDate:'2026-06-01'}),/奥克兰场/)
  assert.doesNotMatch(issues({route:'foreign',stageDate:'2026-05-31'}),/奥克兰场/)
 }
 if(a==='OCANZ'){
  assert(check('',{recency:'exam',examDate:'2025-12-31',examApproved:'yes'}).met)
  const coe={route:'other',checkCoe:'steps',papers:'repeat',firstPass:'2019-03-01',writtenPass:'2022-03-02',trained:'2022-03-20',skillDate:'2023-01-04',clinicalDate:'2025-03-03',culture:79.99,stations:11,patients:2,limit:'normal'}
  const bad=issues(coe)
  for(const msg of ['单卷补考超出','临床考试超出','技能站通过项目 尚差','患者检查中通过次数 尚差','最低通过分数 尚差'])assert(bad.includes(msg),bad)
  assert.match(issues({...coe,limit:'limited',session:7}),/超出输入范围/)
  assert.doesNotMatch(issues({...coe,limit:'limited',session:6}),/临床考试超出/)
  assert.match(issues({...coe,skillDate:'2021-11-09'}),/日期顺序冲突/)
  assert.doesNotMatch(issues({...coe,route:'au'}),/COE|补考|患者检查/)
 }
}
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+csv.join('\n'))
console.log('8 regulated occupations · 11 law subjects, 84 monthly allocations, 6 registration scopes, practice hours, COE and CCEA boundaries passed')

import {appendix,optometryReport} from '../pr/optometry.js'
assert.equal(appendix.length,69)
assert.equal(new Set(appendix.map(v=>v.id)).size,69)
assert.equal(appendix.flatMap(s=>s.programs).length,101)
const coe=fields=>optometryReport(Object.fromEntries(Object.entries({route:'other',plan:'yes',years:4,origin:'none',acoe:'yes',uk:'yes',...fields}).map(([k,v])=>['gate_OCANZ_'+k,String(v)])))
const qualifications=['version,region,institution,qualification,awardFrom,awardUntil,case']
for(const s of appendix)for(const course of s.programs){
 assert(course.award)
 const check=gradYear=>coe({school:s.id,awardName:course.key,gradYear})
 const repeated=s.programs.filter(v=>v.key===course.key).length>1
 const conflict=s.region==='South Africa'&&course.from<1980
 const expected=!!course.from&&!repeated&&!conflict
 const result=check(course.from||2020)
 assert.equal(result.listed,expected,s.id)
 assert.deepEqual(check(course.from||2020),result)
 if(expected){
  assert(!check(course.from-1).listed)
  assert.equal(result.issues.length,0)
  if(course.until){
   assert(check(course.until).listed)
   assert(!check(course.until+1).listed)
  }
 }
 assert(!coe({school:s.id,gradYear:2020,awardName:'other'}).listed)
 qualifications.push([ruleVersion,s.region,s.name,course.award,course.from,course.until,expected?'matched at start':'refer at start'].join(','))
}
assert.equal(coe({school:'Canada · Waterloo',awardName:'d',gradYear:1966,acoe:'no'}).issues.length,1)
assert.equal(coe({school:'UK · Anglia Ruskin',awardName:'b',gradYear:2000,uk:'no'}).issues.length,1)
assert(!coe({school:'South Africa · Rand Afrikaans',awardName:'b',gradYear:1979}).listed)
assert(coe({school:'South Africa · Rand Afrikaans',awardName:'b',gradYear:1980}).listed)
const form3={gradYear:2019,school:'other',years:3,supervised:12,formal:2000,clinicalStudy:1,quality:'yes',patientsStudy:'yes',local:'yes'}
assert(!coe(form3).listed)
assert.equal(coe(form3).issues.length,0)
for(const [k,v] of Object.entries({supervised:11,years:2.99,formal:1999.99,clinicalStudy:0.99,origin:'no',quality:'no',patientsStudy:'no',local:'no'}))assert(coe({...form3,[k]:v}).issues.length,k)
assert.equal(coe({...form3,route:'au'}),null)
if(process.argv[3])writeFileSync(process.argv[3],'\ufeff'+qualifications.join('\n'))
console.log('OCANZ · 69 institutions, 101 qualification and year entries checked including inconsistent years, Form 3 and regional conditions')

