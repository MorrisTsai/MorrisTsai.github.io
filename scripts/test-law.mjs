import {stabilise} from '../pr/structure.js'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {competencies} from '../pr/law-plt.js'
import {sources} from '../pr/law-states.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {enrich} from '../pr/discover.js'
import {initialise,analyse,prepare} from '../pr/assessment-record.js'
import labels from '../pr/labels.json' with {type:'json'}
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const demo=readFileSync(new URL('demo-law-a.txt',import.meta.url),'utf8').trim().split(/\r?\n/)
const parts=prepare(demo.slice(0,-2).join('\n'),'')
const raw=demo.join('\n')
const extracted=stabilise(raw,[raw],[]).values
assert.deepEqual(extracted.filter(v=>v.key==='english').map(v=>v.text),demo.slice(-2))
assert.equal(extracted.filter(v=>v.key==='study').length,demo.length-2)
const [first,second]=demo.slice(-2),both=first+' · '+second
const jobs=all.filter(x=>x.authorities.some(a=>a.startsWith('Legal')))
assert.equal(jobs.length,2)
const matrix=['版本,職業,條款,項目,類型,課程來源,勾選,清除,比對']
const teachingRows=['版本,職業,領域,課號,樣本時數,辨識時數,三次比對']
const rows=['version,occupation,state,sha256']
const sha=v=>createHash('sha256').update(v).digest('hex')
for(const x of jobs){
 const authority=x.authorities[0]
 const prefix='gate_Legal_'
 const input=v=>({authority,...Object.fromEntries(Object.entries(v).map(([k,t])=>[prefix+k,t]))})
 const sample=(study,outlines='')=>{
  const go=()=>analyse(x,input({prep:'foreign'}),prepare(study,'',outlines),{asOf:'2026-06'}).admission.topics
  const topics=go()
  for(let i=0;i<2;i++)assert.deepEqual(go(),topics)
  return topics
 }
 const titles=['Administrative Law','Civil Dispute Resolution','Company Law','Contracts','Criminal Law and Procedure','Equity and Trusts','Legal Ethics','Law of Evidence','Australian Constitutional Law','Real Property and Personal Property','Torts']
 const transcript=titles.map((name,i)=>'LAW'+(101+i)+' '+name+' 6 credits HD').join('\n')
 for(const hours of [35.5,36,37]){
  const outlines=titles.map((name,i)=>'Unit code: LAW'+(101+i)+'\n'+(i%2?'教學時數':'Teaching hours')+': '+hours+'\nLearning outcomes: '+name).join('\n')
  const topics=sample(transcript+'\n'+transcript,outlines)
  for(const t of topics){
   assert(t.candidate,t.name)
   assert.equal(t.programs.length,1)
   assert.equal(t.programs[0].hours,hours,t.name)
   assert.equal(t.hits.length,1)
   teachingRows.push([ruleVersion,x.name,t.name,t.hits[0].code,hours,t.programs[0].hours,'逐欄相同'].join(','))
  }
 }
 const summary=(body,edits={})=>analyse(x,input({prep:'foreign'}),prepare(body,''),{asOf:'2026-06',courses:edits}).education.summaries[0]
 assert.equal(summary(transcript).relevant,66)
 assert.equal(summary(transcript,{0:{related:'conflict'}}).relevant,60)
 assert.equal(summary('LAW111 Smart Contracts 6 credits HD').relevant,0)
 const c1='LAW201 Criminal Law 6 credits HD',c2='LAW202 Criminal Procedure 6 credits HD'
 const outlines='Unit code: LAW201\nTeaching hours: 20\nUnit code: LAW202\nTeaching hours: 16'
 for(const sep of ['','Juris Doctor','=== 文件分隔 ===']){
  const t=sample([c1,sep,c2].join('\n'),outlines)[4]
  assert.equal(t.candidate,!sep)
  assert.equal(t.combinedOnly,!!sep)
  assert.deepEqual(t.programs.map(p=>p.hours),sep?[20,16]:[36])
 }
 for(const line of ['Teaching hours: 36 per week','Teaching hours: 30\nTeaching hours: 36','Estimated teaching hours: 36','Total study hours: 36','Teaching hours: 30-36','Teaching hours: 0']){
  assert.equal(sample(c1,'Unit code: LAW201\n'+line)[4].hits[0].hours,null)
 }
 for(const t of sample('LAW201 Contracts and Torts 6 credits HD',outlines).filter(t=>t.candidate)){
  assert.equal(t.programs[0].hours,null)
  assert(t.hits[0].shared)
 }
 assert.equal(sample(c1+'\n'+c2.replace('HD','FAIL'),outlines)[4].candidate,false)
 assert.equal(sample(c1,'Unit code: LAW201\nCriminal Procedure not taught\nTeaching hours: 36')[4].candidate,false)
 const pltRows=Array.from({length:15},(_,i)=>'PLT workplace 2025-03-'+String(i+1).padStart(2,'0')+': 7h')
 const subjects=competencies.map(c=>'PLT'+(100+c.id)+' '+c.en+' 6 credits HD').join('\n')
 const scenario=(options={},form={},duties=pltRows,study=subjects,other='')=>{
  const profile={...input({prep:'foreign',plt:'foreign',application:'2026-06-01',...form}),other}
  const go=()=>analyse(x,profile,prepare(study,duties.join('\n')),{asOf:'2026-05',plt:options}).admission.plt
  const r=go()
  for(let n=0;n<2;n++)assert.deepEqual(go(),r)
  return r
 }
 const core=[13,14,18,20,22,23,24,26]
 const optional=[11,12,15,16,17,19,21,25]
 const present=ids=>Object.fromEntries(ids.map(n=>['c'+n,'yes']))
 const verified={...present([...core,11,12]),independent:'yes',route:'course',proof:'yes',supervision:'yes',level:'yes',training:450,total:900}
 const reference=scenario(verified)
 assert.equal(reference.ready,true)
 assert.deepEqual(reference.checks.map(c=>c.actual),[900,450,105])
 assert.deepEqual(reference.counts.map(c=>c.count),[4,3,2,1])
 assert.equal(reference.rows.length,16)
 for(const item of reference.rows){
  assert.equal(item.sources.length,1,item.en)
  const selected=core.includes(item.id)?[...core,11,12]:[...core,item.id,item.id===11?12:11]
  const cfg={...verified,c11:'',c12:'',...present(selected)}
  assert(scenario(cfg).ready)
  for(const v of ['', 'no'])assert(!scenario({...cfg,['c'+item.id]:v}).ready)
  matrix.push([ruleVersion,x.name,item.id,item.en,item.group,item.sources[0],'本人核实','取消或缺件不计','三次一致'].join(','))
 }
 for(const [i,id] of optional.entries())for(const other of optional.slice(i+1)){
  const cfg={...verified,c11:'',c12:'',...present([id,other])}
  assert(scenario(cfg).ready)
 }
 for(const k of ['proof','level','supervision','independent'])assert(!scenario({...verified,[k]:'no'}).ready)
 for(const [k,v] of [['training',449.99],['total',899.99]]){
  const r=scenario({...verified,[k]:v})
  assert(!r.ready)
  assert.equal(r.checks.find(c=>c.k===k).gap,0.01)
 }
 assert(!scenario({...verified,training:800}).ready)
 const gd={...verified,route:'gd',total:0,training:0}
 assert(scenario(gd).ready)
 assert.equal(scenario(gd,{},pltRows.slice(1)).checks[0].gap,7)
 for(const line of [pltRows[0],'PLT workplace 2025-02-29: 7h','PLT workplace 2025-03-16: 25h','PLT workplace 2026-06-01: 5h','PLT workplace hours: 104','PLT workplace hours: 105 per week']){
  const r=scenario(gd,{},[...pltRows,line])
  assert(!r.ready,line)
  assert(r.evidence.blocked.includes('work'))
 }
 const slt={...verified,route:'slt',months:12,training:90,total:0}
 assert(scenario(slt).ready)
 for(const cfg of [{months:11.99},{training:89.99},{training:-1},{months:'12 months'}])assert(!scenario({...slt,...cfg}).ready)
 const partial={route:'partial',direction:'standard',days:15,order:'yes',proof:'yes'}
 assert.equal(scenario(partial).checks[0].gap,0)
 assert(!scenario(partial).ready)
 assert.equal(scenario({...partial,days:14}).checks[0].gap,1)
 assert.equal(scenario({...partial,direction:'required'}).checks[0].need,105)
 assert.equal(scenario({...partial,direction:'exempt'}).checks.length,0)
 const au={prep:'au',plt:'au'}
 const early={...gd,structure:'separate',start:'2025-01-01',completed:'2025-02-01',permission:'2024-12-31',remaining:2,noncore:'yes',enrolled:'yes'}
 assert(scenario(early,au).ready)
 for(const cfg of [{permission:early.start},{remaining:3},{remaining:0},{enrolled:'no'},{noncore:''},{completed:early.start}])assert(!scenario({...early,...cfg},au).ready)
 assert(scenario({...early,structure:'integrated',integrated:'yes'},au).ready)
 assert(!scenario({...slt,start:early.start,completed:early.completed},au).ready)
 assert(scenario({...slt,start:early.completed,completed:early.start},au).ready)
 assert(!scenario(partial,au).route)
 for(const form of [{prep:'WA'},{prep:'public'},{plt:'nz'},{plt:'exempt'}])assert.equal(scenario(verified,form),undefined)
 assert.deepEqual(scenario({}, {}, [],subjects.replaceAll('HD','FAIL')).evidence.hits,{})
 assert.deepEqual(scenario({}, {}, [],'PLT: Not covered Civil Litigation Practice').evidence.hits,{})
 const supplied=scenario({...verified,training:undefined,total:undefined},{},pltRows,'','PLT total hours: 900 · PLT programmed training hours: 450')
 assert(supplied.ready)
 assert(!scenario({...verified,training:undefined},{},pltRows,'','PLT programmed training hours: 450 · PLT programmed training hours: 460').ready)
 const fields=rules(x,evidence)[0].fields
 const run=(prep,values={},english=both)=>{
  const p={...input({prep,application:'2026-06-01',filed:'2026-06-01',test:'exam',...values}),english}
  const go=()=>analyse(x,p,parts,{asOf:'2026-06'}).admission
  const r=go()
  assert.deepEqual(r,go())
  assert.deepEqual(r,go())
  assert.deepEqual(evaluate(x,p,evidence)[0].issues,evaluate(x,{authority,english},evidence)[0].issues)
  return r
 }
 for(const state of ['foreign','WA','ACT','QLD','NT','SA','TAS','VIC']){
  const r=run(state)
  assert.equal(r.local.state,state==='foreign'?'NSW':state)
  assert.equal(r.topics.filter(t=>t.candidate).length,3)
  assert.equal(new Set(fields.map(f=>f.key)).size,fields.length)
  const visible=key=>fields.find(f=>f.key===prefix+key).when(input({prep:state}))
  assert.equal(visible('waAdmitted'),state==='WA')
  assert.equal(visible('hearing'),['QLD','NT','ACT'].includes(state))
  rows.push([ruleVersion,x.name,r.local.state,sha(JSON.stringify(r))].join(','))
 }
 const lang=(s,v,t)=>run(s,v,t).local.language
 assert.match(lang('foreign').summaries[0].status,/特殊豁免/)
 assert.match(lang('WA').summaries[0].status,/跨场/)
 assert.match(lang('WA',{},first).summaries[0].status,/接近/)
 assert.match(lang('NT').summaries[0].status,/未合并/)
 const full=first.replace('Speaking 7','Speaking 7.5')
 assert.equal(lang('foreign',{application:'2027-06-01'},full).summaries[0].single,true)
 assert.equal(lang('foreign',{application:'2027-06-02'},full).summaries.length,0)
 assert.equal(lang('WA',{filed:'2030-01-01'},full).summaries.length,1)
 for(const t of [full.replace('Academic','General'),full+' OSR',full.replace('2025','2029'),full+' · '+first,full.replace('7.5','9.5')])assert.equal(lang('WA',{},t).summaries.length,0)
 const current='TOEFL iBT current | 2026-05-01 | Listening 5 | Reading 5 | Speaking 4.5 | Writing 5.5'
 const old='TOEFL iBT legacy | 2023-01-01 | Listening 24 | Reading 24 | Speaking 24 | Writing 26'
 const sums=lang('WA',{},current+' · '+old).summaries
 assert.equal(sums.length,2)
 assert.deepEqual(lang('WA',{},current.replace(' current','')).summaries,[sums[1]])
 assert.equal(lang('WA',{},current.replace('2026-05-01','2026-01-20')).summaries.length,0)
 assert.deepEqual(sums[1].best,[5,5,5.5,4.5])
 assert.match(sums[0].status,/接近/)
 assert.equal(lang('WA',{},current.replace('5.5','7')).summaries.length,0)
 const wa={waAdmitted:'no',waYears:'3',waQual:'yes',waDecision:'2020-02-29',waStart:'2021-02-28',waEnd:'2025-02-28'}
 assert.doesNotMatch(run('WA',wa).issues.join(),/未核足|不在参考/)
 assert.equal(run('WA',{...wa,waYears:'2.99',waStart:'2021-03-01',waEnd:'2025-03-01'}).issues.filter(v=>/未核足|不在参考/.test(v)).length,3)
 for(const [s,hearing] of [['ACT','2026-06-29'],['QLD','2026-07-13'],['NT','2026-06-21']]){
  const v={hearing,served:'2026-06-03',conduct:'2026-06-01'}
  assert(run(s,v).local.dates.every(d=>d.delta===0))
  assert.equal(run(s,{...v,filed:'2026-06-02'}).local.dates[0].delta,-1)
 }
 assert.equal(run('QLD',{hearing:'2025-08-31'}).local.dates.length,1)
 assert.equal(run('QLD',{hearing:'2025-09-01'}).local.dates.length,2)
 for(const s of ['SA','ACT','NT']){
  const v={degreeDate:'2021-06-01',hearing:'2026-06-01'}
  assert.doesNotMatch(run(s,v).issues.join(),/超过五年/)
  assert.match(run(s,{...v,degreeDate:'2021-05-31'}).issues.join(),/超过五年/)
 }
 assert.match(run('VIC',{compliance:'2026-05-31'}).issues.join(),/早于申请/)
 assert.equal(run('TAS').issues.length,5)
 assert.match(run('SA',{overseas:'yes'}).issues.join(),/Examiners/)
}
if(process.argv[2]){
 const dir=process.argv[2]
 const hashes=[
 "3df5a63f128347e6d8e725b5469e17928726bdd9c11b10f138ad41326e09d644",
 "7e0ff77a5e3745a8af56ada52a94987131c314c428b80cecab53853681ad6b5f",
 "f757be7e49f274edb74ad06859fd336908dd0d409fd1844d167eb59560366535",
 "0d4615534b1933e11d31b9ca1691b047ac9d5a7dcb44338f24398bf7df39482a",
 "2b37cf9bb53a3028e4d27966db94c3d92cf1a9bd2594903c5d03925d9fe274e4",
 "f533e58d94c793e1689e855e3b0391bb111a605f1fcb92bc4ab12b0d52adda05",
 "037d682a3b0e074f6723bdf3546d74c474a9470347478e9cb54222270c704430",
 "84bf174b0ad93bb5c4cff4255421fe781b09028b292c9832907e160a90f36c86",
 "b23fe6f842c2dff2324c13130cd7e6425dda9f2019c8b92f833e4befa5c7f9fc",
 "a6df87dfa2209d7bfd534952735cc6afd2a28163dc0982c98285a057345b29a2"
]
 const early=readFileSync(dir+'/org/NSW-PLT-early.html')
 assert.equal(sha(early),'a074adf07ad9e71b0c0e7e41711bb5842701d687d4c167f97b981a3b000e121a')
 for(const text of ['no more than two academic subjects','currently enrolled','prior permission'])assert(early.toString().includes(text))
 const ids=[0,1,10,2,3,4,5,7,8,9]
 for(const [i,id] of ids.entries())assert.equal(sha(readFileSync(dir+'/org/LawAdm-'+id+'.html')),hashes[i])
 assert.equal(matrix.length,33)
 writeFileSync(dir+'/RewardSchool-law-PLT.csv','\ufeff'+matrix.join('\n')+'\n')
 assert.equal(teachingRows.length,67)
 writeFileSync(dir+'/RewardSchool-law-teaching.csv','\ufeff'+teachingRows.join('\n')+'\n')
 writeFileSync(dir+'/RewardSchool-law.csv',rows.join('\n')+'\n')
 writeFileSync(dir+'/RewardSchool-law-sources.csv',['id,url,sha256','Early,https://lpab.nsw.gov.au/admission-lawyer/starting-ply-early.html,'+sha(early),'R2A,https://lpab.nsw.gov.au/documents/forms/assessment-of-skills-and-qualification-forms/form_4b_r2a_equivalency_table_practical_legal_training_prerequisite_competencies_26June26.pdf,'+sha(readFileSync(dir+'/NSW-R2A.pdf')),...sources.map((s,i)=>[i,s,hashes[ids.indexOf(i)]||'NT web PDF pp 8 17 18'].join(','))].join('\n')+'\n')
}
console.log('NSW PLT • 16 competencies, 28 optional pairs, 3 training routes and partial directions. Two legal professions, eight jurisdictions, three replays, deadlines, evidence isolation and English test boundaries passed')
