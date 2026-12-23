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
import {portfolio} from '../pr/aopa.js'
import {indicators,sources} from '../pr/aopa-data.js'
import {createHash} from 'node:crypto'
import {stabilise} from '../pr/structure.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const search=buildFinder(all,index)
const x=all.find(x=>x.codes['2013']==='251912')
assert.deepEqual(x.authorities,['AOPA'])
const prefix='gate_AOPA_'
const profile=({english='',other='',...v}={})=>({authority:'AOPA',english,other,confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries({timing:'no',route:'intl',stage:'portfolio',edition:'2014',submission:'2026-01-01',award:'2021-01-01',applied:'2026-01-01',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[0]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
const save=(file,v)=>{if(process.argv[2])writeFileSync(process.argv[2]+'/'+file,v)}



const study=['Academic Transcript','Bachelor of Prosthetics and Orthotics','Completion date: 2021-01-01',...['Lower Limb Prosthetics','Spinal Orthotics','Gait Analysis','Human Anatomy','Socket Design','Casting','Rehabilitation','Clinical Practice','Prosthetic Fitting'].map((t,i)=>'ORTH'+(101+i)+' '+t+' 6 credits '+(i===8?'FAIL':'PASS'))].join('\n')
const jobs=['2021-01-02 - 2022-12-31 Orthotist outside Australia paid 12 hours per week','Spinal orthotics and casting','Total practice hours: 750','2023-07-01 - 2025-12-31 Prosthetist in Australia paid 35 hours per week','Socket design and fitting','Total practice hours: 3,500'].join('\n')
const english='IELTS Academic\nTest Date: 2024-01-01\nWriting: 7\nListening: 7\nSpeaking: 7\nReading: 7\nOverall Band Score: 7'
const indexFor=year=>Array.from({length:8},(_,i)=>'AOPA '+year+' E'+(i+1)+' | '+(i?'doc':'video')+' | '+indicators[year].filter((_,j)=>j%8===i).map(([code])=>code).join(',')).join('\n')
const matrix=indexFor(2014)
const docs=[study,jobs,english,matrix]
for(const [name,text] of Object.entries({study,jobs,english,matrix}))save('demo-aopa-'+name+'.txt',text)
const draft=stabilise(docs.join('\n'),docs,[])
const read=key=>draft.values.filter(v=>v.key===key).map(v=>v.text).join(['study','duties'].includes(key)?'\n':' · ')
const base={opProof:'yes',opRole:'clinical',relevant:'yes',proof:'yes'}
const run=(v={},mods=[],body=jobs,doc=study)=>analyse(x,profile({english:read('english'),other:read('other'),...v}),prepare(doc,body),{asOf:'2026-11',decisions:[0,1].map(i=>({...base,...mods[i]}))})
const report=run(),r=report.aopa



assert.equal(draft.local,4)
assert.deepEqual(search(study+'\n'+jobs,true).map(v=>v.row.name),[x.name])
for(const title of ['Dental Prosthetist','Metal Casting Trades Worker','Clinical Psychologist','Human Resource Adviser'])assert(search(study+'\n'+title,true).some(v=>v.row.name===title),title)
assert(!search('Dental Prosthetist',true).some(v=>v.row.name===x.name))
for(let i=0;i<3;i++)assert.deepEqual(run({},[],read('duties'),read('study')).aopa,r)
assert.deepEqual(r.timeline,[{from:'2021-01-02',to:'2022-12-31',days:729,ids:[1]},{from:'2023-01-01',to:'2023-06-30',days:181,ids:[]},{from:'2023-07-01',to:'2025-12-31',days:915,ids:[2]}])
assert.deepEqual([r.need,r.total,r.days,report.periods.total,r.inputs.gate_AOPA_experience],[1000,4250,1644,30,'more'])
assert.equal(r.inputs.gate_AOPA_ieltsTotal,'7')
assert.equal(r.inputs.gate_AOPA_matrix,matrix)
assert.deepEqual(r.subjects.map(v=>v.codes),Array.from({length:8},(_,i)=>['ORTH'+(101+i)]))
assert.equal(r.courses.at(-1).include,false)
assert.equal(r.inputs.gate_AOPA_gapStart,'2023-01-01')
assert.equal(r.inputs.gate_AOPA_gapEnd,'2023-06-30')
for(const [year,counts] of [[2014,[[8,4,2],[3,1,8,6,3],[3,2],[3,4,2],[2,4,3],[5,5]]],[2026,[[5,4,6,3],[6,4,2],[5,5,5],[3,3,4,2],[4,3]]]]){
 const codes=counts.flatMap((group,i)=>group.flatMap((n,j)=>Array.from({length:n},(_,m)=>[i+1,j+1,m+1].join('.'))))
 const src=indexFor(year)
 assert.deepEqual(indicators[year].map(v=>v[0]),codes)
 for(let i=0;i<3;i++){
  const m=portfolio(src,year)
  assert.deepEqual(m.issues,[])
  assert.deepEqual(m.map.map(v=>[v.code,v.ids]),codes.map((id,n)=>[id,[String(1+n%8)]]))
 }
 assert.match(portfolio(src.replace('video','doc'),year).issues.join(' '),/录像/)
 assert.match(portfolio(src.replace('E1','E2'),year).issues.join(' '),/重复/)
 assert.match(portfolio(src.replace('1.1.1','8.1.1'),year).issues.join(' '),/本版以外/)
 assert.equal(portfolio(src,4040-year).rows.length,0)
 assert.match(portfolio(src.replace('1.1.1,',''),year).issues.join(' '),/1\.1\.1/)
}
const unpaid=run({},[{}, {paid:'no',opRole:'other',relevant:'no'}])
assert.deepEqual([unpaid.aopa.total,unpaid.aopa.paid,unpaid.periods.total],[4250,750,0])
assert.equal(run({},[],jobs.replace('Prosthetist','Dental Prosthetist')).periods.total,0)
assert.equal(run({},[],jobs.replace('Prosthetist','Student Prosthetist')).periods.total,0)
assert(!run({},[{opProof:''}]).aopa.inputs.gate_AOPA_hours)
assert(!run({},[{opActual:'99999'}]).aopa.inputs.gate_AOPA_hours)
assert(!run({award:'2019-12-31'},[],jobs.replace('2021-01-02','2020-12-31')).aopa.inputs.gate_AOPA_hours)
const overlap=jobs.replace('2023-07-01','2022-12-01')
assert.equal(run({},[],overlap).aopa.total,0)
assert.equal(run({},[{opDistinct:'yes',region:'au'},{opDistinct:'yes'}],overlap).aopa.total,4250)
assert.match(run({hours:'4249'}).aopa.issues.join(' '),/不一致/)
assert.equal(run({award:'2023-01-01'}).aopa.need,600)
assert.equal(run({award:'2022-01-01'}).aopa.need,800)
assert.equal(run({award:'2024-01-01'}).aopa.need,0)
assert.equal(run({award:'2023-09-01'}).aopa.need,null)
const documents={fee:'yes',annualHours:'yes',identity:'yes',declarations:'ready',documents:'yes',translations:'yes',appeal:'no'}
const au={...documents,route:'au',program:'latrobe',cohort:'full',migrationAU:'yes',award:'2024-01-01'}
assert.equal(check(au),'')
const first={...documents,migration:'yes',dual:'yes',aqf:'7',recognition:'yes',cv:'yes',refs:'2',registration:'mixed',licences:'yes',legal:'yes',history:'yes',hours:'1000',experience:'more',stream:'none',stage:'first',language:'degree',country:'ie',medium:'yes'}
assert.equal(check(first),'')
assert.equal(check({...first,award:'2023-01-01',hours:'600'}),'')
assert.equal(check({...first,award:'2022-01-01',hours:'800'}),'')
for(const [v,re] of [[{hours:'999'},/尚差 1小时/],[{award:'2023-01-01',hours:'599'},/尚差 1小时/],[{experience:'equal'},/正好两年/],[{gapStart:'2023-01-01',gapEnd:'2025-12-31'},/边界/],[{gapStart:'2022-12-31',gapEnd:'2025-12-31'},/超过近期/],[{experience:'less',gapStart:'2023-12-31',gapEnd:'2025-12-31'},/超过近期/],[{refs:'1'},/推荐人/],[{aqf:'6'},/尚差/],[{country:'pending'},/其他地区/],[{licences:'no'},/无条件/],[{legal:'no'},/法律声明/],[{dual:'no'},/假肢/],[{stage:'missing',notice:'2026-01-01',reply:'2026-02-01'},/超过 30/],[{appeal:'yes',refused:'2026-01-01',appealDay:'2026-01-09'},/超过 7/]])assert.match(check({...first,...v}),re)
const cp={...first,hours:'0',stream:'a',cpdStart:'2024-01-01',cpdEnd:'2025-12-31',required:'90',earned:'90',annual:'30',audit:'yes'}
assert.equal(check(cp),'')
assert.match(check({...cp,cpdEnd:'2026-01-01'}),/24 个月/)
const mentored={...cp,stream:'b',required:'150',earned:'150',annual:'50',mentorYears:'5',mentor:'yes',cpdStart:'2023-01-01',cpdEnd:'2026-01-01'}
assert.equal(check(mentored),'')
assert.match(check({...mentored,mentorYears:'4'}),/导师/)
assert.match(check({...mentored,annual:'49'}),/年度 CPD/)
assert.match(check({...mentored,cpdEnd:'2027-01-02'}),/36 个月/)
const pte={...first,language:'pte',sittings:'one',test:'yes',taken:'2024-01-01',pte0:'65',pte1:'65',pte2:'65',pte3:'65',pteTotal:'65'}
assert.equal(check(pte),'')
for(const name of ['pte0','pte1','pte2','pte3','pteTotal'])assert.match(check({...pte,[name]:'64'}),/尚差/)
assert.match(check({...pte,taken:'2023-12-31'}),/超过两年/)
assert.match(check({...pte,sittings:'osr'}),/仅限雅思/)
const ielts={...pte,language:'ielts',ielts0:'7',ielts1:'7',ielts2:'7',ielts3:'7',ieltsTotal:'7'}
assert.equal(check(ielts),'')
const pair={...ielts,sittings:'pair',takenB:'2024-07-01',ielts0:'6.5',ielts0B:'7',ielts1B:'6.5',ielts2B:'7',ielts3B:'7',ieltsTotalB:'7'}
assert.equal(check(pair),'')
assert.match(check({...pair,ielts0:'6'}),/底线/)
assert.match(check({...pair,takenB:'2024-07-02'}),/六个月/)
assert.match(check({...pair,ielts0B:'6.5'}),/听力 尚差/)
const stage={...first,stage:'portfolio',invited:'yes',invitation:'2026-01-01',sent:'2026-04-23',extension:'none',version:'yes',authentic:'yes',privacy:'yes',video:'yes',list:'yes',copies:'yes',matrix}
assert.equal(check(stage),'')
assert.equal(check({...stage,edition:'2026',matrix:indexFor(2026)}),'')
assert.match(check({...stage,sent:'2026-04-24'}),/112 天/)
assert.match(check({...stage,extension:'month',approved:'2026-05-24'}),/委员会批准/)
assert.match(check({...stage,stage:'resubmit'}),/未满足指标/)


const hashes={
 "0": "6cbed1c7ec59d1eac6c34e78a701f0cbac23c97c64c5881f4384fc2cf8bfa552",
 "1": "120c0e06af1b7f6d53c15fceb923fd0d6e151b53ba72e078adf3df1150ff6183",
 "2": "bb5100e1f646f5cc6ef9262c306ba4538aa4eebdce0548baf626df2a33964f91",
 "3": "e49594e60c1c8332e8ce809eaa5c3f8b6001e1758df89a6792f6486a1c6e23c7",
 "5": "7d8c249648215e8c75a92c0575a5cf86d4c2e28de12b5de206395efa878c2388",
 "6": "c91bc500db3a6b2383b08c4c9f98188728dd40a37c31bfe3fddd823c6c2bf86f",
 "7": "b9993e378ade250951b9f74e898bb89865b7ee0f0eaac422bc4713cce428a2b2",
 "8": "02e77e570c85aedd77b63e7b4f7253bc3120f11cb0bcaad07e4fe98f440ad40e",
 "9": "41e9caa61e08b5c47c0b5d20bf28a68423c5c6e913b7aafb97af3aec9c6c668f",
 "10": "6974232df236b04d1f12aff111f4251060224749b823cb7ce7db1a806c37d709",
 "11": "4eb8f12c6df6803b08bc230901a0107b867bbd3f50d0e6a18213a68175dee9a6",
 "12": "b9993e378ade250951b9f74e898bb89865b7ee0f0eaac422bc4713cce428a2b2",
 "13": "8c54afd2a6797a028d645b8611d8fa391d3dc1158c6e73ec563d0d2eaa487e9d",
 "14": "f44618b04bf3530ddbd343735bce2cc951968565db581e467f3831ce06c20883",
 "15": "aaaf04c5566314eed46579db09176704302b41e010c718ecc43346c78b1113ea",
 "16": "920844061697a875700576bdcb94397a3c688bde17b9d1b54647aef4ab1ee58e",
 "17": "1bb9ecd1289b7bda727ace5e630957378229593d090dd2e7348d29f75e6a00de",
 "18": "498d0f39f5ef44fa68213b78f62a1401386f1c3436fb891fb34b380daaa72a78",
 "19": "e5a17b13ce8f8e088a52070ea415729fec073cf50e1f2f0a11d5e6e0481f62f7",
 "20": "b8f52ff899f445abc7b08beb9f09d7e96183d28696f20ac206a18d3addae4ce0",
 "21": "eab43cf7471e1f5d92976934878a500efd569bb4b90fba53686147b30d4f189d"
}
for(const id of Object.keys(hashes))assert.equal(new URL(sources[id]).host,'www.aopa.org.au')
for(const url of rule.links)assert.equal(new URL(url).protocol,'https:')
if(process.argv[2]){
 for(const [i,h] of Object.entries(hashes)){
  const data=readFileSync(process.argv[2]+'/org/AOPA-'+i+([0,1,2,3,13,14,15].includes(+i)?'.html':'.pdf'))
  assert.equal(createHash('sha256').update(data).digest('hex'),h)
 }
 save('RewardSchool-AOPA.csv',['edition,code,topic,source',...Object.entries(indicators).flatMap(([yr,list])=>list.map(([code,name])=>[yr,code,name,sources[yr==='2014'?5:10]].join(',')))].join('\n'))
}
console.log('AOPA 251912 · 68 + 64 versioned indicators, 8 areas, evidence index, ROP hours and CPD, 3 replays passed')


assert.match(check({...first,country:'za'}),/南非/)
assert.match(check({...au,cohort:'pending'}),/临时认可/)
assert.deepEqual(r.annual.map(v=>v.hours),Array(5).fill(null))
const separate=run({},[],jobs.replace('2021-01-02','2022-01-01').replace('2023-07-01','2025-01-01').replace('750','199')).aopa
assert.deepEqual(separate.annual.map(v=>[v.hours,v.short]),[[3500,0],[0,200],[0,200],[199,1],[0,200]])
const ext=run({language:'ielts',sittings:'one',taken:'2023-12-30',begin:'2022-01-01',end:'2025-12-31'},[{opEnglish:'yes',opCountry:'ca'},{opEnglish:'yes',opCountry:'au'}]).aopa
assert.match(ext.issues.join(' '),/181 天/)
assert.equal(ext.inputs.gate_AOPA_begin,undefined)


const estimate=run({},[],jobs.replace('Total practice hours: 750','')).aopa
assert.equal(estimate.rows[0].estimate,Math.round(729*12/7*100)/100)
assert.equal(estimate.inputs.gate_AOPA_hours,undefined)
assert.equal(estimate.total,3500)
assert.equal(run({},[{opRole:'excluded'},{opRole:'excluded'}]).aopa.inputs.gate_AOPA_hours,'0')

