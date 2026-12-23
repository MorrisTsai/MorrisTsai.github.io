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
import {programs,degreeCount,sources} from '../pr/veterinary-data.js'
import {createHash} from 'node:crypto'
import {stabilise} from '../pr/structure.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const search=buildFinder(all,index)
const x=all.find(x=>x.codes['2013']==='234711')
assert.equal(x.name,'Veterinarian')
const prefix='gate_AVBC_'
const profile=(v={})=>({authority:'AVBC',confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries({submission:'2026-01-01',awardDate:'2024-02-15',claim:'yes',program:'v9',award:'yes',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[0]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
const save=(file,v)=>{if(process.argv[2])writeFileSync(process.argv[2]+'/'+file,v)}
const study=['Academic Transcript','University of Melbourne','Doctor of Veterinary Medicine','Completion date: 2024-02-15','VET101 Veterinary Anatomy 6 credits PASS','VET102 Veterinary Pathology 6 credits PASS','VET103 Pharmacology 6 credits PASS','VET104 Internal Medicine 6 credits PASS','VET105 Veterinary Surgery 6 credits PASS','VET106 Veterinary Public Health 6 credits PASS','VET107 Animal Welfare 6 credits PASS','VET108 Clinical Rotation 6 credits PASS','VET109 Veterinary Surgery 6 credits FAIL'].join('\n')
const jobs=['2024-01-01 - 2024-12-31 Veterinarian outside Australia paid 20 hours per week','Diagnosed illnesses and treated animals','2025-01-01 - 2025-12-31 Veterinarian in Australia paid 35 hours per week','Veterinary surgery and vaccination','2025-11-10 - 2025-11-21 Veterinarian in Australia paid 24 hours per week','Clinical examination and prescribed medicines'].join('\n')
for(const [name,text] of Object.entries({study,jobs}))save('demo-avbc-'+name+'.txt',text)
const base={vProof:'yes',vKind:'full',vScope:'clinical',relevant:'yes',proof:'yes'}
const modsBase=[{vKind:'part',vSlips:'3',vPart:'yes'},{},{vKind:'locum',vLocum:'yes'}]
const run=(v={},mods=[],body=jobs,doc=study)=>analyse(x,profile(v),prepare(doc,body),{asOf:'2026-06',decisions:modsBase.map((m,i)=>({...base,...m,...mods[i]}))}).veterinary
const r=run()

assert.deepEqual(search(study+'\n'+jobs,true).map(m=>m.row.name),['Veterinarian'])
for(const name of ['Veterinary Nurse','University Lecturer','Software Engineer','Clinical Psychologist'])assert(search(study+'\n'+name,true).some(m=>m.row.name===name),name)
const draft=stabilise(study+'\n'+jobs,[study,jobs],[])
const extracted=key=>draft.values.filter(v=>v.key===key).map(v=>v.text).join('\n')
assert.deepEqual(run({},[],extracted('duties'),extracted('study')),r)
assert.equal(r.au,365)
assert.equal(r.off,320)
assert.deepEqual(r.inputs,{gate_AVBC_program:'v9',gate_AVBC_awardDate:'2024-02-15',gate_AVBC_hours:'20'})
assert.deepEqual(r.areas.map(v=>[v.credits,v.total,v.percent]),Array(8).fill([6,48,12.5]))
assert.deepEqual(r.rows.map(v=>v.hits),[['诊断','治疗'],['手术','预防与公共卫生'],['诊断','治疗']])
assert.equal(run({},[],jobs,study.replace('University of Melbourne','[school]')).inputs.gate_AVBC_program,undefined)
assert.equal(run({},[],jobs,study.replace('University of Melbourne','University of Melbourne\n=== 文件分隔 ===')).inputs.gate_AVBC_program,undefined)
assert.equal(run({},[],jobs,study.replace('University of Melbourne','University of Melbourne Extension')).inputs.gate_AVBC_program,undefined)
assert.equal(run({},[],jobs,study.replace('University of Melbourne','University of Melbourne\nUniversity of Sydney')).inputs.gate_AVBC_program,undefined)
const perDay=report=>report.timeline.flatMap(v=>{
 const from=Date.parse(v.start),to=Date.parse(v.end)
 assert.equal(v.days,v.region==='conflict'?0:(to-from)/86400000+1)
 return Array.from({length:(to-from)/86400000+1},(_,i)=>[new Date(from+i*86400000).toISOString().slice(0,10),v.sources,v.region])
})
const expected=[]
for(let d=Date.UTC(2024,1,16);d<Date.UTC(2026,0,1);d+=86400000){
 const date=new Date(d).toISOString().slice(0,10)
 const first=date<'2025',overlap=date>='2025-11-10'&&date<='2025-11-21'
 expected.push([date,first?[1]:overlap?[2,3]:[2],first?'off':'au'])
}
assert.deepEqual(perDay(r),expected)
const conflict=run({},[{},{},{region:'off'}])
assert.equal(conflict.au,353)
assert.deepEqual(perDay(conflict),expected.map(([date,ids,region])=>[date,ids,ids.length===2?'conflict':region]))
assert.equal(run({submission:'2025-11-15'}).au,318)
assert.equal(run({awardDate:'2024-02-29'}).off,306)
assert.equal(run({claim:'no'}).timeline.length,0)
assert.equal(run({award:'no'}).timeline.length,0)
for(const override of [{hours:'19.99'},{paid:'no'},{vSlips:'2'},{vPart:'no'},{vProof:''},{vScope:'other'},{vKind:'self'},{relevant:'no'},{startDay:''},{proof:'no'},{body:'Veterinary Nurse'}])assert.equal(run({},[override]).off,0,JSON.stringify(override))
for(const override of [{vContract:'yes',vSlips:'0'},{vScope:'other',vOther:'yes'},{vKind:'self',vSelf:'yes'}])assert.equal(run({},[override]).off,320)
assert.equal(run({},[{},{proof:'no'}]).au,12)
assert.equal(run({},[{},{proof:'no'},{vLocum:'no'}]).au,0)
assert.match(check({registration:'special'}),/专科注册/)
assert.match(check({registration:'full',regEnd:'2025-12-31'}),/已过期/)
assert.match(check({resolution:'300',photo:'2024-12-31'}),/十二个月/)
assert.match(check({resolution:'300'}),/尚差 1dpi/)
assert.doesNotMatch(check({photo:'2025-01-01'}),/十二个月/)
assert.match(check({language:'combined',secondary:'1.5'}),/尚差 0.5年/)
assert.match(check({language:'extended',continuous:'4.5'}),/尚差 0.5年/)
assert.match(check({language:'primary',primary:'no'}),/主要语言/)
assert.match(check({phd:'yes',research:'no'}),/博士学位证/)
assert.doesNotMatch(check({phd:'no',research:'no',claim:'no',hours:'5'}),/博士学位证|最低带薪周工时/)
for(const [test,scores] of Object.entries({ielts:[7,7,7,7],pte:[65,65,65,65],oet:[350,350,350,350],toefl:[24,24,27,23]})){
 const v={test,language:'test',taken:'2023-01-01',...Object.fromEntries(scores.map((score,i)=>[test+i,String(score)]))}
 assert.doesNotMatch(check(v),/考试已超过|尚差/)
 for(let i=0;i<4;i++){
  const step=test==='oet'?10:test==='ielts'?0.5:1
  assert.match(check({...v,[test+i]:String(scores[i]-step)}),/尚差/)
  assert.match(check({...v,[test+i]:String(scores[i]-step/2)}),/数值无效/)
  if(test==='oet')assert.match(check({...v,[test+i]:String(scores[i]-1)}),/分值无效/)
 }
 assert.match(check({...v,taken:'2022-12-31',extend:'work',weeks:'25'}),/尚差 1周/)
 assert.match(check({...v,taken:'2022-12-31',extend:'study'}),/个案确认/)
 assert.match(check({...v,inPerson:'no'}),/考场/)
}
assert.equal(degreeCount,74)
assert.deepEqual(programs.map(r=>r.slice(3,5)),[[0,0],[0,2017],[0,0],[0,0],[2022,0],[0,0],[2015,0],[0,0],[0,2013],[0,0],[0,2018],[0,0],[0,0],[2023,0],[2024,0],[2024,0],[2026,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[2025,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[2011,0],[2011,0],[2013,0],[2011,2025],[1973,2013],[2013,0],[2018,0],[0,1986],[2004,2011],[2012,0],[0,2019],[2019,0],[0,2014],[2007,0],[2000,2007],[0,1999],[2011,0],[0,2000],[2000,2007],[2007,0],[0,0]])
assert.deepEqual(sources,["https://avbc.asn.au/for-veterinarians/skills-assessment-for-migration/","https://avbc.asn.au/for-veterinarians/skills-assessment-for-migration/are-you-ready-to-apply-for-a-migration-skills-assessment/","https://avbc.asn.au/wp-content/uploads/2026/11/AVBC_Migration_Skills_Assessment_Checklist.pdf","https://avbc.asn.au/wp-content/uploads/2026/12/AVBC-Recognised-Qualifications1.pdf","https://avbc.asn.au/wp-content/uploads/2025/04/AVBC-English-Language_Standards_2025.pdf","https://avbc.asn.au/avbc-english-language-standards/"])
if(process.argv[2]){
 const hashes=["4e300918e10cdfcdf7b67b33f795295872e0ece9ca95305bf7b1410fa85972ff","0148b6ebf04b2f5c370ff4c253dcb8593118c9c0475238be1ddc199299449f8f","519ff44ecc24f180cdc1fb7365d0bb9f895e5ad913b0db94b68148d762b036b8","aeb3bf121d0bd706c372b003bdc1df2a3be58c7d55961c303b1bb5102464de95","567fa00d633db24ac9e158506eb731bc46b619f7eab91dc63c933a72bad0668f","40032c1b1ddb1b8e97d9a20706d6552cb1d82a981f6b7de99966acb30ce7c87e"]
 for(const [i,url] of sources.entries()){
  const path=process.argv[2]+'/org/AVBC-'+i+(url.endsWith('.pdf')?'.pdf':'.html')
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),hashes[i],url)
 }
}
assert.deepEqual(programs.map(([region,school,degree])=>[region,school,degree]),[["NSW","Charles Sturt University","BVetBiol/BVetSc"],["NSW","University of Sydney","BVSc"],["NSW","University of Sydney","DVM"],["QLD","James Cook University","BVSc"],["QLD","James Cook University","BVSc (Hons)"],["QLD","University of Queensland","BVSc"],["QLD","University of Queensland","BVSc (Hons)"],["SA","Adelaide University (formerly University of Adelaide)","BSc (Veterinary Bioscience) and DVM"],["VIC","University of Melbourne","BVSc"],["VIC","University of Melbourne","DVM"],["WA","Murdoch University","BVMS"],["WA","Murdoch University","DVM"],["NZ","Massey University","BVSc"],["HK","City University of Hong Kong","BVM"],["Sweden","Swedish University of Agricultural Sciences (SLU)","Veterinärexamen"],["Switzerland","Vetsuisse Faculty","BVM and MVM + Federal Diploma"],["Thailand","Kasetsart University","DVM"],["UK","Royal Veterinary College, University of London","BVetMed"],["UK","University of Bristol","BVSc"],["UK","University of Liverpool","BVSc"],["UK","University of Cambridge","VetMB"],["UK","University of Glasgow","BVMS"],["UK","University of Edinburgh","BVM&S"],["UK","University of Nottingham","BVM BVS"],["UK","University of Surrey","BVMSci (Hons)"],["UK","Harper & Keele Veterinary School","BVetMS"],["South Africa","University of Pretoria (Onderstepoort)","BVSc"],["US","Auburn University","DVM"],["US","Tuskegee University","DVM"],["US","Midwestern University","DVM"],["US","University of Arizona","DVM"],["US","University of California","DVM"],["US","Western University of Health Sciences","DVM"],["US","Colorado State University","DVM"],["US","University of Florida","DVM"],["US","University of Georgia","DVM"],["US","University of Illinois","DVM"],["US","Purdue University","DVM"],["US","Iowa State University","DVM"],["US","Kansas State University","DVM"],["US","Louisiana State University","DVM"],["US","Tufts University","DVM"],["US","Michigan State University","DVM"],["US","University of Minnesota","DVM"],["US","Mississippi State University","DVM"],["US","University of Missouri-Columbia","DVM"],["US","Cornell University","DVM"],["US","North Carolina State University","DVM"],["US","Ohio State University","DVM"],["US","Oklahoma State University","DVM"],["US","Oregon State University","DVM"],["US","University of Pennsylvania","VMD"],["US","University of Tennessee","DVM"],["US","Lincoln Memorial University","DVM"],["US","Texas A&M University","DVM"],["US","Texas Tech University","DVM"],["US","Virginia Tech","DVM"],["US","Washington State University","DVM"],["US","University of Wisconsin-Madison","DVM"],["Canada","University of Calgary","DVM"],["Canada","University of Guelph","DVM"],["Canada","University of Prince Edward Island","DVM"],["Canada","Université de Montréal","Docteur en Médecine Vétérinaire"],["Canada","University of Saskatchewan","DVM"],["St. Kitts & Nevis","Ross University School of Veterinary Medicine","DVM"],["Grenada","St. George’s University School of Veterinary Medicine","DVM"],["France","VetAgro Sup (Lyon)","Diplôme d'Etat de Docteur Vétérinaire"],["Mexico","Universidad Nacional Autónoma de México","MVZ"],["Netherlands","Utrecht University","Dierenarts degree"],["Netherlands","Utrecht University","BSc / MSc (Veterinary Science)"],["South Korea","Seoul National University","DVM"],["Ireland","National University of Ireland (University College Dublin)","MVB"],["Ireland","National University of Ireland (University College Dublin)","MVB"],["Ireland","National University of Ireland (University College Dublin)","MVB"],["AU NZ","AVBC","NVE"],["AU NZ","AVBC","AVE"],["NZ","VCNZ","NZNVE"],["North America","ECFVG","BCSE + CPE + NAVLE"],["North America","ECFVG","ECFVG including NAVLE"],["North America","ECFVG","ECFVG + NBE + CCT"],["North America","AAVSB","PAVE + NAVLE"],["Canada","Canadian National Examining Board","CQ Part A + B + CPE"],["Canada","Canadian National Examining Board","CQ NAVLE + CPE"],["Canada","Canadian National Examining Board","CQ BCSE + CPE + NAVLE"],["UK","RCVS","Statutory Examination for Membership"]])
const csv=['type,number,name,code,start,end,navle']
for(const [i,[region,school,degree,start,end,nav]] of programs.entries()){
 assert.equal(nav,i>=27&&i<=70||[77,78,80,82,83].includes(i))
 const year=Math.min(end||2026,Math.max(start,2024))
 const v={program:'v'+i,awardDate:year+'-01-01',navle:'yes',examProof:'yes',diploma:'yes'}
 const scenario=()=>({rules:evaluate(x,profile(v),evidence),record:run(v,[],jobs,'')})
 const first=scenario()
 assert.deepEqual(scenario(),first)
 assert.deepEqual(scenario(),first)
 assert.deepEqual(first.record.gaps,[])
 assert.doesNotMatch(check(v),/不在该条认可期间/)
 if(start)assert.match(check({...v,awardDate:(start-1)+'-12-31'}),/不在该条认可期间/)
 if(end)assert.match(check({...v,awardDate:(end+1)+'-01-01'}),/不在该条认可期间/)
 if(nav)assert.match(check({...v,navle:'no'}),/NAVLE 证明待核/)
 if(i>=degreeCount)assert.match(check({...v,examProof:'no'}),/考试组合/)
 if(region==='Switzerland')assert.match(check({...v,diploma:'no'}),/联邦文凭/)
 csv.push([i<degreeCount?'degree':'exam',i,'"'+school+'"',degree,start||'',end||'',nav].join(','))
}
for(const [date,ids,region] of perDay(r))csv.push(['work',date,ids.join('+'),region,'','',''].join(','))
for(const v of r.areas)csv.push(['area',v.program,v.label,v.codes.join('+'),v.credits,v.total,v.percent].join(','))
save('RewardSchool-AVBC.csv','\ufeff'+csv.join('\n')+'\n')
const months=region=>analyse(x,profile(),prepare(study,jobs),{asOf:'2026-06',decisions:modsBase.map((o,i)=>({...base,...o,...(i===2?{region}:{})}))}).periods.total
assert.equal(months('au'),22)
assert.equal(months('off'),21)
console.log('AVBC · 74 degrees + 11 examinations ×3, 4 English tests, 8 areas, 685 daily records, locum overlap and evidence checks passed')
const examDoc='IELTS Academic\nTest Date: 2025-12-01\nSpeaking: 7.5\nReading: 7\nListening: 8\nWriting: 6.5'
save('demo-avbc-english.txt',examDoc)
const withExam=(english,v={})=>analyse(x,{...profile({language:'test',...v}),english},prepare(study,jobs),{asOf:'2026-06'}).veterinary
const fromExam=s=>stabilise(s,[s],[]).values.filter(v=>v.key==='english').map(v=>v.text).join(' · ')
const marks=withExam(fromExam(examDoc))
assert.deepEqual(marks.inputs,{gate_AVBC_program:'v9',gate_AVBC_awardDate:'2024-02-15',gate_AVBC_test:'ielts',gate_AVBC_taken:'2025-12-01',gate_AVBC_ielts0:'8',gate_AVBC_ielts1:'7',gate_AVBC_ielts2:'6.5',gate_AVBC_ielts3:'7.5'})
for(const text of [examDoc.replace('Writing','Reading'),examDoc.replace('6.5','10'),examDoc.replace('12-01','02-30'),examDoc.replace('Academic','General online'),examDoc.replace('Academic','Academic online'),examDoc.split('\n').slice(0,5).join('\n')])assert.equal(fromExam(text),'')
for(const name of ['General','General Training']){
 const raw=fromExam(examDoc.replace('Academic',name))
 assert(raw.startsWith('IELTS '+name))
 for(const source of [raw,raw+' · '+fromExam(examDoc),fromExam(examDoc)+' · '+raw]){
  const blocked=withExam(source)
  assert.match(blocked.issues.join(' '),/仅采用 IELTS Academic/)
  assert.deepEqual(blocked.inputs,{gate_AVBC_program:'v9',gate_AVBC_awardDate:'2024-02-15'})
 }
}
assert.match(withExam(fromExam(examDoc)+' · '+fromExam(examDoc)).issues.join(' '),/多份英语/)
assert.match(withExam(fromExam(examDoc),{ielts2:'8'}).issues.join(' '),/单项分数/)
assert.equal(withExam(fromExam(examDoc),{language:'extended'}).inputs.gate_AVBC_test,undefined)
for(const [name,method,n] of [['OET','oet',350],['PTE Academic','pte',65],['TOEFL iBT Australia','toefl',27]]){
 const english=fromExam(name+' | 16/02/2024 | 口語 '+n+' 閱讀 '+n+' 寫作 '+n+' 聽力 '+n)
 assert.equal(withExam(english).inputs['gate_AVBC_'+method+'3'],String(n))
}
console.log('AVBC · English extraction, reordered bands, test conflicts and incomplete reports passed')
const ready={timing:'no',registration:'full',regStart:'2025-01-01',regEnd:'2026-12-31',verified:'yes',ids:'3',identity:'yes',photo:'2025-02-01',resolution:'600',files:'yes',agent:'yes',language:'test',test:'ielts',taken:'2025-01-01',inPerson:'yes',single:'yes',ielts0:'7',ielts1:'7',ielts2:'7',ielts3:'7',phd:'no',hours:'20',refs:'2',refProof:'yes',summary:'yes'}
assert.equal(check(ready,{veterinary:r}),'')
assert.equal(check({...ready,claim:'no'}),'')
assert.match(check({...ready,registration:'limited'}),/未具澳洲/)
assert.equal(fromExam(examDoc.replace('2025-12-01','03/04/2025')),'')
assert.match(check({...ready,language:'test',test:'toefl',scale:'no'}),/量表/)
assert.match(check({...ready,refs:'1'}),/尚差 1封/)
