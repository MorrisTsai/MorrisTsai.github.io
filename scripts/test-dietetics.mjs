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
import {programs,sources} from '../pr/dietetics-data.js'
import {createHash} from 'node:crypto'
import {stabilise} from '../pr/structure.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const search=buildFinder(all,index)
const x=all.find(x=>x.codes['2013']==='251111')
assert.equal(x.name,'Dietitian')
const prefix='gate_DAA_'
const profile=({diet='dsr',english='',other='',...v}={})=>({authority:'DAA',diet,english,other,confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries({timing:'no',purpose:'practice',stage:'start',submission:'2026-01-01',award:'2020-12-31',applied:'2026-01-01',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[0]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
const save=(file,v)=>{if(process.argv[2])writeFileSync(process.argv[2]+'/'+file,v)}
const study=['Academic Transcript','Bachelor of Nutrition and Dietetics','Completion date: 2020-12-31',...['Human Physiology','Pathophysiology','Chemistry','Biochemistry','Human Nutrition','Medical Nutrition Therapy','Interprofessional Care','Community Nutrition','Food Service Management','Professional Ethics','Dietetics Research','Dietetic Practicum','Nutrition Assessment'].map((t,i)=>'DIET'+(101+i)+' '+t+' 6 credits '+(i===12?'FAIL':'PASS'))].join('\n')
const jobs=['2024-01-01 - 2024-12-31 Dietitian outside Australia paid 16 hours per week','Community nutrition and public health','2024-11-01 - 2025-12-31 Clinical Dietitian in Australia paid 35 hours per week','Medical nutrition therapy and nutrition counselling'].join('\n')
const lines=['2020-01-06 | 2020-03-27 | Medical Nutrition Therapy | 60 days','2020-04-01 | 2020-04-30 | Food Service Management | 20 days','2020-05-01 | 2020-05-31 | Community | 20 days'].join('\n')
const placements=lines.split('\n').map(v=>'Supervised Dietetic Placement: '+v).join('\n')
const english='IELTS Academic\nTest Date: 2024-01-01\nWriting: 7\nListening: 8\nSpeaking: 7.5\nReading: 7\nOverall Band Score: 7.5'
for(const [name,text] of Object.entries({study,jobs,placements,english}))save('demo-daa-'+name+'.txt',text)
const docs=[study,jobs,placements,english]
const draft=stabilise(docs.join('\n'),docs,[])
const read=key=>draft.values.filter(v=>v.key===key).map(v=>v.text).join(['study','duties'].includes(key)?'\n':' · ')
const base={daPractice:'yes',daType:'employee',relevant:'yes',proof:'yes'}
const run=(v={},mods=[],body=jobs,doc=study)=>analyse(x,profile({other:read('other'),english:read('english'),language:'test',...v}),prepare(doc,body),{asOf:'2026-06',decisions:[0,1].map(i=>({...base,...mods[i]}))})
const report=run(),r=report.dietitian

assert.equal(draft.local,4)
assert.deepEqual(run({},[],read('duties'),read('study')).dietitian,r)
assert.deepEqual(search(study+'\n'+jobs,true).map(v=>v.row.name),['Dietitian'])
for(const title of ['Clinical Psychologist','Food Technologist','Registered Nurse (Community Health)','Software Engineer'])assert(search(study+'\n'+title,true).some(v=>v.row.name===title),title)
assert.deepEqual(r.subjects.map(v=>[v.codes,v.credits,v.total,v.percent]),Array.from({length:11},(_,i)=>[['DIET'+(101+i)],6,66,9.09]))
assert.equal(r.courses.filter(v=>v.include).length,11)
assert.deepEqual(r.plan.groups.map(v=>v.days),[60,20,20,0])
assert.deepEqual(r.rows.map(v=>[v.id,v.hits,v.points]),[[1,['健康促进及社区'],false],[2,['营养照护','专业行为与沟通'],true]])
assert.deepEqual(r.inputs,{gate_DAA_award:'2020-12-31',gate_DAA_lines:lines,gate_DAA_days:'100',gate_DAA_last:'2025-12-31',gate_DAA_test:'ielts',gate_DAA_taken:'2024-01-01',gate_DAA_ielts0:'8',gate_DAA_ielts1:'7',gate_DAA_ielts2:'7',gate_DAA_ielts3:'7.5',gate_DAA_overall:'7.5'})
assert.equal(report.periods.total,14)
assert.equal(r.full,24)
assert.equal(r.days,731)
assert.equal(r.restart,'2024-01-01')
assert.equal(r.returned,24)
assert.equal(run({gap:'yes'}).dietitian.inputs.gate_DAA_returnMonths,'24')
const actual=r.timeline.flatMap(t=>{
 const from=Date.parse(t.start),end=Date.parse(t.end)
 assert.equal(t.days,(end-from)/86400000+1)
 return Array.from({length:t.days},(_,i)=>[new Date(from+i*86400000).toISOString().slice(0,10),t.sources,t.paid,t.region])
})
const expected=Array.from({length:731},(_,i)=>{
 const day=new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10)
 return [day,day<'2024-11-01'?[1]:day<'2025-01-01'?[1,2]:[2],day<'2024-11-01'?[]:[2],day<'2024-11-01'?'pending':'au']
})
assert.deepEqual(actual,expected)
const conflict=run({},[{hours:'20'}])
assert.equal(conflict.periods.total,22)
assert.equal(conflict.dietitian.timeline.filter(t=>t.region==='conflict').length,2)
assert.equal(run({},[{},{hours:'19.99'}]).periods.total,0)
assert.equal(run({},[{},{hours:'19.99'}]).dietitian.days,731)
for(const change of [{body:'Student Dietitian'},{body:'Nutritionist'},{daPractice:'no'},{daType:'self'},{relevant:'no'},{startDay:''}])assert.equal(run({},[change]).dietitian.days,426,JSON.stringify(change))
assert.equal(run({},[{body:'Nutritionist',daEquivalent:'yes'}]).dietitian.days,731)
assert.equal(run({},[{daType:'self',daSelf:'yes'}]).dietitian.days,731)
assert.equal(run({submission:'2024-03-01'}).dietitian.days,60)
assert.equal(run({award:'2024-02-29'}).dietitian.days,671)
assert.equal(run({lines:lines.replace('60 days','59 days')}).dietitian.inputs.gate_DAA_days,'99')
assert.equal(run({lines:lines.replace('60 days','59.5 days')}).dietitian.inputs.gate_DAA_days,'99.5')
for(const text of [lines+'\n'+lines.split('\n')[0],lines.replace('2020-04-01','2020-03-27'),lines.replace('2020-01-06','2020-02-31'),lines.replace('60 days','90 days'),lines.replace('Community','unknown'),lines.replace('2020-05-31','2022-05-31')]){
 const bad=run({lines:text}).dietitian
 assert(bad.issues.length)
 assert.equal(bad.inputs.gate_DAA_days,undefined)
}
const au={diet:'aus',program:'d3',course:'yes',resident:'yes',award:'2024-01-01',qualified:'yes',identity:'yes',certified:'yes',resume:'yes',worked:'no'}
const dsr={...au,diet:'dsr',purpose:'practice',award:'2023-08-01',applied:'2025-01-01',complete:'2025-02-01',culture:'yes',docs:'yes',credential:'current',credentialProof:'yes',years:'4',science:'yes',placementProof:'yes',days:'100',lines,gap:'no',language:'test',test:'ielts',taken:'2023-01-01',valid:'yes',ielts0:'7',ielts1:'7',ielts2:'7',ielts3:'7',overall:'7'}
assert.equal(check(au),'')
assert.equal(check(dsr),'')
assert.match(check({...dsr,years:'3.9'}),/尚差 0.1年/)
assert.match(check({...dsr,days:'99',lines:''}),/尚差 1天/)
assert.match(check({...dsr,complete:'2025-07-02'}),/超过六个月/)
assert.doesNotMatch(check({...dsr,complete:'2025-07-01'}),/超过六个月/)
assert.match(check({...dsr,applied:'2024-08-31',complete:'2025-03-01'}),/超过六个月/)
assert.match(check({...dsr,award:'2022-01-01'}),/前三年/)
assert.doesNotMatch(check({...dsr,award:'2022-01-02'}),/前三年/)
assert.match(check({...dsr,gap:'yes',returnMonths:'2.99'}),/尚差 0.01个月/)
assert.match(check({...dsr,last:'2024-12-01',practiceProof:'self',peers:'1',clients:'1'}),/专业同行推荐信 尚差 1封/)
assert.match(check({...dsr,last:'2024-12-01',practiceProof:'self',peers:'2',clients:'1'}),/客户推荐信 尚差 1封/)
assert.match(check({...au,award:'2023-12-31'}),/英语证明依据/)
assert.match(check({...au,worked:'yes'}),/逐段附主管证明/)
const exam={...dsr,eligible:'2025-03-01',permission:'yes',stage:'done',mcq:'2025-06-01',pass:'yes',attempts:'1',oral:'2025-12-01',oralPass:'yes',oralAttempts:'1',issuedDsr:'2025-12-15',join:'2026-02-01',taken:'2024-01-01'}
assert.equal(check(exam),'')
assert.match(check({...exam,taken:'2023-08-01'}),/口试 · 该场成绩/)
assert.doesNotMatch(check({...exam,taken:'2023-08-01'}),/MCQ · 该场成绩/)
assert.match(check({...exam,taken:'2025-05-01'}),/初审 · 该场成绩/)
assert.match(check({...exam,oral:'2025-05-01'}),/口试早于/)
assert.match(check({...exam,attempts:'3',pass:'no'}),/已用完三次/)
assert.match(check({...exam,oralAttempts:'3',oralPass:'no'}),/已用完三次/)
assert.match(check({...exam,oralAttempts:'4'}),/超出输入范围/)
assert.match(check({...exam,attempts:'1.5'}),/次数须为整数/)
assert.match(check({...exam,join:'2028-12-16'}),/最终 DSR 结果后三年/)
assert.match(check({...exam,submission:'2029-01-01',oral:'2028-03-02'}),/同一轮三年/)
const sma={...exam,purpose:'migration',review:'no'}
assert.equal(check(sma),'')
assert.match(check({...sma,stage:'mcq'}),/政策列第二阶段/)
assert.match(check({...sma,stage:'start'}),/尚无 DSR 第二阶段/)
assert.match(check({...sma,submission:'2027-06-02'}),/SMA · 该场成绩/)
assert.doesNotMatch(check({...sma,submission:'2027-06-01'}),/SMA · 该场成绩/)
const nz={diet:'nz',qualified:'yes',standing:'yes',culture:'yes',docs:'yes',nzReg:'yes',registered:'12',nzPath:'practice',nzMonths:'12',nzSupervised:'12'}
const ontario={diet:'ontario',qualified:'yes',standing:'yes',culture:'yes',docs:'yes',cdo:'yes',canada:'12',language:'degree',country:'ca',englishDegree:'yes',englishYears:'2',cv:'yes',practiceProof:'hr'}
const resume={diet:'return',qualified:'yes',course:'yes',program:'d8',alternate:'yes'}
assert.equal(check(nz),'')
assert.equal(check(ontario),'')
assert.equal(check(resume),'')
assert.match(check({...nz,nzMonths:'11'}),/督导月数超过/)
assert.match(check({...nz,nzSupervised:'11'}),/尚差 1个月/)
assert.doesNotMatch(check({...nz,nzPath:'exam',nzSupervised:'1'}),/督导执业月数/)
assert.match(check({...nz,purpose:'migration'}),/不能直接代替/)
assert.match(check({...ontario,canada:'11.99'}),/尚差 0.01个月/)
assert.match(check({...ontario,country:'qc'}),/魁北克/)
assert.match(check({...ontario,englishYears:'1.5'}),/尚差 0.5年/)
for(const [test,n] of [['pte',65],['oet',350],['ielts',7]]){
 const v={...dsr,test,...Object.fromEntries([0,1,2,3].map(i=>[test+i,String(n)]))}
 assert.equal(check(v),'')
 for(let i=0;i<4;i++){
  const step=test==='oet'?10:test==='ielts'?0.5:1
  assert.match(check({...v,[test+i]:String(n-step)}),/尚差/)
  assert.match(check({...v,[test+i]:String(n-step/2)}),/数值无效/)
  if(test==='oet')assert.match(check({...v,[test+i]:String(n-1)}),/分值无效/)
 }
}
assert.match(check({...dsr,overall:'6.5'}),/总分 尚差 0.5分/)
assert.match(check({...dsr,language:'pending'}),/其他或待核/)
const csv=['type,region,institution,course,code,status']
for(const [i,[region,school,degree,code,conditional]] of programs.entries()){
 const v={...au,program:'d'+i,conditions:'yes'}
 const doc=['Academic Transcript',school,degree+' ('+code+')','Completion date: 2024-01-01','DIET101 Human Physiology 6 credits PASS','DIET102 Nutritional Biochemistry 6 credits PASS'].join('\n')
 const scenario=()=>({criteria:evaluate(x,profile(v),evidence),r:run(v,[],jobs,doc).dietitian})
 const result=scenario()
 assert.deepEqual(scenario(),result)
 assert.deepEqual(scenario(),result)
 assert.equal(check(v),'')
 if(conditional)assert.match(check({...v,conditions:'no'}),/附带条件/)
 if(code==='MDP')assert.match(result.r.issues.join(' '),/多个校区/)
 else assert.equal(result.r.inputs.gate_DAA_program,'d'+i)
 assert.equal(run(v,[],jobs,doc.replace(school,school+'\n=== 文件分隔 ===')).dietitian.inputs.gate_DAA_program,undefined)
 assert.equal(run(v,[],jobs,doc.replace(school,'[学校]')).dietitian.inputs.gate_DAA_program,undefined)
 csv.push(['program',region,school,degree,code,conditional?'conditional':'accredited'].join(','))
}
for(const v of [dsr,exam,sma,nz,ontario,resume]){
 const scenario=()=>({report:run(v).dietitian,criteria:evaluate(x,profile(v),evidence)})
 const first=scenario()
 assert.deepEqual(scenario(),first)
 assert.deepEqual(scenario(),first)
}
for(const [date,ids,paid,location] of actual)csv.push(['day',location,date,ids.join('+'),paid.join('+'),''].join(','))
for(const t of r.subjects)csv.push(['course',t.name,t.codes.join('+'),t.credits,t.total,t.percent].join(','))
for(const t of r.plan.rows)csv.push(['placement',t.label,t.from,t.to,t.days,t.why.join('+')].join(','))
assert.equal(programs.length,31)
assert.equal(programs.filter(v=>v[4]).length,9)
assert.deepEqual(sources,["https://dietitiansaustralia.org.au/working-dietetics/skills-recognition-australia/process-overseas-educated-dietitians/dietetic-skills-recognition-criteria","https://dietitiansaustralia.org.au/working-dietetics/skills-recognition-australia/skills-assessment-visa","https://dietitiansaustralia.org.au/working-dietetics/university-programs","https://dietitiansaustralia.org.au/sites/default/files/2025-09/Skills%20Migration%20Assessment%20Policy%20%282025%29%20%281%29.pdf","https://dietitiansaustralia.org.au/working-dietetics/skills-recognition-australia/process-overseas-educated-dietitians","https://dietitiansaustralia.org.au/working-dietetics/skills-recognition-australia/process-overseas-educated-dietitians/english-language-proficiency","https://dietitiansaustralia.org.au/working-dietetics/skills-recognition-australia","https://dietitiansaustralia.org.au/working-dietetics/skills-recognition-australia/process-overseas-educated-dietitians/exam-dates-and-details","https://dietitiansaustralia.org.au/working-dietetics/university-courses/accreditation-university-programs","https://dietitiansaustralia.org.au/sites/default/files/2023-02/By-law-Dietetic-Skills-Recognition.pdf","https://dietitiansaustralia.org.au/sites/default/files/2026-02/2026%20Mutual%20Recognition%20Charter_DA%20and%20CDO_DSR.pdf","https://dietitiansaustralia.org.au/sites/default/files/2022-05/Dietitians%20Australia%20Accreditation%20Standards%202022%20%28PDF%2C%20244KB%29.pdf","https://dietitiansaustralia.org.au/about-us/corporate-documents/accreditation-standards-dietetics-education-programs","https://dietitiansaustralia.org.au/working-dietetics/skills-recognition-australia/mutual-recognition-dietetic-skills","https://dietitiansaustralia.org.au/sites/default/files/2026-12/CDO%20Mutual%20Recognition%20Agreement_2025.pdf","https://dietitiansaustralia.org.au/sites/default/files/2026-04/Accreditation%20Standards%20Evidence%20Guide%20updated%20March%202026.pdf","https://dietitiansaustralia.org.au/working-dietetics/standards-and-scope/national-competency-standards-dietitians"])
if(process.argv[2]){
 const hashes=["f363d9605b0d3ba121d2071491a800b9c2f9f067acbfe13997658ef049a2527e","257b2a63084621287a96494b852b0aff31a3532c45ba2dc13d6a7573a18e73b5","f5659b4ce31868a299959c79943388451d268a43ee26e5172bf232e3fe7ad6f8","4ae163e271be961c2b434a7607bd2884195af37ac28f664d8e9eae79285f27f9","3b5f82e01eddab66dccfd726d723df179b3f0d91cea8c94c797311eb6b02af61","3f3a10569925f36cac6788cb16a267e4f4df25e852bc048ed55b847efc041de1","9fc97a4f58ff2e1af8a3c14e3a841d712d90c09c8d0c5325da6542481c962b17","1b7abfb8e0c46d05af4de9e40d1966bce475954129d910aa72eec7cf9c08dd34","5f6961fcaa07be7da02761f0e2d6e6b20acb4674e944af5f004ac5a003cd5f4e","4c363f2f40b3cab88d9d379cd08e7df51e86391a7090229901c1cec05a84134f","47d377a62951146978cafbef1224c0b23d10752a6d1df5d689e1ca1460d8c815","2e450e38b81faeb229fd89f178f844c5b25e2b4525fed7578b34ee2b299ef257","0da9b6c0406072effa2238a7aff8e13a77639a4f79f0d08b3c3b5d2112d7f3e6","9d1e54e0fc90d1d5ba3b05c3ea431809cee8380d6f71b6f5091584c9844b5ce7","c374a4b93dbd369eb871ab72e2f85bd37f1475376ccdc1b6b3aabb57db267f57","e6207f896b223ca4a90d9552a2135000a4d95b2dad230c7fe658f1fdf1e8433b","71a58cdbefd50597c8c9bd6adff9e57c3a38b6963a91377ee2cb077204175e63"]
 for(const [i,url] of sources.entries()){
  const path=process.argv[2]+'/org/DAA-'+i+(url.endsWith('.pdf')?'.pdf':'.html')
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),hashes[i],url)
 }
 const directory=readFileSync(process.argv[2]+'/org/DAA-2.html','utf8').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ')
 let pos=0
 for(const [,school,course,code,conditional] of programs){
  const i=directory.indexOf(course+' ('+code+')',pos)
  assert(i>=pos,code)
  assert(directory.slice(0,i).includes(school),school)
  assert.equal(!!directory.slice(i).match(/Program status: Accredited( \(with conditions\))?/)?.[1],conditional,code)
  pos=i+course.length
 }
}
save('RewardSchool-DAA.csv','\ufeff'+csv.join('\n')+'\n')
console.log('DAA · 31 campus programs, 9 conditional, 6 pathways ×3, 11 course areas, 3 placements and 731 daily comparisons passed')
const old='IELTS Academic | 2023-08-01 | Listening 8 | Reading 7 | Writing 7 | Speaking 7 | Overall 7.5'
const next='PTE Academic | 2025-09-01 | Listening 80 | Reading 70 | Writing 65 | Speaking 70'
const several={...exam,language:'renewed',reports:old+'\n'+next,reportsVerified:'yes'}
assert.equal(check(several),'')
assert.match(check({...several,reports:old}),/口试 · 未找到/)
assert.match(check({...several,reports:next}),/初审 · 未找到/)
assert.match(check({...several,reports:old.replace('Writing 7','Writing 6.5')+'\n'+old.replace('Speaking 7','Speaking 6.5')}),/初审 · 未找到/)
assert.match(check({...several,reports:old.split(' | Overall')[0]}),/缺 IELTS 总分/)
assert.equal(run({...several,english:old+' · '+next}).dietitian.inputs.gate_DAA_reports,old+'\n'+next)
assert.equal(run({...exam,applied:'2024-06-01'}).dietitian.inputs.gate_DAA_priorDates,'2024-05-31\n2025-05-31\n2025-11-30')
console.log('DAA · dated English reports validated independently at initial review, MCQ and oral exam')
const mrData={applied:'2025-01-01'}
const mrJob={daCountry:'nz',daRegistration:'full',daSupervised:'yes'}
const nzResult=run({...nz,...mrData},[mrJob,{relevant:'no'}]).dietitian
assert.equal(nzResult.inputs.gate_DAA_nzMonths,'12')
assert.equal(nzResult.inputs.gate_DAA_nzSupervised,'12')
for(const [i,m] of nzResult.mr.months.entries()){
 const length=new Date(Date.UTC(2024,i+1,0)).getUTCDate()
 assert.deepEqual(m,{month:'2024-'+String(i+1).padStart(2,'0'),ids:[1],length,conflict:false,days:length,supervised:length})
}
assert.equal(run({...nz,...mrData},[mrJob]).dietitian.mr.total,10)
assert.equal(run({...nz,...mrData},[{...mrJob,daSupervised:'no'},{relevant:'no'}]).dietitian.mr.supervised,0)
assert.equal(run({...nz,...mrData},[{...mrJob,daRegistration:'temp'}]).dietitian.mr.total,0)
for(const status of ['temp','full']){
 const caJob={daCountry:'ca',daRegistration:status}
 const ca=run({...ontario,...mrData},[caJob,{relevant:'no'}]).dietitian
 assert.equal(ca.inputs.gate_DAA_canada,'12')
 assert.equal(run({...ontario,applied:'2024-12-31'},[caJob,{relevant:'no'}]).dietitian.mr.total,11)
 assert.equal(run({...ontario,...mrData},[caJob,{...caJob,region:'off'}]).dietitian.mr.total,12)
}
console.log('DAA · NZ supervised and Canadian full/temporary periods, application cutoffs and overlapping countries passed')
assert.equal(run({gap:'yes',applied:'2024-03-01'}).dietitian.inputs.gate_DAA_returnMonths,'2')
assert.equal(run({gap:'yes',applied:'2024-04-01'}).dietitian.inputs.gate_DAA_returnMonths,'3')
assert.equal(run({gap:'yes',applied:'2023-06-01'}).dietitian.inputs.gate_DAA_returnMonths,undefined)
assert.match(check({...dsr,days:'100.25',lines:''}),/半天精度/)
