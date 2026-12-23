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
const x=all.find(x=>x.codes['2013']==='234914')
assert.deepEqual(x.authorities,['VETASSESS','ACPSEM'])
const prefix='gate_ACPSEM_'
const profile=({english='',...v}={})=>({authority:'ACPSEM',english,confirm1_0:'yes',confirm1_1:'yes',...Object.fromEntries(Object.entries({timing:'no',submission:'2026-01-01',award:'2020-12-31',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[1]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
const degree='Four-year Bachelor of Physics (Honours)'
const study=['Academic Transcript',degree,'Completion date: 2020-12-31',...['Quantum Mechanics','Medical Physics','Treatment Planning','Radiation Dosimetry','Imaging Physics','Nuclear Medicine Physics','Radiation Protection','Classical Mechanics'].map((t,i)=>'PHYS'+(101+i)+' '+t+' 6 credits '+(i===7?'FAIL':'PASS'))].join('\n')
const jobs=['2024-01-01 - 2024-12-31 Medical Physicist outside Australia paid 35 hours per week','Patient dosimetry and radiation oncology treatment planning'].join('\n')
const english='IELTS Academic\nTest Date: 2025-01-01\nWriting: 7\nListening: 7\nSpeaking: 7\nReading: 7\nOverall Band Score: 7'
const docs=[study,jobs,english]
if(process.argv[2])for(const [i,n] of ['study','jobs','english'].entries())writeFileSync(process.argv[2]+'/demo-physics-'+n+'.txt',docs[i])
const draft=stabilise(docs.join('\n'),docs,[])
const read=key=>draft.values.filter(v=>v.key===key).map(v=>v.text).join(['study','duties'].includes(key)?'\n':' · ')
const base={mpType:'medical',mpCare:'yes',mpFull:'yes',mpRef:'yes',mpEnglish:'yes',mpCountry:'uk',relevant:'yes',proof:'yes'}
const run=(v={},mods=[],body=jobs,doc=study)=>analyse(x,profile({english:read('english'),...v}),prepare(doc,body),{asOf:'2026-11',decisions:[0,1].map(i=>({...base,...mods[i]}))})
const report=run(),r=report.physics

assert.deepEqual([r.full,r.study,report.periods.total,r.inputs.gate_ACPSEM_method],[12,'honours',12,'ielts'])
assert.deepEqual(search(study+'\n'+jobs,true).map(v=>v.row.name),[x.name])
for(const name of ['Medical Radiation Therapist','Nuclear Medicine Technologist','Radiation Oncologist'])assert(search(jobs+'\n'+name,true).some(v=>v.row.name===name))
for(const name of ['醫學物理師','医学物理师','Medical Physicist'])assert.equal(search(name)[0].row.name,x.name)
for(let i=0;i<3;i++){
 const d=stabilise(docs.join('\n'),docs,[])
 assert.deepEqual(d,draft)
 assert.deepEqual(run({},[],read('duties'),read('study')).physics,r)
}
assert.deepEqual(r.subjects.map(v=>[v.credits,v.total]),Array(7).fill([6,42]))
const three='Three-year Bachelor of Physics',msc='\nMaster of Medical Physics',phd='\nPhD in Medical Physics',four='Four-year non-Honours Bachelor of Physics'
const cases=[[degree,'honours',12],[three,'three',18],[degree.replace('of Physics','of Medical Physics'),'medical',0],[degree+msc,'higher',0],[degree+phd,'higher',0],[three+msc,'masters',6],[four+msc,'masters',6],[three+phd,'phd',0],[four+phd,'',0],[four,'',0],['Bachelor of Physics','',0]]
for(const [title,id,n] of cases){
 const q=run({},[],jobs,study.replace(degree,title)).physics
 assert.equal(q.study,id,title)
 if(n)assert.equal(rule.fields.find(f=>f.key===prefix+id).min,n)
}
for(const mod of [{mpCare:'no'},{mpRef:''},{proof:'no'},{paid:'no'},{relevant:'no'},{mpType:'other'}])assert.equal(run({},[mod]).physics.full,0)
assert.equal(run({},[{mpFull:'no'}]).physics.full,0)
assert.equal(run({},[{mpFull:'no'}]).periods.total,12)
assert.equal(run({},[],jobs.replace('Medical Physicist','Radiographer')).physics.full,0)
assert.equal(run({},[],jobs.replace('01-01','01-02')).physics.full,11)
assert.equal(run({award:'2024-01-01'}).physics.full,11)
assert.equal(run({submission:'2024-12-31'}).physics.full,11)
assert.equal(run({method:'work',country:'uk'}).physics.english,12)
assert.equal(run({method:'work',country:'ca'}).physics.english,0)
const double=jobs+'\n'+jobs.replace('Patient','Clinical')
assert.equal(run({},[],double).physics.full,12)
assert.equal(run({},[],double).physics.timeline[1].overlap,29)
assert.equal(run({},[],double.replace('outside Australia','in Australia')).physics.full,0)
const thresholds={ielts:[[7,7,7,7],[7,7,7,7]],pte:[[65,65,65,65],[58,59,69,76]],toefl:[[24,24,27,23],[22,22,26,24]],c1:[[185,185,185,185],[175,179,193,194]]}
for(const [method,bands] of Object.entries(thresholds))for(const [epoch,scores] of bands.entries()){
 const v={method,sittings:'one',taken:epoch?'2025-11-01':'2025-10-30'}
 scores.forEach((n,i)=>v[method+i]=String(n))
 assert.doesNotMatch(check(v),/未达到表一/)
 for(const [i,n] of scores.entries())assert.match(check({...v,[method+i]:String(n-1)}),/未达到表一/)
 const pair={...v,sittings:'pair',takenB:epoch?'2025-12-01':'2025-10-30',taken:epoch?v.taken:'2025-01-01'}
 scores.forEach((n,i)=>pair[method+i+'B']=String(n))
 if(!epoch)assert.match(check(pair),/六个月/)
 if(method==='c1')assert.match(check(pair),/仅列单场/)
 if(method==='pte')assert.match(check({...pair,pte3:'58',pte3B:'58'}),/附录 A/)
 if(method!=='c1')assert.match(check({...pair,[method+1]:'1'}),/合并底线/)
 assert.match(check({...v,taken:'2025-10-31'}),/政策空档/)
 assert.match(check({...v,taken:'2023-01-01'}),/两年有效期/)
}
assert.match(check({stage:'appeal',negative:'2025-10-08'}),/十二周/)
assert.doesNotMatch(check({stage:'appeal',negative:'2025-10-09'}),/十二周/)
assert.match(check({stage:'renew',original:'2022-12-31'}),/三年窗口/)
if(process.argv[2]){
 const dir=process.argv[2]
 assert.match(readFileSync(dir+'/org/ACPSEM-3.html','utf8'),/Medical Physicist\*/)
 writeFileSync(dir+'/RewardSchool-ACPSEM.csv',['combination,route,months',...cases.map(([title,id,n])=>[title.replace('\n',' + '),id||'review',id?n:''].join(',')),'exam,period,listening,reading,writing,speaking',...Object.entries(thresholds).flatMap(([id,rows])=>rows.map((scores,i)=>[id,i?'from 2025-11-01':'through 2025-10-30',...scores].join(',')))].join('\n'))
}
console.log('ACPSEM 234914 six routes, 8 score tables, clinical duties, daily overlaps and three itemised comparisons passed')
