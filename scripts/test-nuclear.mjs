import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate,rules} from '../pr/rules.js'
import {analyse,prepare,initialise} from '../pr/assessment-record.js'
import {buildFinder} from '../pr/search.js'
import {writeFileSync} from 'node:fs'
import {programs} from '../pr/imaging.js'
import {stabilise} from '../pr/structure.js'
import {nuclearPractice} from '../pr/nuclear.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const search=buildFinder(all,index)
const x=all.find(x=>x.codes['2013']==='251213')
assert.equal(x.name,'Nuclear Medicine Technologist')
const prefix='gate_ANZSNM_'
const profile=(v={})=>({authority:'ANZSNM',...Object.fromEntries(Object.entries({register:'au',route:'overseas',submission:'2026-01-01',award:'2020-01-01',recency:'hours',divisions:'N',reference:'2026-01-01',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[0]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
const save=(file,v)=>{if(process.argv[2])writeFileSync(process.argv[2]+'/'+file,v)}
const study=['Academic Transcript','Bachelor of Nuclear Medicine Technology','Completion date: 2020-01-01','NUCM101 Radiopharmaceutical Science 6 credits PASS','NUCM102 Radiation Protection 6 credits PASS','NUCM103 Molecular Imaging 6 credits PASS','NUCM104 Dosimetry 6 credits FAIL','Clinical placement: 280 hours'].join('\n')
const jobs=['2018-01-01 - 2022-12-31 Nuclear Medicine Technologist in Australia paid 35 hours per week','Prepared radiopharmaceuticals; in vitro labelling; PET isotopes; hot lab quality control','2023-01-01 - 2024-12-31 Nuclear Medicine Technologist in Australia paid 35 hours per week','PET camera quality control; PET scanner 18 months; PET scans','Total practice hours: 300','2025-01-01 - 2025-12-31 Nuclear Medicine Technologist in Australia paid 22 hours per week','Iodine 131 therapy','Total practice hours: 150'].join('\n')
save('demo-nuclear-study.txt',study)
save('demo-nuclear-jobs.txt',jobs)
const parsed=prepare(study,jobs)
const base={nmDivision:'N',relevant:'yes',proof:'yes',practiceProof:'yes',nmEvidence:'yes'}
const run=(v={},mods=[],body=jobs,doc=study)=>analyse(x,profile(v),body===jobs&&doc===study?parsed:prepare(doc,body),{asOf:'2026-06',decisions:[0,1,2].map(i=>({...base,...mods[i]}))})
const first=run()
const {nuclear:r,practice}=first
assert.deepEqual(search(study+'\n'+jobs,true).map(m=>m.row.name),[x.name])
assert(search(jobs+'\nPet Groomer',true).some(m=>m.row.name==='Pet Groomer'))
assert.equal(r.timeline.length,72)
assert.deepEqual(r.courses.map(v=>v.candidate),[true,true,true,false])
assert.deepEqual(r.topics.map(v=>v.work.map(t=>t.source)),[[1],[1],[1],[1],[2],[2],[2],[3]])
assert.equal(r.placements[0].hours,280)
assert.equal(practice.met,true)
assert.equal(practice.checks[0].count,450)
assert.deepEqual(r.rows.map(v=>v.days),[0,731,365])
assert.equal(r.inputs.gate_ANZSNM_award,'2020-01-01')
assert.equal(stabilise(study+'\n'+jobs,[study,jobs],[]).local,2)
for(const [i,m] of r.timeline.entries())assert.deepEqual(m,{month:new Date(Date.UTC(2020,i,1)).toISOString().slice(0,7),job:i<36?1:i<60?2:3,sources:[i<36?1:i<60?2:3],region:'au'})

const csv=['path,mode,replays']
assert.equal(Object.keys(programs('N',false)).length,8)
for(const v of [...Object.keys(programs('N',false)).map(program=>({route:'local',program,award:'2026-01-01'})),...['exam','equiv','nz','other'].map(basis=>({route:'overseas',basis}))]){
 const replay=()=>{const p=profile(v),{nuclear,practice}=run(v);return {nuclear,practice,rules:evaluate(x,p,evidence,{nuclear})}}
 const a=replay()
 assert.deepEqual(replay(),a);assert.deepEqual(replay(),a)
 csv.push([v.program||v.basis,v.route,3].join(','))
}
assert.doesNotMatch(check({route:'local'}),/推荐信|推荐人类型|表 D/)
assert.match(check({register:'nz',migration:'yes'}),/不能单凭/)
assert.match(check({window:'yes',until:'2025-12-31'}),/未覆盖/)
assert.match(check({routeRef:'self',referee:'employer'}),/身份不符/)
assert.match(check({routeRef:'recent',referee:'placement'}),/表 F 未列/)
assert.match(check({degrees:'3'}),/额外资格/)
assert.match(check({basis:'exam'}),/指定考试或评估/)
assert.match(check({missing:'yes'}),/缺件能否接受/)
assert.match(check({translate:'yes'}),/认证英文译本/)
assert.match(check({ref:'1'}),/尚差 1份/)
assert.equal(run({award:'2020-01-02'}).nuclear.timeline.length,71)
assert.equal(run({submission:'2025-12-01'}).nuclear.timeline.length,71)
assert.equal(run({},[{}, {}, {nmDivision:'D'}]).nuclear.timeline.length,60)
assert.equal(run({},[{}, {}, {proof:'no'}]).practice.met,true)
assert.equal(run({},[{}, {}, {proof:'no'}]).nuclear.timeline.length,60)
assert.equal(run({},[{}, {}, {practiceProof:'no'}]).practice.checks[0].count,300)
assert.equal(run({},[{}, {}, {actualPractice:'149.99'}]).practice.checks[0].gap,0.01)
assert.equal(run({},[{}, {}, {actualPractice:'149.99'}]).practice.met,false)
assert.equal(run({},[],jobs.replace('Iodine 131','No Iodine 131')).nuclear.topics[7].work.length,0)
assert.equal(run({},[],jobs.replace('2025-01-01','2024-12-31')).practice.checks[0].count,0)
assert.equal(run({},[],jobs.replace('2023-01-01','2022-12-31')).practice.checks[0].count,150)
assert.equal(run({},[],jobs.replace('2025-12-31','2026-01-01')).practice.checks[0].count,300)
assert.equal(run({},[],jobs.replace('Total practice hours: 300','')).practice.checks[0].count,150)
const grad=award=>nuclearPractice(profile({award,recency:'graduate',approved:'yes'}),[])
assert.equal(grad('2024-01-01').met,true)
assert.equal(grad('2023-12-31').met,false)
assert.equal(grad('2026-01-02').met,false)
assert.equal(run({last:'2016-01-01'}).practice.met,false)
assert.match(run({last:'2016-01-01'}).practice.issues.join(),/十年/)
assert.match(run({last:'2022-12-31'}).practice.issues.join(),/超过三年/)
assert.equal(run({last:'2023-01-01'}).practice.issues.length,0)
const multi=(n,split,other='450')=>nuclearPractice(profile({divisions:'N+D+T'}),['N','D','T'].map((nmDivision,i)=>({...base,nmDivision,nmSplit:split,actualPractice:i===1?other:'450',startDay:(2023+n*i)+'-01-01',endDay:(2023+n*i)+'-12-31'})))
assert.deepEqual(multi(1).checks.map(c=>c.count),[450,450,450])
assert.equal(multi(1).met,true)
assert.equal(multi(1,'','449').met,false)
assert.equal(multi(0).met,false)
assert.equal(multi(0,'yes').met,true)
assert.deepEqual(multi(0).checks.map(c=>c.count),[0,0,0])
save('RewardSchool-ANZSNM.csv','\ufeff'+csv.join('\r\n'))
console.log('ANZSNM · 8 programs and 4 overseas bases ×3, 8 skills, 72 individual months, 3 divisions and date boundaries passed')

assert.equal(run({},[],jobs,study.replaceAll('Nuclear Medicine','Biology')).nuclear.inputs.gate_ANZSNM_award,undefined)
assert.match(run({intern:'no'}).nuclear.issues.join(),/实习申报/)
assert.equal(run({},[],jobs,study.replace('placement:','placement: expected')).nuclear.placements[0].hours,null)
assert.equal(run({},[],jobs.replace('PET scanner 18 months','PET scanner')).nuclear.topics[5].work.length,0)
assert.equal(run({},[],jobs.replace('PET scans','PET scanner')).nuclear.topics[6].work.length,0)
assert.equal(run({},[],jobs.replace('PET scans','PET scans')).nuclear.topics[6].work[0].line,'PET scans')
const student=run({},[],jobs.replace('Iodine 131 therapy','Student placement'),study)
assert.equal(student.nuclear.timeline.length,60)
assert.equal(student.practice.checks[0].count,300)
const separate=run({divisions:'N+D'},[{},{},{nmDivision:'D',relevant:'no'}])
assert.deepEqual(separate.practice.checks.map(c=>c.count),[300,150])
assert.equal(separate.nuclear.timeline.length,60)
if(process.argv[2]){
 const {readFileSync}=await import('node:fs')
 const {createHash}=await import('node:crypto')
 const {sources}=await import('../pr/nuclear.js')
 const digests=['dd819cf8d259f25f47e950fb5508c3a21233428f5df5e85b1fa955a6ac2472de','99a4f8030c50bbb9fc064278d08dbebe3205636b3c75439f49cbb8437572c121','332e48605af2bd126e9465711462016466c8f631354feb3a184b22fc859ddcda','f1b20d4e2db118951321e177a63f3201e16ea360a776eaf75c9f52741b101116']
 for(const [i,d] of digests.entries()){
  const bytes=readFileSync(process.argv[2]+'/org/ANZSNM'+(i?'-'+i+'.pdf':'.html'))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),d,sources[i])
 }
 console.log('ANZSNM · official application, migration guide, requirements and recency snapshots verified')
}
