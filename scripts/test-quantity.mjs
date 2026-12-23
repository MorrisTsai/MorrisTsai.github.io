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
const x=all.find(x=>x.codes['2013']==='233213')
assert.deepEqual(x.authorities,['AIQS'])
const prefix='gate_AIQS_'
import {programs,units,hashes} from '../pr/quantity-data.js'
import {associations} from '../pr/quantity.js'
import {points} from '../pr/points.js'
const profile=({english='',qsPath='three',qsWork='',...v}={})=>({authority:'AIQS',qsPath,qsWork,english,confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries({timing:'no',submission:'2026-01-01',award:'2022-12-31',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[0]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
const study=['Academic Transcript','Bachelor of Quantity Surveying','Completion date: 2022-12-31',...['Construction Cost Estimating','Tendering Process','Contract Variations','Construction Technology','Feasibility Studies','Project Value Management','Strategic Planning'].map((t,i)=>'QSTY'+(101+i)+' '+t+' 6 credits '+(i===6?'FAIL':'PASS'))].join('\n')
const jobs=['2023-01-01 - 2023-12-31 Quantity Surveyor outside Australia paid 38 hours per week','Construction cost estimating, cost planning and bills of quantities','2024-01-01 - 2024-12-31 Quantity Surveyor in Australia paid 38 hours per week','Contract variations, feasibility studies and construction claims'].join('\n')
const english='IELTS General Training\nTest Date: 2025-08-07\nWriting: 6\nListening: 6\nSpeaking: 6\nReading: 6\nOverall Band Score: 6'
const docs=[study,jobs,english]
if(process.argv[2])for(const [i,n] of ['study','jobs','english'].entries())writeFileSync(process.argv[2]+'/demo-quantity-'+n+'.txt',docs[i])
const draft=stabilise(docs.join('\n'),docs,[])
const read=key=>draft.values.filter(v=>v.key===key).map(v=>v.text).join(['study','duties'].includes(key)?'\n':' · ')
const base={qsCost:'yes',qsFull:'yes',qsSupervisor:'degree',qsLetter:'yes',qsCopy:'yes',qsProof:'yes',qsVerified:'yes',relevant:'yes',proof:'yes'}
const run=(v={},mods=[],body=jobs,doc=study)=>analyse(x,profile({english:read('english'),...v}),prepare(doc,body),{asOf:'2026-11',decisions:[0,1].map(i=>({...base,...mods[i]}))})
const report=run(),r=report.quantity

assert.deepEqual([r.months,r.paid,report.periods.total,r.inputs.gate_AIQS_exam],[24,24,24,'general'])
const matches=search(study+'\n'+jobs,true).map(v=>v.row.name)
assert.equal(matches[0],x.name)
assert(matches.includes('Construction Estimator'))
for(const name of ['Retail Buyer','Insurance Investigator','Insurance Loss Adjuster']){
 assert(!matches.includes(name))
 assert(search(jobs+'\n'+name,true).some(v=>v.row.name===name))
}
for(const title of ['Quantity Surveyor','工程造價師','工料測量師','工料测量师'])assert.equal(search(title)[0].row.name,x.name)
for(let i=0;i<3;i++){
 const d=stabilise(docs.join('\n'),docs,[])
 assert.deepEqual(d,draft)
 const v=run({},[],read('duties'),read('study'))
 assert.deepEqual(v.quantity,r)
 assert.deepEqual(v.periods,report.periods)
}
assert.equal(programs.length,31)
assert.equal(units.length,31)
for(const [i,[label]] of units.entries())assert(run({},[],jobs.replace('Construction cost estimating, cost planning and bills of quantities',label)).quantity.matrix[i].matches.includes(1),label)
assert.equal(Object.keys(associations).length,11)
assert.deepEqual(r.subjects.map(v=>[v.credits,v.total]),Array(6).fill([6,36]))
assert.deepEqual(r.core,['design','procure','contract'])
assert.deepEqual(r.specialist,[10,21])
assert.deepEqual(r.matrix.filter(v=>v.verified.length).map(v=>[v.unit,v.verified]),[[3,[1]],[4,[1]],[6,[1]],[9,[2]],[10,[2]],[21,[2]]])
for(const [i,[state,school,title]] of programs.entries()){
 const doc=study.replace('Bachelor of Quantity Surveying',school+'\n'+title)
 const result=run({qsPath:i<27?'one':'three'},[],jobs,doc).quantity
 assert.deepEqual(run({qsPath:i<27?'one':'three'},[],jobs,doc.replace(school,school+'\n=== 文件分隔 ===')).quantity.found,[])
 assert.deepEqual(result.found,['q'+(i+1)],school+' '+title)
 assert.equal(result.inputs[prefix+(i<27?'course':'offshore')],'q'+(i+1))
 if(i>=27)assert(run({qsPath:'one'},[],jobs,doc).quantity.issues.some(s=>s.includes('境外授课')))
}
for(const [id,n] of Object.entries({one:12,two:24,three:24,four:12})){
 assert.match(check({qsPath:id,qsWork:String(n-1)}),/该途径合资格经验月数 尚差 1个月/)
 assert.doesNotMatch(check({qsPath:id,qsWork:String(n)}),/该途径合资格经验月数/)
 if(['one','two'].includes(id))assert.doesNotMatch(check({qsPath:id}),/英语证明/)
 else assert.match(check({qsPath:id}),/英语证明/)
}
const qual=run({qsPath:'qual'})
assert.deepEqual([qual.quantity.months,qual.periods.total],[0,0])
assert.equal(qual.quantity.inputs.qsWork,undefined)
assert.equal(run({},[{qsProof:''},{qsProof:''}]).quantity.inputs.qsWork,undefined)
assert.match(check({qsPath:'qual'}),/仅评学历不能/)
assert(points({qsPath:'qual',skillResult:'yes'}).gaps.some(v=>v.includes('仅评学历')))
for(const mod of [{qsCost:'no'},{qsFull:'no'},{qsSupervisor:'other'},{qsCopy:'no'},{qsLetter:'no'},{qsProof:''},{relevant:'no'}])assert.equal(run({},[mod]).quantity.months,12)
assert.equal(run({},[{proof:'no'}]).periods.total,12)
assert.equal(run({},[{qsSupervisor:'member'}]).quantity.months,24)
assert.deepEqual(run({},[{qsVerified:'no'},{qsVerified:'no'}]).quantity.core,[])
assert.deepEqual(run({},[{qsUnits:'3,4'},{qsUnits:'28,13,15'}]).quantity.specialist,[])
assert.deepEqual(run({},[{qsUnits:'3,4'},{qsUnits:'28,13,15'}]).quantity.core,['design'])
assert(run({},[{qsUnits:'0,32'}]).quantity.issues.some(v=>v.includes('编号')))
assert.equal(run({},[],jobs.replace('cost planning','not responsible for cost planning')).quantity.months,12)
assert.equal(run({qsPath:'four',joined:'2023-12-31'}).quantity.months,12)
assert.equal(run({qsPath:'four',joined:'2024-01-01'}).quantity.months,11)
assert.equal(run({award:'2023-01-01'}).quantity.months,23)
assert.equal(run({submission:'2024-12-31'}).quantity.months,23)
assert.equal(run({award:'2010-01-01'},[],jobs.replace('2023-01-01','2014-01-01')).quantity.months,108)
const duplicate=jobs.replaceAll('2023','2024')
assert.equal(run({},[],duplicate).quantity.months,0)
assert.equal(run({},[],duplicate.replace('outside Australia','in Australia')).quantity.months,12)
assert.equal(run({},[],jobs.replace('2024-01-01','2024-01-02')).quantity.timeline[1].days,1)
const timing={timing:'yes',issued:'2024-02-29',inviteDate:'2026-03-01'}
assert.match(check(timing),/超过两年/)
assert.match(check({qsPath:'four',joined:'2025-01-02'}),/不足十二个月/)
assert.match(check({qsPath:'four',until:'2025-12-31'}),/会籍已到期/)
assert.match(check({language:'passport',passportEnd:'2025-12-31'}),/护照已到期/)
assert.match(check({stage:'review',review:'2026-01-31',response:'2026-04-01'}),/两个月补件期/)
assert.match(check({stage:'appeal',letter:'2025-09-30'}),/超过三个月/)
assert.doesNotMatch(check({stage:'appeal',letter:'2025-10-01'}),/超过三个月/)
assert.match(check({stage:'reassess',letter:'2024-01-01',compliant:'2026-01-02'}),/完整材料超过两年/)
assert.match(check({certified:'2024-12-31'}),/文件核证已超过/)
assert.match(check({photo:'2025-12-03'}),/四周/)
assert.doesNotMatch(check({photo:'2025-12-04'}),/四周/)
assert.match(check({id0:'yes',id1:'no',id2:'no'}),/还缺 1 类/)
assert.doesNotMatch(check({id0:'yes',id1:'no',id2:'yes'}),/类核证身份证明/)
const bands={ielts:[[6,6,6,6],[6,6,6,6]],general:[[6,6,6,6],[6,6,6,6]],pte:[[50,50,50,50],[47,48,51,54]],toefl:[[12,13,21,21],[16,16,19,19]],oet:[[350,350,350,350],[290,310,290,330]],c1:[[169,169,169,169],[163,163,170,179]],met:[null,[56,55,57,48]],celpip:[null,[7,7,7,7]],lc:[null,[57,60,64,70]]}
for(const [exam,tables] of Object.entries(bands))for(const [i,values] of tables.entries()){
 const v={qsWork:'24',language:'test',exam,taken:i?'2025-08-07':'2025-08-06'}
 if(!values){assert.match(check(v),/未列入该考试日/);continue}
 values.forEach((n,j)=>v[exam+j]=String(n))
 assert.doesNotMatch(check(v),/尚差/)
 for(const [j,n] of values.entries())assert.match(check({...v,[exam+j]:String(n-(exam==='oet'?10:1))}),/尚差/)
}
assert.match(check({language:'test',exam:'toefl',taken:'2024-05-04'}),/不在内政部接受期/)
assert.match(check({language:'test',exam:'c1',taken:'2023-12-31'}),/已超过两年/)
assert(run({english:read('english')+' · '+read('english')}).quantity.issues.some(s=>s.includes('跨场')))
if(process.argv[2]){
 const dir=process.argv[2]
 hashes.forEach((digest,i)=>assert.equal(createHash('sha256').update(readFileSync(dir+'/org/AIQS-'+i+([4,5].includes(i)?'.pdf':'.html'))).digest('hex'),digest))
 writeFileSync(dir+'/RewardSchool-AIQS.csv',['unit,name,area,page,course,evidence,verified',...r.matrix.map(v=>[v.unit,v.name,v.area,v.page,v.courses.map(x=>x[1]).join('/'),v.matches.join('/'),v.verified.join('/')].map(t=>JSON.stringify(t)).join(','))].join('\n'))
}
console.log('AIQS 233213 · five routes, 31 programs, 31 units, 9 exams, year limits and three item replays passed')
