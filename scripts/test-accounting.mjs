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

import {accountants,accountingHints} from '../pr/accounting.js'
const study="Completion date: 2022-12-31\nSubject Credits Grade\nACC101 Accounting Information Systems 6 HD\nACC102 Basic Accounting 6 P\nACC103 Cost and Management Accounting 6 HD\nACC104 Financial Accounting and Reporting 6 HD\nFIN101 Finance and Financial Management 6 HD\nECO101 Microeconomics 6 HD\nLAW101 Business Law 6 HD\nLAW102 Corporate Law 6 HD\nSTA101 Business Statistics 6 HD\nTAX101 Australian Taxation Law 6 HD\nAUD101 Auditing and Assurance 6 HD",job="2023-01 - 2023-12 Taxation Accountant paid 20 hours per week in Australia"
assert.equal(stabilise(job,[job],[]).values[0].key,'duties')
assert.equal(stabilise('2023-01 - 2023-12',[ '2023-01 - 2023-12'],[]).local,0)
const pool=profiles(all,index,evidence)
const csv=['version,code,agency,competencies,months,relatedSubjects,relatedCredits,comparison,exactDays,anniversary,overlapDays,uniqueDays']
const proof={originalDuties:'yes',accountSigner:'yes',accountRef:'employer',accountType:'employee',slips:3,relevant:'yes',proof:'yes',accountDocs:'yes',market:'yes',placement:'no',continuous:'yes'}
for(const x of all)for(const authority of x.authorities.filter(a=>accountants.includes(a))){
 const code=x.codes['2022']||x.codes['2013'],prefix='gate_'+authority+'_'
 const p={authority,[prefix+'submission']:'2025-01-01',[prefix+'scope']:'work',[prefix+'award']:'yes'}
 const run=(courses=study,jobs=job,changes={},opts={},form=p)=>analyse(x,form,prepare(courses,jobs.replaceAll('Taxation Accountant',x.name)),{qualification:'2022-12',asOf:'2025-12',decisions:[{...proof,...changes},proof],...opts})
 assert.equal(run(study,job,{originalDuties:'no'}).accounting.total,0)
 if(authority!=='IPA'){
  const alt={accountRef:'declaration',accountReason:'yes',accountAccepted:'yes',thirdParty:'yes'}
  assert.equal(run(study,job,alt).accounting.total,12)
  for(const k of ['accountReason','accountAccepted',...(authority==='CAANZ'?['thirdParty']:[])])assert.equal(run(study,job,{...alt,[k]:'no'}).accounting.total,0)
  assert.equal(run(study,job,{accountRef:'cv'}).accounting.total,0)
  if(authority==='CPAA')assert.equal(run(study,job,{accountSigner:'no'}).accounting.total,0)
 }
 const span=(from,to,h=20)=>from+' - '+to+' Taxation Accountant paid '+h+' hours per week in Australia'
 const full=span('2023-03-15','2024-03-14')
 const exact=run(study,full)
 for(let n=0;n<2;n++)assert.deepEqual(run(study,full),exact)
 const ac=exact.accounting
 assert.equal(ac.months.length,13)
 assert.equal(ac.months.reduce((n,r)=>n+r.days,0),366)
 assert.equal(ac.months.at(-1).days,14)
 assert.equal(exact.periods.currency,12)
 assert.equal(exact.periods.recent,12)
 assert.equal(exact.warnings.some(w=>w.includes('前最后一个完整月')),false)
 assert.equal(ac.days,366,JSON.stringify(exact.entries))
 assert.equal(ac.total,12)
 assert.equal(ac.reached,'2024-03-14')
 assert.equal(recommendInputs(exact,p)[prefix+'months'],12)
 assert.equal(run(study,span('2023-03-15','2024-03-13')).accounting.total,11)
 assert.equal(run(study,full,{endDay:''}).accounting.total,0)
 const edge=(date,changes={})=>run(study,full,changes,{},{...p,[prefix+'submission']:date}).accounting
 assert.equal(edge('2024-03-15').total,12)
 assert.equal(edge('2024-03-15').cutoff,'2024-03-14')
 assert.equal(edge('2026-03-15').currency,12)
 assert.equal(edge('2026-03-16').currency,11)
 assert.equal(edge('2028-03-15').recent,12)
 assert.equal(edge('2028-03-16').recent,11)
 assert.equal(edge('2024-03-14').total,11)
 assert.equal(edge('2033-03-15').total,12)
 assert.equal(edge('2033-03-16').total,11)
 assert.equal(run(study,full,{},{completed:'2023-03-15'}).accounting.total,authority==='CAANZ'?12:11)
 assert.equal(run(study,span('2023-03-15','2023-06-13')).accounting.total,authority==='CAANZ'?2:0)
 assert.equal(run(study,span('2023-03-15','2023-06-14')).accounting.total,3)
 const parallel=run(study,full+'\n'+span('2023-12-01','2024-06-30')).accounting
 assert.equal(parallel.overlap,105)
 assert.equal(parallel.intervals[1].added,108)
 assert.equal(parallel.days,474)
 assert.equal(run(study,[10,15].map(h=>span('2023-03-15','2024-03-14',h)).join('\n')).accounting.days,0)
 assert.equal(run(study,full,{continuous:'no'}).accounting.days,0)
 assert.equal(run(study,full,{},{asOf:'2024-02'}).accounting.days,352)
 assert.match(evaluate(x,{...p,[prefix+'months']:'13'},evidence,exact)[0].issues.join(),/申报工作月数/)
 if(authority==='CAANZ'){
  const self={accountType:'self',clients:2,registration:'yes',selfDeclaration:'yes',returns:'yes'}
  assert.equal(run(study,full,self).accounting.total,12)
  for(const k of Object.keys(self))assert.equal(run(study,full,{...self,[k]:k==='clients'?1:''}).accounting.total,0)
 }
 const result=run(),{topics,months}=result.accounting
 assert.deepEqual(run(),result)
 for(const y of pool.values())if(accountingHints[y.code])assert.equal(relevance(x.name,y).related==='direct',y.code===code)
 assert.deepEqual(months.map(({month,job})=>({month,job})),Array.from({length:12},(_,i)=>({month:2023*12+i,job:1})))
 if(authority==='CPAA'){
  const self={accountType:'self',clients:2,registration:'yes',selfDeclaration:'yes',returns:'yes',external:'yes'}
  assert.equal(run(study,job,self).accounting.total,12)
  for(const k of Object.keys(self))assert.equal(run(study,job,{...self,[k]:k==='clients'?1:''}).accounting.total,0)
  assert.equal(run(study,job+'\n'+job.replace('01 -','04 -'),{slips:2}).accounting.total,9)
 }
 assert.equal(topics.length,['221113','221213'].includes(code)?8:7)
 for(const t of topics)assert(t.complete,authority+' '+t.label+JSON.stringify(t.matches))
 assert.equal(months.length,12,JSON.stringify(result.entries))
 assert.equal(result.periods.checked,12)
 assert.deepEqual(recommendInputs(result,p),{[prefix+'months']:12})
 const allBranches=run(study,job,{},{},{}).education.byAuthority
 const branch=allBranches.find(v=>v.name===authority)
 assert.deepEqual(branch.summaries,result.education.summaries)
 assert.deepEqual(branch.rows,result.education.rows.map(({related,hits})=>({related,hits})))
 const again=run()
 assert.deepEqual(result,again)
 const matched=[...new Set(topics.flatMap(t=>t.matches.filter(m=>m.valid).map(m=>m.code)))].sort()
 const direct=result.education.rows.filter(r=>r.related==='direct').map(r=>r.code).sort()
 assert.deepEqual(direct,matched)
 assert.equal(result.education.summaries[0].relevant,6*direct.length)
 const econ=topics.find(t=>t.label==='经济学')
 const annotated=(content,confirm={})=>analyse(x,p,prepare(study,'','Unit code: ECO101\nLearning outcomes: '+content),{asOf:'2025-12',confirmedTopics:confirm})
 const old=annotated('Microeconomics and demand').accounting.topics.find(t=>t.key===econ.key)
 const saved={[old.key]:old.signature}
 assert.equal(recommendInputs(annotated('Microeconomics and demand',saved),p)[old.key],'yes')
 assert(!recommendInputs(annotated('Microeconomics and supply',saved),p)[old.key])
 assert(!annotated('Economics not taught').accounting.topics.find(t=>t.key===econ.key).complete)
 const group=authority==='IPA'?['Business Law','Corporate Law','商法及公司法']:authority==='CPAA'?['Finance','Financial Management','金融及财务管理']:code==='221213'?['Audit','Assurance','审计与鉴证']:null
 if(group){
  for(const split of [false,true]){
   const text=['ACC111 '+group[0]+' 6 credits HD',split?'=== 文件分隔 ===':'','ACC112 '+group[1]+' 6 credits HD'].join('\n')
   const topic=run(text).accounting.topics.find(t=>t.label===group[2])
   assert.equal(topic.combinedOnly,split)
   assert.equal(topic.complete,!split)
  }
 }
 if(code==='221213')assert(!run('ACC111 Quality Assurance 6 credits HD\nACC112 Energy Auditing 6 credits P').accounting.topics.at(-1).complete)
 if(code==='221113')assert.equal(run('ACC111 Canadian Tax Law 6 credits HD').education.summaries[0].relevant,0)
 const confirmedTopics=Object.fromEntries(topics.map(t=>[t.key,t.signature]))
 assert.equal(Object.keys(recommendInputs(run(study,job,{},{confirmedTopics}),p)).length,topics.length+1)
 const missing=s=>run(s).accounting.topics.filter(t=>!t.complete).map(t=>t.label)
 assert.deepEqual(missing(study.replace('Australian ','')),code==='221113'?['澳洲税法']:[])
 assert.deepEqual(missing(study.replace('Auditing and Assurance','Internal Audit')),code==='221213'?['审计与鉴证']:[])
 assert.deepEqual(missing(study.replace('Corporate Law','Legal History')),authority==='IPA'?['商法及公司法']:[])
 assert.deepEqual(missing(study.replace('Microeconomics 6 HD','Microeconomics 6 F')),['经济学'])
 assert.deepEqual(missing(study+'\nECO101 Microeconomics 6 D'),['经济学'])
 assert.equal(run(study,job+'\n'+job.replace('01 -','04 -')).accounting.total,12)
 assert.equal(run(study,job.replace('20 hours','19 hours')).accounting.total,0)
 assert.equal(run(study,job.replace('2023-12','2023-02')).accounting.total,authority==='CAANZ'?2:0)
 for(const key of ['relevant','proof','continuous','accountDocs',...(authority==='IPA'?['market']:[])])assert.equal(run(study,job,{[key]:'no'}).accounting.total,0)
 if(authority==='CPAA')assert.equal(run(study,job,{placement:'yes'}).accounting.total,0)
 assert.equal(run(study,job,{},{qualification:'2023-03'}).accounting.total,9)
 assert.equal(run(study,job,{},{qualification:''}).accounting.total,0)
 for(const [date,n] of [['',0],['2023-09-07',8],['2033-06-01',7],['2033-06-02',6]])assert.equal(run(study,job,{},{},{...p,[prefix+'submission']:date}).accounting.total,n)
 const issues=fields=>evaluate(x,{...p,...fields},evidence)[0].issues.join(' ')
 assert.match(issues({[prefix+'months']:'11'}),/近十年资格后/)
 assert.doesNotMatch(issues({[prefix+'scope']:'qualification'}),/近十年资格后/)
 if(authority==='IPA')assert.match(issues({[prefix+'basis']:'mpa',[prefix+'units']:'17'}),/完整 MPA 科目数/)
 assert.equal(relevance(accountingHints[code][0],pool.get(x.name)).related,'direct')
 csv.push([ruleVersion,code,authority,topics.map(t=>t.label).join('|'),months.length,direct.join('|'),result.education.summaries[0].relevant,'3 runs equal',ac.days,ac.reached,parallel.overlap,parallel.days].join(','))
}
assert.equal(csv.length,19)
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+csv.join('\n'))
console.log('18 accounting combinations passed')

