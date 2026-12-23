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
import {caseMatrix,sources} from '../pr/speech.js'
import {createHash} from 'node:crypto'
import {stabilise} from '../pr/structure.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const search=buildFinder(all,index)
const x=all.find(x=>x.codes['2013']==='252712')
assert.deepEqual(x.authorities,['SPA'])
const prefix='gate_SPA_'
const profile=({english='',other='',...v}={})=>({authority:'SPA',english,other,confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries({timing:'no',route:'os',stage:'3',submission:'2026-01-01',award:'2020-12-31',applied:'2026-01-01',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[0]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
const save=(file,v)=>{if(process.argv[2])writeFileSync(process.argv[2]+'/'+file,v)}

const study=['Academic Transcript','Bachelor of Speech Pathology','Completion date: 2020-12-31',...['Phonetics','Language Development','Dysphagia','Cognitive Communication','Voice Disorders','Clinical Placement','Motor Speech'].map((t,i)=>'SPCH'+(101+i)+' '+t+' 6 credits '+(i===6?'FAIL':'PASS'))].join('\n')
const jobs=['2024-01-01 - 2024-12-31 Speech Pathologist outside Australia paid 16 hours per week','Assessment and intervention for dysphagia','Total practice hours: 750','2025-01-01 - 2025-12-31 Speech Language Pathologist in Australia paid 35 hours per week','Language development and phonology','Total practice hours: 1,500'].join('\n')
const cases=['communication | 1,2,3,4','swallowing | 5,6,7','both | 8,9,10','communication | 11,12,13','swallowing | 14,15,16'].map((s,i)=>'OSQCA Case '+(i+1)+' | '+s).join('\n')
const english='IELTS Academic\nTest Date: 2024-01-01\nWriting: 8\nListening: 8\nSpeaking: 7.5\nReading: 8.5\nOverall Band Score: 8'
for(const [name,text] of Object.entries({study,jobs,cases,english}))save('demo-spa-'+name+'.txt',text)
const docs=[study,jobs,cases,english]
const draft=stabilise(docs.join('\n'),docs,[])
const read=key=>draft.values.filter(v=>v.key===key).map(v=>v.text).join(['study','duties'].includes(key)?'\n':' · ')
const base={spProof:'yes',spRole:'employee',spEmployer:'service',relevant:'yes',proof:'yes'}
const run=(v={},mods=[],body=jobs,doc=study)=>analyse(x,profile({other:read('other'),english:read('english'),...v}),prepare(doc,body),{asOf:'2026-06',decisions:[0,1].map(i=>({...base,...mods[i]}))})
const report=run(),r=report.speech



assert.deepEqual(search(study+'\n'+jobs,true).map(v=>v.row.name),['Speech Pathologist'])
for(const title of ['Clinical Psychologist','Motor Mechanic (General)','Pathology Collector','Software Engineer'])assert(search(study+'\n'+title,true).some(v=>v.row.name===title),title)
assert.equal(draft.local,4)
for(let i=0;i<3;i++)assert.deepEqual(run({},[],read('duties'),read('study')).speech,r)
assert.deepEqual(r.courses.filter(v=>v.include).map(v=>v.code),['SPCH101','SPCH102','SPCH103','SPCH104','SPCH105','SPCH106'])
assert.deepEqual(r.subjects.find(v=>v.name==='语音与构音').codes,['SPCH101'])
assert.deepEqual(r.rows.map(v=>[v.hours,v.points]),[[750,false],[1500,true]])
assert.deepEqual([r.days,r.months,r.hours,r.recent,report.periods.total],[731,24,2250,2250,12])
for(let i=0;i<24;i++){
 const from=new Date(Date.UTC(2024,i,1)),to=new Date(Date.UTC(2024,i+1,0))
 assert.deepEqual(r.timeline[i],{from:from.toISOString().slice(0,10),to:to.toISOString().slice(0,10),ids:[i<12?1:2],days:to.getUTCDate(),included:true,ca:false})
}
assert.deepEqual(r.matrix.map.map(v=>v.ids),[1,1,1,1,2,2,2,3,3,3,4,4,4,5,5,5].map(i=>[i]))
assert.equal(r.inputs.gate_SPA_matrix,cases)
assert.equal(r.inputs.gate_SPA_ielts1,'8.5')
assert.equal(r.inputs.gate_SPA_award,'2020-12-31')
assert(caseMatrix(cases+'\nCase 1 | communication | 1').issues.length)
assert(caseMatrix(cases.replace('16','17')).issues.length)
assert(caseMatrix(cases.split('\n').slice(1).join('\n')).issues.length)
assert.equal(run({},[{spProof:''}]).speech.hours,1500)
assert.equal(run({},[{spActual:'99999'}]).speech.hours,1500)
assert.equal(run({},[],jobs.replace('750','750\nTotal practice hours: 900')).speech.hours,1500)
const volunteer={spRole:'volunteer',paid:'no',spArrangement:'yes'}
const vol=run({},[{},volunteer])
assert.deepEqual([vol.speech.volunteerHours,vol.speech.hours,vol.periods.total],[1500,2250,0])
assert.equal(run({route:'mra'},[{},volunteer]).speech.hours,750)
assert.equal(run({},[{spRole:'self',spSelf:'accountant'}]).speech.hours,1500)
assert.equal(run({},[{spRole:'self',spSelf:'declaration'}]).speech.hours,2250)
assert.equal(run({},[],jobs.replace('Speech Pathologist','Student Speech Pathologist')).speech.hours,1500)
assert.equal(run({route:'mra',body:'ca'},[{spCanada:'yes'}]).speech.caMonths,12)
const same=jobs.replaceAll('2025','2024')
assert.equal(run({},[],same).speech.hours,0)
assert.equal(run({},[],same).speech.months,12)
assert.equal(run({},[{spDistinct:'yes'},{spDistinct:'yes',region:'off'}],same).speech.hours,2250)
assert.equal(run({},[{spDistinct:'yes'},{spDistinct:'yes',region:'off',spActual:'750'}],same).speech.hours,0)
assert.equal(run({award:'2024-06-30'}).speech.months,18)
assert.equal(run({award:'2024-06-30'}).speech.hours,1500)
const older=run({award:'2017-12-31',months:'61'},[],jobs.replace('2024-01-01','2019-01-01')).speech
assert.equal(older.recent,1500)
assert(older.issues.some(v=>v.includes('拆分近五年')))
const au={route:'au',start:'2017-01-01',evidence:'degree',australia:'yes',transcript:'yes',identityAU:'yes',specialty:'yes'}
assert.equal(check(au),'')
assert.match(check({...au,start:'2024-01-01'}),/晚于完成/)
const mra={route:'mra',country:'us',body:'us',identity:'yes',translation:'yes',specialty:'yes',qualification:'yes',membership:'yes',standing:'2025-07-01',letter:'yes',board:'yes',masters:'yes',basis:'hours',attest:'yes',recent:'1000',resubmit:'0',appeal:'no'}
assert.equal(check(mra),'')
for(const [v,re] of [[{standing:'2025-06-30'},/超过六个月/],[{review:'2026-01-02'},/审理时/],[{body:'nz',award:'1992-01-01'},/1993/],[{body:'ca',cert:'1998-03-03'},/暂停/],[{body:'uk',award:'2014-01-01',dys:'level'},/不能只交/],[{body:'ie',award:'2010-01-01'},/吞咽/],[{award:'1997-01-01'},/吞咽/],[{basis:'fellow',fellow:'2020-12-31'},/超过五年/],[{appeal:'yes',refused:'2026-01-01',appealDate:'2026-01-30'},/超过 28/]])assert.match(check({...mra,...v}),re)
const os={route:'os',country:'other',identity:'yes',translation:'yes',qualification:'yes',specialty:'yes',path:'yes',dpi:'300',aqf:'7',clinical:'yes',recognition:'yes',practice:'yes',hours:'1000',months:'12',language:'ielts',sittings:'one',inPerson:'yes',taken:'2024-01-01',ielts0:'8',ielts1:'8',ielts2:'8',ielts3:'8',overall:'8',attempt1:'1',attempt2:'1',attempt3:'1',passed1:'yes',passed2:'yes',ebp:'yes',ethics:'yes',culture:'yes',words:'800',cover:'yes',range:'yes',clinicalPlan:'yes',matrix:cases,appeal:'no'}
assert.equal(check(os),'')
for(const [v,re] of [[{dpi:'299'},/尚差/],[{aqf:'6'},/尚差/],[{words:'799'},/尚差/],[{words:'1001'},/超出/],[{taken:'2023-12-31'},/两年/],[{overall:'7.5'},/总分尚差/],[{ielts3:'7'},/口语/],[{language:'degree'},/指定国家|限英国/],[{sittings:'pair',takenB:'2024-07-02'},/超过六个月/],[{sittings:'pair',takenB:'2025-01-02'},/超过十二个月/],[{stage:'4'},/面试/]])assert.match(check({...os,...v}),re)
const oet={...os,language:'oet',oet0:'400',oet1:'450',oet2:'450',oet3:'500'}
assert.equal(check(oet),'')
assert.match(check({...oet,oet0:'390'}),/听力/)
assert.match(check({...oet,oet1:'440'}),/总分尚差/)


const hashes=['393858e840b950a5fbae3ed58484b60cfa4979a491d7c419b9bd1471a8dac9b1','8e6a02c7998259d888571e32cb0ed62fa2e7b40784500cd8b010960ab54ceac3','454f0ce20ce37be14e2e3fe5790391ca1bcccceb58dad27778a2b2ec221f59bc','3278996fbf2a3917ae0a64e3799969c4637cd77e4a2003594a15f40f81a70fe1','6bd6be64879925004ee3b814cce17282341595d1d1d1fb6eaada9a11840efef9']
if(process.argv[2])for(const [i,h] of hashes.entries())assert.equal(createHash('sha256').update(readFileSync(process.argv[2]+'/org/SPA-'+(i+1)+'.pdf')).digest('hex'),h)
save('RewardSchool-SPA.csv',['url,sha256',...hashes.map((h,i)=>sources[i+1]+','+h)].join('\n'))
console.log('SPA 252712 AU MRA OSQCA · 3 replays · 7 courses, 2 jobs, 24 intervals, 5 cases, 16 criteria')

