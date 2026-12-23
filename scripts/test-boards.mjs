import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate,rules,ruleVersion,quantifiedMigration} from '../pr/rules.js'
import {analyse,prepare,initialise,recommendInputs,allResults} from '../pr/assessment-record.js'
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {localDraft} from '../pr/intake-transfer.js'
import {documentBreak} from '../pr/course-ledger.js'
import {mask} from '../pr/mask.js'
import {stabilise} from '../pr/structure.js'
import {boardReport,podDate} from '../pr/board-registration.js'
import {podCourses,boardSources,boardHashes} from '../pr/board-data.js'
import {topicScope,combinations} from '../pr/board-topics.js'
import {practiceAnalysis} from '../pr/practice.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const jobs=all.filter(x=>['PodBA','CMBA'].includes(x.authorities[0]))
assert.equal(jobs.length,3)
const doc=name=>readFileSync(new URL('./demo-board-'+name+'.txt',import.meta.url),'utf8').trim().replaceAll('\r','')
const intakeRows=[['版本','學歷序號','校名','順序','文件','日期','帶入學歷代碼','候選代碼','核對訊息','三次結果']]
const csv=['version,id,country,provider,program,period']
const portfolio={plan:'portfolio',apply:'2026-06-01',award:'2015-03-06',law:'stat',licence:'letter',testProof:'yes',quality:'full',qa0:'yes',qa1:'yes',qa2:'yes',qa3:'yes',qa4:'yes',level:'high',topics:'letter',placement:'yes',academic:'yes',curriculum:'yes',duration:48,clinical:990,streams:'acu+herbal'}
const exam={plan:'exam',apply:'2026-06-01',examArea:'acu+herbal',format:'full',stage:'osce',live:'yes',common:'yes',mcqDate:'2021-05-06',mcqResult:'2021-07-06',book:'2025-11-03',osceDate:'2026-05-05',station1:'yes',stations:3}
for(const d of ['acu','herbal'])for(const st of ['mcq','osce'])Object.assign(exam,{[st+d]:5,[st+d+'Pass']:'yes'})
for(const x of jobs){
 const a=x.authorities[0],pod=a==='PodBA',acu=x.name==='Acupuncturist',k='gate_'+a+'_'
 const division=pod?'general':acu?'acu':'herbal'
 const base={timing:'yes',inviteDate:'2026-01-02',issued:'2025-12-01',expiry:'2026-11-30',window:'yes',from:'2025-12-01',asAt:'2026-03-01',until:'2026-11-30',standing:'yes',division,discipline:'yes',board:'yes',general:'yes'}
 const profile=v=>({authority:a,cmReg:'yes',confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries(v).map(([key,value])=>[k+key,String(value)]))})
 const check=v=>boardReport(x,a,profile(v),prepare('',''))
 const issue=v=>check(v).issues.join(' ')
 const migration=v=>evaluate(x,profile({...base,...v}),evidence)[0].issues.join(' ')
 const group=rules(x,evidence)[0]
 assert(!quantifiedMigration(group))
 assert.equal(new Set(group.fields.map(f=>f.key)).size,group.fields.length)
 assert.equal(migration({}),'')
 assert.match(migration({until:''}),/有效期末日/)
 assert.match(migration({issued:'2025-12-02'}),/日期不同/)
 assert.match(migration({asAt:'2026-12-01'}),/已过期/)
 assert.match(migration({inviteDate:'2025-11-30'}),/尚未生效/)
 assert.match(migration({general:'no',...portfolio}),/一般注册/)
 assert.equal(migration({...portfolio,level:'no'}),'')
 assert.match(check(portfolio).pathway,/路径 1/)
 assert.match(check({...portfolio,level:'low'}).pathway,/路径 2/)
 assert.match(check({...portfolio,law:'practice',membership:'association'}).pathway,/路径 2/)
 assert.match(check({...portfolio,quality:'basic',legalSchool:'yes'}).pathway,/路径 2/)
 for(const key of ['level','quality','law'])assert.match(check({...portfolio,[key]:'no'}).pathway,/低于门槛/)
 for(const key of ['qa0','qa1','qa2','qa3','qa4','academic','placement','testProof','curriculum'])assert.match(check({...portfolio,[key]:'no'}).pathway,/证据不足/)
 for(const streams of pod?['pod']:Object.keys(combinations)){
  const scope=topicScope(pod,streams.split('+')),answers={...portfolio,topics:'rows',streams}
  for(const t of scope)answers['topic_'+t.id]='yes'
  for(const t of scope){
   const missing={...answers,['topic_'+t.id]:'no'}
   assert(issue(missing).includes(t.label))
   assert.equal(issue({...missing,quality:'basic',legalSchool:'yes'}).includes(t.label),t.threshold)
  }
 }
 const review={review:'portfolio',notice:'2024-02-10',request:'2024-03-09',supplement:'yes'}
 assert.deepEqual(check(review).reviewIssues,[])
 assert(check({...review,request:'2024-03-10'}).reviewIssues.length)
 if(pod){
  const listed={plan:'listed',apply:'2026-11-01',exact:'yes',started:'yes',residency:'yes'}
  assert.equal(podCourses.length,41)
  for(const [i,row] of podCourses.entries()){
   const [country,name,title,range]=row,course='p'+i
   const award=['2015-01-01','2019-12-31','2020-01-01','2025-06-01','2004-01-01','2022-12-31','2016-01-01','2017-01-01'][i]||(i<33?'2013-09-01':['1999','2006','2013','2010','2012','2009','1990','2003'][i-33]+'-01-01')
   assert.equal(issue({...listed,course,award}),'',course)
   if(country!=='NZ')assert.match(issue({...listed,course,award:'1989-12-31'}),/表列期间/)
   if(country==='US')assert.match(issue({...listed,course,award,residency:'no'}),/CPME/)
   if(i>=8&&i<33)assert.equal(podDate(row,'2013-08-31'),false)
   csv.push([ruleVersion,course,country,name,title,range].map(v=>'"'+v+'"').join(','))
  }
  assert(!podDate(podCourses[36],'2011-05-23'))
  assert(podDate(podCourses[36],'2012-05-23'))
  assert(!podDate(podCourses[1],'2020-01-01'))
  assert.match(check(portfolio).notes.join(' '),/建议值 10 小时/)
  assert.equal(issue({...portfolio,clinical:999.99}),'')
  assert(!check({...portfolio,clinical:1000}).notes.some(t=>t.includes('建议值')))
  assert.match(issue({plan:'nz',apply:'2026-01-01',nzTo:'2025-12-31'}),/过期/)
 }else{
  assert.match(migration({division:acu?'herbal':'acu'}),/分区与提名/)
  for(const streams of Object.keys(combinations)){
   const limit=streams.includes('+')?48:36
   assert.match(issue({...portfolio,streams,duration:limit-0.01}),/尚差 0.01/)
   assert.doesNotMatch(issue({...portfolio,streams,duration:limit}),/学制低于/)
  }
  assert.equal(issue(exam),'')
  assert.match(issue({...exam,stations:2}),/尚差 1 站/)
  assert.match(issue({...exam,station1:'no'}),/第 1 站/)
  assert.match(issue({...exam,osceDate:'2021-06-01'}),/早于报名/)
  assert.match(issue({...exam,osceDate:'2026-05-06'}),/五年边界/)
  assert.match(issue({...exam,examArea:'dispense'}),/调剂分区无/)
  for(const id of ['mcqacu','mcqherbal','osceacu','osceherbal']){
   assert.match(issue({...exam,[id]:6}),/额外许可/)
   assert.equal(issue({...exam,[id]:6,[id+'Extra']:'yes'}),'')
   assert.match(issue({...exam,[id+'Pass']:'no'}),/已用尽/)
  }
  assert.equal(issue({...exam,examArea:division,format:'add',reduced:'yes',station1:'no',stations:0}),'')
  const entries=['acu','herbal'].map((practiceDiv,i)=>({practiceDiv,practiceProof:'yes',startDay:(2025-i)+'-01-01',endDay:(2025-i)+'-09-20',actualPractice:'150'}))
  const test=()=>practiceAnalysis('CMBA',profile({recency:'hours',division,divisions:'acu+herbal',reference:'2026-01-01'}),entries)
  assert(!test().met)
  entries[1].actualPractice='300'
  assert(test().met)
 }

 if(pod){
  const first='PodBA 已考核臨床實習：2024-01-01 至 2024-03-31 360.25 小時'
  const second='PodBA Assessed clinical placement: 2024-04-01 to 2024-10-01 | 639.75 hrs'
  const total='PodBA Assessed placement hours: 1,000 hours'
  const repeat='PodBA Assessed placement: 2024-01-01 - 2024-03-31 360.25 hours'
  const clinical=(docs,opts={})=>{
   const normal=docs.map(v=>mask(v))
   const fields=localDraft({normal,categories:docs.map(()=>'proof'),local:[]},false).fields
   const p={...profile({...portfolio,award:'2024-12-31',clinical:'',...opts}),...fields}
   const run=()=>analyse(x,p,prepare('',''),{asOf:'2026-11'}).registration
   const r=run()
   assert.deepEqual(run(),r)
   assert.deepEqual(run(),r)
   return r
  }
  for(const list of [[first,second],[second,first],[first,repeat,second,total],[total,second,first,repeat],[first+'\n'+second]]){
   const r=clinical(list)
   assert.equal(r.evidence.inputs[k+'clinical'],'1000',JSON.stringify(r.evidence))
   assert.equal(r.evidence.rows.filter(v=>v.duplicate).length,list.length===4?1:0)
   assert.deepEqual(r.evidence.issues,[])
  }
  assert.equal(clinical([first]).evidence.inputs[k+'clinical'],'360.25')
  assert.equal(clinical([total]).evidence.inputs[k+'clinical'],'1000')
  assert.equal(clinical([first,second],{plan:'listed'}).evidence.inputs[k+'clinical'],undefined)
  for(const row of [second.replace('04-01','03-31'),second.replace('10-01','02-01'),second.replace('04-01','02-30'),second.replace('639.75','-10'),second.replace('639.75','99999'),second.replace('639.75','639.753'),second.replace('10-01','04-02'),repeat.replace('360.25','360'),total.replace('1,000','360'),second.replace('2024-10','2025-10')]){
   const r=clinical([first,row])
   assert(!r.evidence.inputs[k+'clinical'],row)
   assert(r.issues.some(t=>t.includes('足病实习')),row)
   assert.deepEqual(r.evidence.certificateIssues,[])
  }
  assert(clinical([first,second],{clinical:999}).issues.some(t=>t.includes('与摘录不同')))
  assert.deepEqual(clinical([first,second],{clinical:'1000.00'}).issues,[])
  assert(!mask('Phone: 2024-03-31 360.25 hours').includes('2024-03-31'))
  assert(!mask('PodBA Assessed placement: 2024-01-01 to 2024-03-31 0412345678 hours').includes('0412345678'))
 }
 const docs=pod?[doc('study'),doc('pod')]:[doc('cm')]
 const run=()=>{
  const draft=stabilise(docs.join('\n'),docs,[])
  const values=key=>draft.values.filter(e=>e.key===key).map(e=>e.text)
  const p={...profile({window:'yes',stage:'osce',examArea:'acu+herbal',format:'full',plan:pod?'listed':'exam'}),other:values('other').join(' · ')}
  const r=analyse(x,p,prepare(values('study').join('\n'),''),{asOf:'2026-11'})
  return [r.registration,recommendInputs(r,p)]
 }
 const [r,inputs]=run()
 assert.deepEqual(r.evidence.issues,[])
 assert.equal(inputs[k+'from'],'2025-12-01')
 assert.equal(inputs[k+'until'],'2026-11-30')
 if(pod){
  assert.equal(inputs[k+'course'],'p36')
  const masked=prepare(mask(doc('study')),'')
  const hints=award=>boardReport(x,a,{...profile({plan:'listed',award}),other:doc('pod')},masked).evidence
  assert.deepEqual(hints('2012-06-30').candidates.map(c=>c.id),['p36','p37'])
  assert.deepEqual(hints('2011-06-30').candidates,[])
  assert(!hints('2012-06-30').inputs.gate_PodBA_course)
  assert.equal(r.topics.find(t=>t.id==='pharm').lines.length,0)
  assert.deepEqual(r.topics.find(t=>t.id==='mechanics').lines,[5])
 }else assert.equal(inputs[k+'stations'],'3')
 for(let i=0;i<2;i++)assert.deepEqual(run(),[r,inputs])
 const certificate=other=>boardReport(x,a,{...profile({window:'yes'}),other},prepare('','')).evidence
 for(const value of ['2026/11/30','30/11/2026','30 November 2026','30-Nov-2026','November 30, 2026','2026年11月30日']){
  const other=a+' Registration expiry date: '+value
  const draft=stabilise(other,[other],[])
  assert.equal(draft.values.find(e=>e.key==='other').text,other)
  assert.equal(certificate(other).inputs[k+'until'],'2026-11-30',value)
 }
 assert.equal(certificate(a+' 註冊生效日：2024年2月29日').inputs[k+'from'],'2024-02-29')
 for(const value of ['02/03/2026','2026-02-29','31 November 2026','2026-11','2026-11-30 pending','30 Novice 2026']){
  const result=certificate(a+' Registration expiry date: '+value+'\n'+a+' Registration expiry: 2026-11-30')
  assert(!result.inputs[k+'until'],value)
  assert.match(result.certificateIssues.join(' '),/YYYY-MM-DD/)
 }
 if(pod){
  const assess=(study,other=doc('pod'))=>boardReport(x,a,{...profile({plan:'listed'}),other},prepare(study,'')).evidence
  for(const [idx,[,provider,qualification,period]] of podCourses.entries()){
   const year=period.match(/\d{4}/)?.[0]||'2025'
   const certificate='PodBA Award date: 31 December '+year
   for(const masked of [false,true]){
    const school=masked?'[学校]':provider
    for(const reverse of [false,true]){
     const parts=reverse?[qualification,school]:[school,qualification]
     for(const split of [false,true]){
      const study=split?parts:[parts.join('\n')]
      const packet={normal:[...study,certificate],categories:[...study.map(()=>'study'),'other'],local:[]}
      const simulate=()=>{
       const {fields}=localDraft(packet,true)
       const result=assess(fields.study,fields.other)
       return {course:result.inputs[k+'course'],candidates:result.candidates.map(c=>c.id),issues:result.issues,rows:result.rows}
      }
      const result=simulate()
      for(let i=0;i<2;i++)assert.deepEqual(simulate(),result)
      intakeRows.push([ruleVersion,'p'+idx,masked?'遮蔽':'公開樣本',reverse?'先學位':'先校名',split?'分開':'同份',year+'-12-31',result.course||'',result.candidates.join(' / '),result.issues.join(' / '),'逐欄相同'])
      if(split||masked)assert(!result.course,idx+' unexpected match')
      if(split||!masked)assert.deepEqual(result.candidates,[])
      if(!split&&masked)assert(result.candidates.includes('p'+idx),idx+' missing masked candidate')
      if(!split&&!masked)assert(result.course==='p'+idx||result.issues.some(s=>s.includes('无法唯一匹配')),idx+' missing exact match')
     }
    }
   }
  }
  const [school,title]=doc('study').split('\n').slice(1,3)
  for(const lines of [[school,title],[title,school],['[学校]',title],[title,'[学校]']]){
   const result=assess(lines.join('\n'+documentBreak+'\n'))
   assert(!result.inputs[k+'course'])
   assert.deepEqual(result.candidates,[])
  }
  assert.equal(assess([school,documentBreak,school,title].join('\n')).inputs[k+'course'],'p36')
  assert(!assess(doc('study'),doc('pod')+'\nPodBA Award date: 30/02/2012').inputs[k+'course'])
 }
 for(const tag of ['Ahpra General registration as '+(pod?'an acupuncturist':'a podiatrist'),a+' Registration start: 2027-01-01']){
  const result=certificate(tag+'\nAhpra Registration expiry date: 30 November 2026')
  assert(!result.inputs[k+'from']&&!result.inputs[k+'until'])
  assert(result.certificateIssues.length)
 }
 const mixed=boardReport(x,a,{...profile({window:'yes'}),other:docs.at(-1)+'\n'+a+' Registration expiry: 2026-11-29'},prepare('',''))
 assert(!mixed.evidence.inputs[k+'until'])
 assert(mixed.evidence.issues.length)
 assert.match(evaluate(x,profile(base),evidence,{registration:mixed})[0].issues.join(' '),/多个不同值/)
 const academicConflict=boardReport(x,a,{...profile({...base,...portfolio}),other:a+' Award date: 2024-01-01'},prepare('',''))
 assert(academicConflict.evidence.issues.length)
 assert.deepEqual(evaluate(x,profile(base),evidence,{registration:academicConflict})[0].issues,[])
 for(const [phase,days] of [['initial',28],['internal',14],['external',7]])if(!pod){
  const request=n=>check({review:'mcq',phase,notice:'2026-01-01',request:'2026-01-'+String(n+1).padStart(2,'0')})
  assert.deepEqual(request(days).reviewIssues,[])
  assert.match(request(days+1).reviewIssues.join(' '),/超过日历/)
  assert.match(check({review:'osce',phase,notice:'2026-01-01',request:'2026-01-02'}).reviewIssues.join(' '),/节假日/)
 }
}
const result=[...allResults(prepare(doc('study'),''),'2026-11',{other:doc('pod')})]
const get=x=>result.find(([,[[name]]])=>name===x.name)[1][1][0].registration
for(const x of jobs)assert.equal(get(x).evidence.rows.length,x.name==='Podiatrist'?6:0)
assert.equal(boardSources.length,19)
assert.equal(intakeRows.length,329)
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-PodBA-intake.csv','\ufeff'+intakeRows.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
if(process.argv[2]){
 for(const [i,url] of boardSources.entries())assert.equal(createHash('sha256').update(readFileSync(process.argv[2]+'/org/RegBoard-'+i+(url.includes('documents/')?'.pdf':'.html'))).digest('hex'),boardHashes[i],url)
 writeFileSync(process.argv[2]+'/RewardSchool-PodBA.csv','\ufeff'+csv.join('\n')+'\n')
}
console.log('CMBA and PodBA · 3 jobs, 41 qualification rows, 328 intake scenarios x3, 7 division combinations, per-topic and clinical evidence, exams, recency, certificates and three replays passed')
