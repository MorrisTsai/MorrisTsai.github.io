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
import {createHash} from 'node:crypto'
import {stabilise} from '../pr/structure.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const search=buildFinder(all,index)
const x=all.find(x=>x.codes['2013']==='252511')
assert.deepEqual(x.authorities,['APC'])
const prefix='gate_APC_'
const profile=({english='',physio='work',nzMonths='',...v}={})=>({authority:'APC',physio,nzMonths,english,confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries({timing:'no',submission:'2026-01-01',award:'2020-12-31',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[0]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
import {au,nz,hashes} from '../pr/physio-data.js'
import {tables} from '../pr/ahpra-exam.js'
const study=['Academic Transcript','Bachelor of Physiotherapy','Completion date: 2020-12-31',...['Human Anatomy','Biomechanics','Musculoskeletal Practice','Neurology','Cardiorespiratory Practice','Paediatrics','Physical Therapy','Clinical Placement','Research Methods','Anatomy'].map((t,i)=>'PHTY'+(101+i)+' '+t+' 6 credits '+(i===9?'FAIL':'PASS'))].join('\n')
const jobs=['2023-01-01 - 2023-12-31 Physiotherapist in New Zealand outside Australia paid 35 hours per week','Musculoskeletal rehabilitation','2024-01-01 - 2024-12-31 Physiotherapist in New Zealand outside Australia paid 18 hours per week','Neurological rehabilitation'].join('\n')
const english='PTE Academic\nTest Date: 2025-01-01\nWriting: 56\nListening: 66\nSpeaking: 66\nReading: 66\nOverall Score: 66'
const docs=[study,jobs,english]
if(process.argv[2])for(const [i,n] of ['study','jobs','english'].entries())writeFileSync(process.argv[2]+'/demo-physio-'+n+'.txt',docs[i])
const draft=stabilise(docs.join('\n'),docs,[])
const read=key=>draft.values.filter(v=>v.key===key).map(v=>v.text).join(['study','duties'].includes(key)?'\n':' · ')
const base={ptRole:'ot',ptCountry:'New Zealand',ptReg:'clear',ptProof:'yes',ptEnglish:'yes',ptCash:'no',ptKind:'employee',ptBreaks:'yes',ptContract:'yes',ptRef:'yes',ptPay:'slips',ptWeekly:'yes',relevant:'yes',proof:'yes'}
const run=(v={},mods=[],body=jobs,doc=study)=>analyse(x,profile({english:read('english'),path:'test',claim:'yes',...v}),prepare(doc,body),{asOf:'2026-11',decisions:[0,1].map(i=>({...base,...mods[i]}))})
const report=run(),r=report.physio

assert.deepEqual([r.months,r.paid,report.periods.total,r.inputs.gate_APC_method],[24,12,12,'pte'])
assert.deepEqual(search(study+'\n'+jobs,true).map(v=>v.row.name),[x.name])
for(const name of ['Clinical Psychologist','Human Resource Manager','Rehabilitation Counsellor'])assert(search(jobs+'\n'+name,true).some(v=>v.row.name===name))
for(const name of ['物理治疗师','物理治療師','Physical Therapist'])assert.equal(search(name)[0].row.name,x.name)
for(let i=0;i<3;i++){
 const d=stabilise(docs.join('\n'),docs,[])
 assert.deepEqual(d,draft)
 const v=run({},[],read('duties'),read('study'))
 assert.deepEqual(v.physio,r)
 assert.deepEqual(v.periods,report.periods)
}
assert.deepEqual(r.subjects.map(v=>[v.credits,v.total]),Array(9).fill([6,54]))
assert.equal(r.inputs.nzMonths,'24')
assert.equal(r.inputs.gate_APC_claimMonths,'12')
assert.deepEqual([au.length,nz.length],[56,8])
for(const [region,entries] of Object.entries({au,nz})){
 for(const [i,[school,title]] of entries.entries()){
  const doc=study.replace('Bachelor of Physiotherapy',school+'\n'+title)
  assert.deepEqual(run({physio:region},[],jobs,doc.replace(school,school+'\n=== 文件分隔 ===')).physio.found,[])
  assert.deepEqual(run({physio:region},[],jobs,doc).physio.found,[region+(i+1)],school+' '+title)
 }
}
for(const bad of [{ptReg:'restricted'},{ptReg:'none'},{ptRole:'health'},{ptCash:'yes'},{ptRef:'no'},{ptProof:''},{paid:'no'},{proof:'no'},{ptBreaks:''},{ptContract:'no'},{ptPay:'invoice'},{ptPay:''},{ptKind:'locum'},{ptKind:'casual'},{ptKind:'self'}]){
 const q=run({},[bad]).physio
 assert.deepEqual([q.months,q.paid],[12,0],JSON.stringify(bad))
}
const self={ptKind:'self',ptPay:'',ptContract:'',ptRef:'',ptStat:'yes',ptTax:'yes',ptBusiness:'registered'}
for(const mod of [self,{...self,ptBusiness:'letter'},{ptKind:'contract',ptPay:'invoice'},{ptKind:'locum',ptAssignment:'yes',ptPay:'invoice'},{ptKind:'casual',ptRecord:'weeks'},{ptKind:'casual',ptRecord:'range'},{ptKind:'casual',ptRecord:'slips'}])assert.equal(run({},[mod]).physio.months,24)
for(const name of ['ptStat','ptTax','ptBusiness'])assert.equal(run({},[{...self,[name]:''}]).physio.months,12)
for(const name of ['Physiotherapy Assistant','Student Physiotherapist','Physiotherapist paid cash','Physiotherapist limited registration'])assert.equal(run({},[],jobs.replace('Physiotherapist',name)).physio.months,12,name)
assert.equal(run({},[{ptWeekly:'no'}]).physio.paid,0)
assert.equal(run({},[{ptCountry:'Canada'}]).physio.months,12)
assert.equal(run({},[],jobs.replace('2023-01-01','2023-01-02')).physio.months,23)
assert.equal(run({award:'2023-01-01'}).physio.months,23)
assert.equal(run({submission:'2024-12-31'}).physio.months,23)
const overlapping=jobs.replaceAll('2023','2024')
assert.equal(run({},[],overlapping).physio.months,12)
assert.equal(run({},[],overlapping).physio.periods[1].overlap,29)
assert.equal(run({},[{ptCountry:'Canada'}],overlapping).physio.months,0)
assert.match(check({physio:'interim'}),/Interim Certificate/)
assert.match(check({physio:'cert',certificate:'2026-01-02'}),/尚未签发/)
assert.match(check({physio:'equivalent',certificate:'2019-01-02'}),/早于学历/)
assert.match(check({physio:'nz',nzEnd:'2025-12-31'}),/年度执业证已过期/)
assert.match(check({physio:'nz',nzCourse:'nz4',award:'2028-01-01'}),/晚于所录/)
assert.match(check({physio:'work',nzMonths:'23'}),/新西兰无条件物理治疗工作月数/)
assert.doesNotMatch(check({physio:'nz',nzMonths:'23'}),/新西兰无条件物理治疗工作月数/)
assert.match(check({path:'registration',regStart:'2026-01-02'}),/澳洲注册尚未生效/)
assert.match(check({path:'advanced',end:'2022-01-01',regDate:'2024-01-02',gap:'1'}),/最后教育至注册申请超过两年/)
assert.match(check({path:'combined',studyCountry:'South Africa'}),/现行 Ahpra/)
assert.match(check({path:'school',schoolCountry:'Malta'}),/未列在 APC/)
const ext={path:'test',method:'pte',sittings:'one',taken:'2023-01-01',extend:'ot',workCountry:'New Zealand'}
assert.equal(run(ext).physio.timeline.length,2)
assert.equal(run(ext,[],jobs.replace('2024-01-01','2024-01-02')).physio.gap,1)
for(const [method,[name,,step,...eras]] of Object.entries(tables)){
 for(const [epoch,{target,floor,overall}] of eras.entries()){
  const v={submission:'2026-11-01',method,path:'test',sittings:'one',taken:epoch?'2026-04-23':'2026-04-22'}
  target.forEach((n,i)=>v[method+i]=String(n))
  if(overall)v[method+'Total']=String(method==='toefl'?target.reduce((a,b)=>a+b):overall)
  assert.doesNotMatch(check(v),/尚差|总分与分项/)
  for(const [i,n] of target.entries())assert.match(check({...v,[method+i]:String(n-step)}),/尚差/)
  const pair={...v,sittings:'pair',takenB:'2026-05-01'}
  eras[1].target.forEach((n,i)=>pair[method+i+'B']=String(n))
  if(overall)pair[method+'TotalB']=String(eras[1].overall)
  assert.doesNotMatch(check(pair),/尚差|两场均未/)
  for(const [i,n] of floor.entries())assert.match(check({...pair,[method+i]:String(n-step)}),/尚差/)
  assert.match(check({...pair,taken:'2025-04-30'}),/相隔超过十二个月/)
 }
}
if(process.argv[2]){
 const dir=process.argv[2]
 hashes.forEach((digest,i)=>assert.equal(createHash('sha256').update(readFileSync(dir+'/org/APC-'+i+(i===1?'.pdf':'.html'))).digest('hex'),digest))
 writeFileSync(dir+'/RewardSchool-APC.csv',['country,school,program,review',...[...au.map(v=>['AU',...v,'']),...nz.map(v=>['NZ',...v])].map(row=>row.map(v=>JSON.stringify(v)).join(','))].join('\n'))
}

const mid=run({},[],jobs.replace('2023-01-01','2023-01-15').replace('2024-12-31','2025-01-14')).physio
assert.deepEqual([mid.calendar,mid.months],[23,24])
const basis={ptBase:'36',ptHours:'yes'}
const annual=run(ext,[basis,basis]).physio.annual
assert.deepEqual(annual.map(t=>t.weeks),[50.69,26.14])
assert(run(ext,[basis,{...basis,ptBase:'38'}]).physio.issues.some(s=>s.includes('未核足 26')))
assert.equal(run(ext,[basis,basis],jobs.replace('2024-01-01','2024-01-02')).physio.annual[1].missing,1)

assert.equal(run({path:''}).physio.inputs.gate_APC_path,'test')
console.log('APC 252511 · AU 56 NZ 8, five job types, six exams, annual FTE, three item replays passed')
