import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate,rules} from '../pr/rules.js'
import {analyse,prepare,initialise} from '../pr/assessment-record.js'
import {buildFinder} from '../pr/search.js'
import {writeFileSync,readFileSync} from 'node:fs'
import {tables,examRows,countries} from '../pr/occupational.js'
import {programs,sources} from '../pr/ot-programs.js'
import {createHash} from 'node:crypto'
import {stabilise} from '../pr/structure.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const search=buildFinder(all,index)
const x=all.find(x=>x.codes['2013']==='252411')
assert.deepEqual(x.authorities,['OTC'])
const prefix='gate_OTC_'
const profile=({english='',other='',...v}={})=>({authority:'OTC',english,other,confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries({timing:'no',country:'Australia',path:'test',submission:'2026-01-01',award:'2020-12-31',applied:'2026-01-01',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[0]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
const save=(file,v)=>{if(process.argv[2])writeFileSync(process.argv[2]+'/'+file,v)}


const study=['Academic Transcript','Bond University','Robina campus','Master of Occupational Therapy','Completion date: 2020-12-31',...['Activity Analysis','Occupational Therapy Practice','Daily Living','Assistive Technology','Hand Therapy','Mental Health','Child Development','Intervention','Research Methods','Fieldwork','Home Modifications'].map((t,i)=>'OCTH'+(101+i)+' '+t+' 6 credits '+(i===10?'FAIL':'PASS'))].join('\n')
const jobs=['2023-02-01 - 2024-06-30 Occupational Therapist in Australia paid 16 hours per week','Activities of daily living and hand therapy','2024-07-01 - 2025-12-31 Occupational Therapist in Australia paid 35 hours per week','Assistive technology and home modifications'].join('\n')
const english='PTE Academic\nTest Date: 2023-01-31\nWriting: 56\nListening: 66\nSpeaking: 66\nReading: 66\nOverall Score: 66'
const docs=[study,jobs,english]
for(const [name,text] of Object.entries({study,jobs,english}))save('demo-otc-'+name+'.txt',text)
const draft=stabilise(docs.join('\n'),docs,[])
const read=key=>draft.values.filter(v=>v.key===key).map(v=>v.text).join(['study','duties'].includes(key)?'\n':' · ')
const base={otEvidence:'yes',otRole:'ot',otCountry:'Australia',otReg:'yes',otEnglish:'yes',relevant:'yes',proof:'yes'}
const run=(v={},mods=[],body=jobs,doc=study)=>analyse(x,profile({english:read('english'),method:'pte',sittings:'one',taken:'2023-01-31',extend:'ot',workCountry:'Australia',...v}),prepare(doc,body),{asOf:'2026-11',decisions:[0,1].map(i=>({...base,...mods[i]}))})
const report=run(),r=report.ot



assert.equal(draft.local,3)
assert.deepEqual(search(study+'\n'+jobs,true).map(v=>v.row.name),['Occupational Therapist'])
for(const title of ["Ship's Master",'Registered Nurse (Mental Health)','Occupational Health and Safety Adviser','University Lecturer'])assert(search(study+'\n'+title,true).some(v=>v.row.name===title),title)
for(let n=0;n<3;n++)assert.deepEqual(run({},[],read('duties'),read('study')).ot,r)
assert.equal(r.inputs.gate_OTC_program,'ot8')
assert.equal(r.inputs.gate_OTC_award,'2020-12-31')
assert.equal(r.inputs.gate_OTC_pteTotal,'66')
assert.equal(r.inputs.gate_OTC_pte2,'56')
assert.equal(r.inputs.gate_OTC_begin,'2023-02-01')
assert.equal(r.inputs.gate_OTC_finish,'2025-12-31')
assert.deepEqual(r.courses.map(v=>v.include),[...Array(10).fill(true),false])
assert.deepEqual(r.subjects.map(v=>v.codes),Array.from({length:10},(_,i)=>['OCTH'+(101+i)]))
assert.deepEqual([report.periods.total,report.periods.calendar],[18,35])
assert.deepEqual(r.timeline,[{from:'2023-02-01',to:'2024-06-30',days:516,ids:[1]},{from:'2024-07-01',to:'2025-12-31',days:549,ids:[2]}])
const broken=run({begin:'2023-02-01',finish:'2025-12-31'},[],jobs.replace('2024-07-01','2024-07-02')).ot
assert.equal(broken.gap,1)
assert(!broken.inputs.gate_OTC_begin)
assert.match(broken.issues.join(' '),/缺少 1 天/)
assert.deepEqual(run({},[],jobs.replace('2024-07-01','2024-06-30')).ot.timeline[1],{from:'2024-06-30',to:'2024-06-30',days:1,ids:[1,2]})
assert.equal(run({},[{}, {otReg:'no'}]).periods.total,0)
assert.equal(run({},[{}, {otRole:'health',otSkills:'yes'}]).periods.total,0)
assert.equal(run({extend:'health'},[{}, {otRole:'health',otSkills:'yes'}]).ot.timeline.length,1)
assert.equal(run({},[],jobs.replaceAll('Occupational Therapist','Occupational Therapy Assistant')).periods.total,0)
assert.equal(run({},[],jobs.replaceAll('Occupational Therapist','Student Occupational Therapist')).periods.total,0)
assert.equal(run({},[],jobs,study.replace('Robina campus','')).ot.inputs.gate_OTC_program,undefined)
assert.equal(run({award:'2025-01-01'}).periods.total,11)
const ready={program:'ot8',cohort:'yes',level:'master',wfot:'dates',first:'2019-01-01',last:'2020-12-31',history:'yes',qualification:'pdf',provider:'yes',identity:'yes',photo:'2025-12-01',translation:'none',missing:'none',progress:'new',path:'combined',medium:'yes',schoolCountry:'Canada',secondary:'2',record0:'yes',record1:'yes',record2:'no',record3:'no'}
assert.equal(check(ready),'')
const advanced={...ready,path:'advanced',aqf:'7',years:'6',gap:'24',end:'2024-01-01',registration:'2026-01-01',further:'yes'}
assert.equal(check(advanced),'')
const school={...ready,path:'school',main:'yes',school:'10'}
assert.equal(check(school),'')
for(const [v,re] of [[{record0:'no'},/缺 1 类/],[{photo:'2025-11-30'},/超过一个月/],[{secondary:'1.5'},/尚差/],[{schoolCountry:'other'},/认可名单/],[{first:'2021-01-01'},/晚于毕业/],[{last:'2020-12-30'},/认可期之后/],[{progress:'open',check:'2028-01-01'},/两年结案/],[{country:'Canada'},/电子 PDF/],[{wfot:'later'},/不能追溯|特殊考虑/],[{missing:'foreign'},/声明不能/],[{program:'ot1'},/合并前/],[{...school,country:'other'},/书面确认/],[{...advanced,registration:'2026-01-02'},/超过两年/],[{...advanced,gap:'24.1'},/超出/]])assert.match(check({...ready,...v}),re)
assert.equal(Object.keys(countries).length,31)
assert.equal(programs.length,57)
for(const [i,[schoolName,campus,title,status,review]] of programs.entries()){
 const program='ot'+(i+1),label=rule.fields.find(f=>f.key==='gate_OTC_program').values[program]
 for(const v of [schoolName,campus,title,status==='Accredited'?'获认可':'附条件认可',review])assert(label.includes(v))
 const v={...ready,program,level:title.includes('Master')?'master':'bachelor',award:'2026-01-01',last:'2026-01-01'}
 assert.equal(check(v),'')
}
const common={...ready,path:'test',centre:'yes',photo:'2026-11-30',submission:'2026-12-01'}
const old='2026-04-22',modern='2026-04-23'
const expected={
 ielts:[[7,7,7,6.5,7,6.5,6.5,6.5,6.5],[7,7,7,6.5,7,6.5,6.5,6.5,6.5]],
 c1:[[185,185,185,176,185,176,176,176,176],[178,175,179,180,194,168,168,180,187]],
 c2:Array(2).fill([185,185,185,176,185,176,176,176,176]),
 pte:[[66,66,66,56,66,56,56,56,56],[63,58,59,60,76,53,54,60,66]],
 oet:[[null,350,350,300,350,300,300,300,300],[null,350,360,350,360,320,340,350,350]],
 toefl:[[94,24,24,24,23,20,19,24,20],[91,22,22,23,24,19,19,23,22]]
}
function sitting(method,date,s=''){
 const [total,...scores]=expected[method][+(date>=modern)]
 const v={['taken'+s]:date}
 if(total)v[method+'Total'+s]=String(method==='toefl'?scores.slice(0,4).reduce((a,b)=>a+b):total)
 for(let i=0;i<4;i++)v[method+i+s]=String(scores[i])
 return v
}
for(const method of Object.keys(expected)){
 for(const date of [old,modern]){
  const v={...common,method,sittings:'one',...sitting(method,date)}
  assert.equal(check(v),'',method)
  const [row]=examRows(profile(v))
  assert.deepEqual([row.total,...row.target],expected[method][+(date===modern)].slice(0,5))
  for(let j=0;j<4;j++)assert.match(check({...v,[method+j]:String(+v[method+j]-tables[method][2])}),/尚差/)
  if(row.total)assert.match(check({...v,[method+'Total']:String(row.total-tables[method][2])}),/总分尚差/)
 }
 for(const [a,b] of [['2026-01-01',old],[old,modern],[modern,'2026-10-01']]){
  const v={...common,method,sittings:'pair',...sitting(method,a),...sitting(method,b,'B')}
  if(method.startsWith('c')){delete v[method+'Total'];delete v[method+'TotalB']}
  assert.equal(check(v),'',method+' '+a)
  const rows=examRows(profile(v))
  for(const [i,r] of rows.entries()){
   const expect=expected[method][+(r.date>=modern)]
   assert.deepEqual([...r.target,...r.floor],expect.slice(1))
   for(let j=0;j<4;j++){
    const key=method+j+(i?'B':'')
    assert.match(check({...v,[key]:String(r.floor[j]-r.step)}),/尚差/)
   }
  }
 }
}
const ext={...ready,path:'test',method:'pte',centre:'yes',sittings:'one',...sitting('pte','2023-01-31'),extend:'ot',begin:'2024-01-31',finish:'2025-01-01',workCountry:'Australia',licensed:'yes',continuous:'yes'}
assert.equal(check(ext),'')
assert.equal(check({...ext,extend:'study',programProof:'yes'}),'')
assert.match(check({...ext,begin:'2024-02-01'}),/超过十二个月/)
assert.match(check({...ext,finish:'2024-12-31'}),/超过十二个月/)
assert.match(check({...ext,workCountry:'other'}),/认可名单/)
assert.match(check({...ext,extend:'pending'}),/没有适用依据/)
assert.match(check({...ext,sittings:'pair',...sitting('pte','2024-02-01','B')}),/相隔超过/)
assert.match(check({...ext,sittings:'pair',...sitting('pte','2023-01-31','B')}),/先后/)


const hashes=['d2a3c20bc528912da3f68ff5a2ae1a2a5a84318a34bd210a1bb520638b199254','1ed35160c7d292756ba5cc40815529d98f1b59df6169afb62d6b874667d6569a','5a040aef2133bf8188baf0592a626ac4b6507c1f5c3c9071e65bad32e6faf9eb','5c3f880aaf3f25217ff8093042fcab88f9f375ff7ba7dac75879a7d2f59e302f','9756fbab8b31581bad04cfabe18ae75e61d64a34898aa92115a9f4be1863a183','bcbed05f54cda019feabdd4eecafd51ba2447d0b0d48bcfc66bf0f5b365c83a9']
if(process.argv[2]){
 for(const [i,h] of hashes.entries()){
  const bytes=readFileSync(process.argv[2]+'/org/OTC-'+i+(i<2?'.pdf':'.html'))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),h)
  if(i===4){
   const cells=[...bytes.toString().matchAll(/<td class="column-\d+">([\s\S]*?)<\/td>/g)].map(m=>m[1].replace(/<[^>]+>/g,'').replaceAll('&amp;','&').replace(/\s+/g,' ').trim())
   assert.deepEqual(cells,programs.flat())
  }
 }
 save('RewardSchool-OTC.csv',['id,institution,campus,program,status,nextReview,source',...programs.map((r,i)=>['ot'+(i+1),...r,sources[4]].map(v=>'"'+v.replaceAll('"','""')+'"').join(','))].join('\n'))
}
const reportText=(name,day,values,total)=>[name,'Test Date: '+day,...['Listening','Reading','Writing','Speaking'].map((v,i)=>v+': '+values[i]),...(total?['Overall Score: '+total]:[])].join(' · ')
for(const [method,[name]] of Object.entries(tables)){
 const [total,...values]=expected[method][1]
 const english=reportText(name,modern,values,total)
 const item=run({method,english,taken:modern}).ot.inputs
 assert.equal(item.gate_OTC_method,method)
 for(let i=0;i<4;i++)assert.equal(item['gate_OTC_'+method+i],String(values[i]))
}
const a=reportText('PTE Academic',old,[66,66,56,66],66),b=reportText('PTE Academic',modern,[58,59,60,76],63)
const forward=run({sittings:'pair',english:a+' · '+b}).ot.inputs
assert.deepEqual(forward,run({sittings:'pair',english:b+' · '+a}).ot.inputs)
assert.equal(forward.gate_OTC_takenB,modern)
assert.equal(forward.gate_OTC_pte3B,'76')
assert(!run({sittings:'pair',english:a+' · '+b+' · '+a}).ot.inputs.gate_OTC_taken)
assert(!run({sittings:'pair',english:a+' · '+b.replace('PTE Academic','Cambridge C2 Proficiency')}).ot.inputs.gate_OTC_taken)
console.log('OTC 252411 · 57 programs ('+programs.filter(v=>/conditions/i.test(v[3])).length+' conditional), 31 locations, 6 exams × 2 eras, 18 pairs, 3 replays and continuity checks passed')


assert.equal(run({},[],jobs,study.replace('Master of Occupational Therapy','Bachelor of Arts')).ot.inputs.gate_OTC_award,undefined)
assert.equal(run({},[{}, {otCountry:'Canada'}]).periods.total,0)
assert.match(run({pte0:'65'}).ot.issues.join(' '),/成绩或日期/)
assert.match(check({...ext,award:'2024-02-01'}),/注册执业延用开始日/)

