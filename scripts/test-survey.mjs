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
const x=all.find(x=>x.codes['2013']==='232212')
assert.deepEqual(x.authorities,['ISNSW'])
const prefix='gate_ISNSW_'
import {programs,units,hashes} from '../pr/survey-data.js'
import {cpdLedger,surveyArea} from '../pr/survey.js'
const profile=({english='',other='',...v}={})=>({authority:'ISNSW',english,other,confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries({timing:'no',submission:'2026-01-01',award:'2022-12-31',stage:'new',path:'b',cpdRoute:'log',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[0]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
const study=['Academic Transcript','Bachelor of Surveying (Honours)','Four-year full-time','Completion date: 2022-12-31',...['Linear Algebra','Physics','Cadastral Surveying','GNSS Signals','Photogrammetry','Hydrographic Data Acquisition','Political Science','Professional Ethics','Industry Placement','Research Project','Statistics'].map((t,i)=>'SURV'+(101+i)+' '+t+' 6 credits '+(i===10?'FAIL':'PASS'))].join('\n')
const jobs=['2023-01-01 - 2023-12-31 Hydrographic Surveyor outside Australia paid 38 hours per week','Hydrographic data acquisition and GNSS positioning','2024-01-01 - 2024-12-31 Hydrographic Surveyor in Australia paid 38 hours per week','Bathymetric surveys and multibeam echo sounders'].join('\n')
const english='PTE Academic\nTest Date: 2025-08-07\nWriting: 51\nListening: 47\nSpeaking: 54\nReading: 48\nOverall Score: 51'
const log=['CPD 2024-01-01 | Association | 12 | GNSS workshop | Verified receivers | Y','CPD 15/04/2025 | Institute | 8 | Survey safety | Improved field controls | Yes','CPD 2025-04-15 | Institute | 8 | Survey safety | Improved field controls | Y','CPD 2025-08-15 | Vendor | 5 | Product demo | Product overview | Y','CPD 2025-10-31 | College | 3 | Field methods | Applied procedures | N'].join('\n')
const docs=[study,jobs,english,log]
if(process.argv[2])for(const [i,n] of ['study','jobs','english','cpd'].entries())writeFileSync(process.argv[2]+'/demo-survey-'+n+'.txt',docs[i])
const draft=stabilise(docs.join('\n'),docs,[])
const read=(key,d=draft)=>d.values.filter(v=>v.key===key).map(v=>v.text).join(['study','duties'].includes(key)?'\n':' · ')
const base={svRole:'hydro',svField:'yes',svMode:'full',svEvidence:'letter',svProof:'yes',relevant:'yes',proof:'yes'}
const run=(v={},mods=[],body=jobs,doc=study,courses=[])=>analyse(x,profile({english:read('english'),other:read('other'),...v}),prepare(doc,body),{asOf:'2026-11',courses,decisions:[0,1].map(i=>({...base,...mods[i]}))})
const report=run(),r=report.survey

assert.deepEqual([r.months,r.paid,report.periods.total,r.inputs.gate_ISNSW_current,r.inputs.gate_ISNSW_science,r.inputs.gate_ISNSW_spatial,r.cpd.total],[24,24,24,'PTE','20','40',20])
const matches=search(study+'\n'+jobs,true).map(v=>v.row.name)
assert.equal(matches[0],x.name)
assert(matches.includes('Other Spatial Scientist'))
for(const name of ['Retail Buyer','Market Research Analyst','Life Science Technician','Quantity Surveyor']){
 assert(!matches.includes(name))
 assert(search(jobs+'\n'+name,true).some(v=>v.row.name===name),name)
}
for(const name of ['土地測量師','Cadastral Surveyor','Land Surveyor','Hydrographic Surveyor'])assert.equal(search(name)[0].row.name,x.name)
for(const name of ['水文测量师','水文測量師'])assert.deepEqual(search(name).slice(0,2).map(v=>v.row.name),['Hydrographer','Surveyor'])
const hydro={path:'c',category:'other'}
for(let i=0;i<3;i++){
 const d=stabilise(docs.join('\n'),docs,[])
 assert.deepEqual(d,draft)
 for(const v of [{},{path:'a'},hydro]){
  const fresh=run({...v,english:read('english',d),other:read('other',d)},[],read('duties',d),read('study',d))
  const expected=run(v)
  assert.deepEqual(fresh.survey,expected.survey)
  assert.deepEqual(fresh.periods,expected.periods)
 }
}
assert.equal(units.length,147)
assert.equal(new Set(units.map(v=>v[1])).size,147)
assert.equal(units.find(v=>v[0]===209)[1],'E6.1c')
const sea=run(hydro).survey
assert.equal(sea.matrix.length,147)
assert.equal(sea.inputs.gate_ISNSW_marine,'24')
assert.deepEqual(sea.matrix.filter(v=>v.candidates.length).map(v=>[v.code,v.candidates]),[['B1.1b',[1]],['H1.2a',[4]],['H6.1a',[6]]])
assert(!sea.matrix.some(v=>v.verified.length))
assert.equal(run({...hydro,category:'a'}).survey.matrix.length,0)
const verified=study.replace('Linear Algebra','Geometry')
const override=run(hydro,[],jobs,verified,[{svMap:'B1.1a, B1.1b',svVerified:'yes'}]).survey
assert.deepEqual(override.matrix.filter(v=>v.verified.length).map(v=>v.code),['B1.1a','B1.1b'])
assert(run(hydro,[],jobs,study,[{svMap:'H6.1c',svVerified:'yes'}]).survey.issues.some(v=>v.includes('未知水文编号')))
assert(!run(hydro,[],jobs,study,[{status:'excluded',svVerified:'yes'}]).survey.matrix.some(v=>v.verified.length))
const allTopics=['Academic Transcript','Bachelor of Hydrography',...units.map((v,i)=>'HYDR'+(200+i)+' '+v[4]+' 6 credits PASS')].join('\n')
const matrix=run(hydro,[],jobs,allTopics,units.map(([row,id])=>({svMap:id,svVerified:'yes'}))).survey.matrix
for(const [i,v] of matrix.entries()){
 assert.deepEqual(v.verified,[i+1],v.code)
 assert(v.candidates.includes(i+1),v.code+' '+v.title)
}
assert.equal(programs.length,8)
for(const [i,[school,title]] of programs.entries()){
 const value=run({path:'a'},[],jobs,study.replace('Bachelor of Surveying (Honours)',school+'\n'+title)).survey
 assert.deepEqual(run({path:'a'},[],jobs,study.replace('Bachelor of Surveying (Honours)',school+'\n=== 文件分隔 ===\n'+title)).survey.found,[])
 assert.deepEqual(value.found,['p'+(i+1)])
 assert.equal(value.inputs.gate_ISNSW_program,'p'+(i+1))
 if(i===7)assert(value.issues.some(v=>v.includes('GEOM90041')))
}
assert.equal(r.subjects[0].total,60)
assert.deepEqual(r.subjects[0].content.map(v=>v.credits),[12,24,6,6,6,6,0,0])
assert.equal(run({},[],jobs,'Partial transcript\n'+study).survey.inputs.gate_ISNSW_science,undefined)
assert.equal(run({},[],jobs,study.replace('Linear Algebra','Ambiguous Module')).survey.inputs.gate_ISNSW_science,undefined)
assert.equal(run({},[],jobs,study.replace('Linear Algebra','Ambiguous Module'),[{svArea:'science'}]).survey.inputs.gate_ISNSW_science,'20')
assert.equal(surveyArea('Quantity Surveying'),'other')
assert.match(check({science:'19',spatial:'39'}),/低于约 20%/)
assert.match(check({science:'19',spatial:'39'}),/低于约 40%/)
assert.match(check({science:'65',spatial:'40'}),/超过 100%/)
assert.doesNotMatch(check({path:'a',science:'19',spatial:'39'}),/低于约/)
assert.equal(run({path:'c'},[{svField:'no'}]).survey.months,12)
for(const v of [{svMode:''},{svProof:'no'},{svEvidence:'stat'},{relevant:'no'},{svRole:'other'}])assert.equal(run(hydro,[v]).survey.months,12)
for(const svExtra of ['licence','tax','client','invoice','project'])assert.equal(run(hydro,[{svEvidence:'stat',svExtra}]).survey.months,24)
for(const name of ['Quantity Surveyor','Building Surveyor','Surveying Technician','Cartographic Associate'])assert.equal(run(hydro,[],jobs.replace('Hydrographic Surveyor',name)).survey.months,12)
const part=run(hydro,[{svMode:'part',svBase:'38',hours:'19'}]).survey
assert.deepEqual([part.months,part.fte,part.hydro,part.paid],[24,18,18,12])
assert(part.issues.some(v=>v.includes('另核')))
const same=jobs.replaceAll('2023','2024')
assert.equal(run(hydro,[],same).survey.months,0)
assert.equal(run(hydro,[],same.replace('outside Australia','in Australia')).survey.fte,12)
assert.equal(run(hydro,[],same.replace('outside Australia','in Australia')).survey.timeline[1].overlap,29)
assert.equal(run(hydro,[],jobs.replace('2023-01-01','2023-01-02')).survey.months,23)
assert.equal(run(hydro,[],jobs.replace('2023-01-01','2023-01-15').replace('2024-12-31','2025-01-14')).survey.months,24)
assert.equal(run({...hydro,submission:'2024-12-31'}).survey.months,23)
assert.equal(run({...hydro,award:'2023-12-31'}).survey.paid,12)
assert.deepEqual(r.cpd.rows.map(t=>t.why.length),[0,0,1,1,1])
const count=text=>cpdLedger(text,'2026-01-01').total
assert.equal(count(log.replace('2024-01-01','2023-12-31')),8)
assert.equal(count(log.replace('2024-01-01','2026-01-01')),8)
assert.equal(count(log.replace('2025-04-15 | Institute | 8','2025-04-15 | Institute | 9')),12)
assert.equal(count(log.replace('GNSS workshop','Reading list')),8)
assert.equal(count(log.replace('GNSS workshop','Routine work')),8)
assert.equal(count(log.replace('Product demo','Product demo technical training')),25)
assert.equal(count(log.replaceAll(' | ','\t')),20)
assert.equal(count(log.replaceAll(' | ',', ')),20)
assert.equal(count(log.replace('2024-01-01','2024-02-30')),8)
assert.equal(count(log.replace('12 |','12.75 hours |')),20.75)
assert.equal(count(log.replace('2024-01-01','2025-04-15').replace('12 |','17 |')),0)
assert.equal(run({award:'2024-01-01',cpdRoute:'graduate'}).survey.graduate,true)
assert.equal(run({award:'2023-12-31',cpdRoute:'graduate'}).survey.graduate,false)
assert.match(check({cpdRoute:'graduate',award:'2023-12-31'}),/未核实申请前两年/)
assert.doesNotMatch(check({cpdRoute:'graduate',award:'2024-01-01',cpd:'0'}),/20 小时/)
assert.match(check({cpd:'19'}),/20 小时/)
assert.match(check({referees:'1'}),/尚差 1份/)
assert.match(check({size:'21'}),/超出输入范围/)
assert.match(check({id0:'yes'}),/还缺 1 类/)
assert.doesNotMatch(check({id0:'yes',id3:'yes'}),/类独立核证/)
assert.match(check({priority:'yes',deadline:'2026-03-26'}),/不足 84/)
assert.equal(run({priority:'yes',deadline:'2026-03-25'}).survey.route.fee,1150)
assert.equal(run({stage:'renew',priority:'yes',deadline:'2026-03-25'}).survey.route.fee,700)
assert.equal(run({...hydro,priority:'yes',deadline:'2026-03-25'}).survey.route.fee,850)
assert.match(check({stage:'renew',decision:'2023-12-31'}),/原结果已超过/)
assert.match(check({stage:'internal',decision:'2025-09-30'}),/已逾复核/)
assert.match(check({stage:'external',decision:'2025-11-30'}),/已逾复核/)
assert.equal(run({stage:'external',decision:'2025-01-31'}).survey.route.due,'2025-02-28')
assert.doesNotMatch(check({stage:'internal'}),/实操|专业推荐报告|进修时数/)

const bands={IELTS:[[6,6,6,6],[6,6,6,6]],PTE:[[50,50,50,50],[47,48,51,54]],TOEFL:[[12,13,21,21],[16,16,19,19]],C1:[[169,169,169,169],[163,163,170,179]],MET:[null,[56,55,57,48]],CELPIP:[null,[7,7,7,7]],LANGUAGECERT:[null,[57,60,64,70]]}
for(const [id,pair] of Object.entries(bands))for(const [i,scores] of pair.entries()){
 const era=i?'current':'prior',v={language:'test',era,[era]:id,taken:i?'2025-08-07':'2025-08-06'}
 if(!scores){assert.match(check(v),/选项无效 · 考试种类/);continue}
 scores.forEach((n,j)=>v[era+id+j]=String(n))
 assert.doesNotMatch(check(v),/尚差/)
 for(const [j,n] of scores.entries())assert.match(check({...v,[era+id+j]:String(n-1)}),/尚差 1分/)
}
assert.match(check({era:'current',taken:'2025-08-06'}),/日期不符/)
assert.match(check({era:'prior',prior:'TOEFL',taken:'2024-05-04'}),/不在内政部/)
assert.match(check({taken:'2022-12-31'}),/超过三年/)
assert.doesNotMatch(check({taken:'2023-01-01'}),/超过三年/)
assert.match(check({language:'passport',passportEnd:'2025-12-31'}),/已过期/)
assert.match(check({language:'study',englishAward:'2026-01-02'}),/尚未完成/)
assert.doesNotMatch(check({language:'study'}),/考场考试日期|考试日期版本/)
assert.equal(run({language:'passport'}).survey.inputs.gate_ISNSW_taken,undefined)
assert(run({english:read('english').replace('PTE Academic','OET')}).survey.issues.some(v=>v.includes('本期 ISNSW 表')))
assert(run({currentPTE0:'48'}).survey.issues.some(v=>v.includes('英语报告与填报不同')))
if(process.argv[2]){
 const dir=process.argv[2]
 hashes.forEach((digest,i)=>assert.equal(createHash('sha256').update(readFileSync(dir+'/org/ISNSW-'+i+([0,9].includes(i)?'.html':i===6?'.xlsx':'.pdf'))).digest('hex'),digest))
 writeFileSync(dir+'/RewardSchool-ISNSW.csv',['row,code,group,topic,title,course_candidates,verified',...sea.matrix.map(v=>[v.row,v.code,v.group,v.topic,v.title,v.candidates.join('/'),v.verified.join('/')].map(t=>JSON.stringify(t)).join(','))].join('\n'))
}
console.log('ISNSW 232212 · 8 programs, 147 S-5A rows, seven tests, CPD, monthly claims, decisions and three replays per pathway passed')
