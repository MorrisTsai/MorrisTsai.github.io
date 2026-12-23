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
import {programs,oqMap,epMap} from '../pr/architecture-data.js'
import {matrix} from '../pr/architecture.js'
import {stabilise} from '../pr/structure.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const search=buildFinder(all,index)
const x=all.find(x=>x.codes['2013']==='232111')
assert.equal(x.name,'Architect')
const prefix='gate_AACA_'
const profile=({arch='overseas',...v}={})=>({authority:'AACA',arch,...Object.fromEntries(Object.entries({submission:'2026-01-01',award:'2015-01-01',...v}).map(([k,t])=>[prefix+k,t]))})
const rule=rules(x,evidence)[0]
assert.equal(new Set(rule.fields.map(f=>f.key)).size,rule.fields.length)
const check=(v,ledger)=>evaluate(x,profile(v),evidence,ledger)[0].issues.join('\n')
const save=(file,v)=>{if(process.argv[2])writeFileSync(process.argv[2]+'/'+file,v)}
const study=['Academic Transcript','Master of Architecture','Completion date: 2015-01-01','ARCH101 Architectural Design Studio 12 credits PASS','ARCH102 Construction Technology 6 credits PASS','ARCH103 Architectural History 6 credits PASS','ARCH104 Professional Practice 6 credits PASS','ARCH105 Environmental Design 6 credits PASS','ARCH106 Visual Communication 6 credits PASS','ARCH107 Architectural Drawing 6 credits FAIL','ARCH108 Work Placement 6 credits PASS'].join('\n')
const jobs=['2014-01-01 - 2022-12-31 Architect outside Australia paid 40 hours per week','Architectural design and design development','2023-01-01 - 2025-12-31 Architect in Australia paid 40 hours per week','Construction documentation and contract administration'].join('\n')
const part=['2024-01-01 - 2024-06-30 Architect in Australia paid 20 hours per week','Architectural design and design development','2025-01-01 - 2025-06-30 Architect in Australia paid 20 hours per week','Construction documentation and contract administration'].join('\n')
for(const [name,text] of Object.entries({study,jobs,part}))save('demo-aaca-'+name+'.txt',text)
const base={aaEvidence:'yes',aaKind:'professional',aaLetter:'yes',aaFirm:'1',relevant:'yes',proof:'yes',base:'40'}
const run=(v={},mods=[],body=part,doc=study)=>analyse(x,profile(v),prepare(doc,body),{asOf:'2026-06',decisions:['normal','complex'].map((aaRole,i)=>({...base,aaRole,...mods[i]}))}).architecture
const r=run(),epa=run({arch:'epa'},[],jobs)
assert.deepEqual(search(study+'\n'+part,true).map(m=>m.row.name),['Architect'])
for(const name of ['Landscape Architect','Naval Architect','Cyber Security Architect'])assert(search(study+'\n'+name,true).some(m=>m.row.name===name))
assert.equal(r.months,6)
assert.equal(epa.full,132)
assert.equal(epa.recent,36)
assert.equal(epa.complex,36)
assert.equal(r.inputs.gate_AACA_award,'2015-01-01')
assert.deepEqual(r.subjects.map(v=>v.credits),[12,6,6,6,6,6])
assert.deepEqual(r.subjects.map(v=>v.total),Array(6).fill(42))

assert.deepEqual(r,run())
assert.deepEqual(r,run())
assert.deepEqual(epa,run({arch:'epa'},[],jobs))
assert.deepEqual(epa,run({arch:'epa'},[],jobs))
for(const [i,t] of r.timeline.entries()){
 const month=new Date(Date.UTC(2024,i<6?i:i+6,1)).toISOString().slice(0,7),job=i<6?1:2
 assert.deepEqual(t,{month,sources:[job],conflict:false,job,fraction:0.5,selected:job,count:0.5})
}
for(const [i,t] of epa.timeline.entries()){
 const month=new Date(Date.UTC(2015,i,1)).toISOString().slice(0,7),job=i<96?1:2
 assert.deepEqual(t,{month,sources:[job],conflict:false,job,fraction:1,complex:i<96?0:1,principal:i<96?null:2,recent:i<96?0:1,australian:i<96?null:2})
}
assert.equal(r.timeline.length,12)
assert.equal(epa.timeline.length,132)
assert.equal(run({},[{}, {aaFirm:'2'}]).months,3)
assert.equal(run({},[{}, {aaLetter:'no'}]).months,3)
assert.equal(run({},[{}, {paid:'no'}]).months,3)
assert.equal(run({},[{}, {hours:'19.99'}]).months,5.99)
assert.equal(run({},[{}, {aaKind:'placement'}]).months,3)
assert.equal(run({},[{}, {aaEvidence:'no'}]).months,3)
assert.equal(run({},[],part.replaceAll('2025-0','2024-0')).months,3)
assert.equal(run({},[],part.replace('2025-01-01','2025-02-01').replace('2025-06-30','2025-07-31')).months,5.5)
assert.equal(run({},[],part.replace('2024-01-01','2024-01-02')).months,5.5)
assert.equal(run({arch:'epa',award:'2015-01-02'},[],jobs).full,131)
assert.equal(run({arch:'epa',submission:'2026-01-02'},[],jobs).recent,35)
assert.equal(run({arch:'epa'},[{}, {aaRole:'lead'}],jobs).complex,0)
assert.equal(run({arch:'epa'},[{}, {region:'off'}],jobs).recent,0)
assert.equal(run({},[],part.replaceAll('Architect in','Software Architect in').replaceAll('Architectural design and design development','Software engineering').replace('Construction documentation','Software documentation')).months,0)
const lines=oqMap.map((v,i)=>'Topic '+(i+1)+': 400 words | Projects 1,2 | PC '+v.join(','))
const raw=lines.join('\n')
save('demo-aaca-topics.txt',raw)
const draft=stabilise([study,part,raw].join('\n'),[study,part,raw],[])
assert.equal(draft.local,3)
const other=draft.values.filter(v=>v.key==='other').map(v=>v.text).join(' · ')
assert.equal(other,lines.join(' · '))
const extracted=analyse(x,{...profile(),other},prepare(study,part),{asOf:'2026-06'}).architecture.inputs.gate_AACA_statements
assert.equal(extracted.split('\n').length,13)
const oq={projects:'3',statements:extracted}
assert.equal(new Set(oqMap.flat()).size,43)
assert.equal(oqMap.flat().length,49)
assert.equal(epMap.length,52)
assert.deepEqual(matrix(profile(oq)).issues,[])
assert.match(check({...oq,statements:extracted.replace('400','401')}),/400 词/)
assert.match(check({...oq,statements:extracted.replace('5,6,19,23','5,6,19')}),/缺 PC 23/)
assert.match(check({...oq,statements:extracted.replace('1,2','1,5')}),/编号缺失/)
assert.match(check({...oq,statements:extracted+'\n'+extracted.split('\n')[0]}),/重复/)
assert.match(check({...oq,type1:'single',type2:'single',type3:'housing',units3:'3'}),/四户/)
assert.doesNotMatch(check({...oq,type1:'single',type2:'single',type3:'housing',units3:'4'}),/四户|至少一项复杂/)
assert.match(check({...oq,projects:'2'}),/尚差 1项/)
assert.match(check({...oq,months:'5.99'}),/尚差 0\.01个月/)
assert.match(check({semesters:'10',practice:'2'}),/四年例外/)
assert.match(check({semesters:'10',practice:'3'}),/最低授课/)
assert.match(check({course:'research'}),/研究型学位/)
assert.match(check({interview:'revise',notice:'2024-02-02',revision:'2024-03-02'}),/四周内/)
assert.doesNotMatch(check({interview:'revise',notice:'2024-02-02',revision:'2024-03-01'}),/四周内/)
assert.match(check({arch:'stage2',stageDate:'2022-03-01'}),/旧制第一阶段结果/)
assert.match(check({arch:'renew',prior:'first'}),/先完成第二阶段/)
assert.match(check({arch:'uk'}),/UK ARB/)
assert.match(check({arch:'localEPA',state:'SA'}),/所属州/)
for(const [test,score] of Object.entries({ielts:6.5,pte:61,cae:176,toefl:85})){
 const v={medium:'no',test,englishDate:'2023-01-02',[test]:String(score)}
 assert.doesNotMatch(check(v),/总分 尚差|三周年/)
 assert.match(check({...v,[test]:String(score-1)}),/总分 尚差/)
 assert.match(check({...v,englishDate:'2023-01-01'}),/三周年/)
}
const e={arch:'epa',epaProjects:'4'}
for(let i=1;i<=4;i++){
 e['map'+i]=epMap.filter(n=>(n<=16?1:n<=35?2:n<=47?3:4)===i).join(',')
 Object.assign(e,{['built'+i]:'2011-01-01',['type'+i]:'complex',['leader'+i]:'yes',['where'+i]:i===1?'au':'off',['status'+i]:'done'})
}
assert.deepEqual(matrix(profile(e)).issues,[])
assert.doesNotMatch(check(e),/十五年|补一至两个/)
assert.match(check({...e,built1:'2010-12-31'}),/十五年/)
assert.match(check({...e,where1:'off'}),/补一至两个/)
assert.match(check({...e,status2:'consent'}),/已建成复杂/)
assert.match(check({...e,map1:'1,2'}),/矩阵尚缺 PC 3/)
const csv=['country,school,code,start,end,history,replays']
for(const [i,[country,school,code,from,to,historical]] of programs.entries()){
 const verify=award=>({arch:'verify',program:'a'+i,award,submission:'2032-01-01'})
 const normal=verify((from||to||'2010').slice(0,4)+'-12-01')
 const replay=()=>evaluate(x,profile(normal),evidence)
 assert.deepEqual(replay(),replay());assert.deepEqual(replay(),replay())
 if(historical)assert.match(check(normal),/历史或停办/)
 if(from)assert.match(check(verify((+from.slice(0,4)-1)+'-12-31')),/目录所列期间之外/)
 if(to)assert.match(check(verify((+to.slice(0,4)+1)+'-01-01')),/目录所列期间之外/)
 csv.push([country,school,code,from,to,historical,3].join(','))
}
assert.equal(programs.length,83)
const match=s=>run({arch:'verify'},[],part,study+'\n'+s).inputs.gate_AACA_program
assert.equal(match('MC-ARCH'),undefined)
assert.notEqual(match('University of Melbourne MC-ARCH'),match('Curtin University MC-ARCH'))
assert.equal(match('University of Melbourne MC-ARCH\nCurtin University MC-ARCH'),undefined)
save('RewardSchool-AACA.csv','\ufeff'+csv.join('\r\n'))
console.log('AACA · 83 directory entries, 6 subjects, 144 monthly rows, OQA 49 mappings / 43 PCs and EPA 52 PCs passed')
assert.doesNotMatch(check({...oq,epaProjects:'4.1',cv:'1.2',passed:'1.5',interview:'pending'}),/须为整数/)
assert.doesNotMatch(check({...e,projects:'2.2',photoOQ:'1.2'}),/须为整数/)
assert.match(check({...e,epaProjects:'4.1'}),/项目数量须为整数/)
assert.match(check({arch:'verify',ids:'3.4'}),/须为整数/)
assert.deepEqual(oqMap,[[5,6,19,23],[7,13,34],[3,25,26],[18,24,29,30],[10,12,16,35],[12,24,28,31,32,33],[36,40],[44,46,47],[39,45],[9,48,51],[54,55,56,57,58],[1,2,15,16],[3,8,17,27,36,45]])
assert.deepEqual(epMap,[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,19,20,21,22,23,24,27,32,33,34,35,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60])
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {sources} from '../pr/architecture-data.js'
const digest=v=>createHash('sha256').update(v).digest('hex')
assert.deepEqual(programs,[["AU","University of Canberra","913AA","2007","",false],["AU","University of Canberra","B Arch","","2007",true],["AU","University of Sydney","MAARCHIT-02","2008","",false],["AU","University of Sydney","BHDARARC-01/MADARARC-01","2017","",false],["AU","University of Sydney","B Arch","","2007",true],["AU","University of New South Wales","8143","2007","",false],["AU","University of New South Wales","8144","2025","",false],["AU","University of New South Wales","B Arch","","2007",true],["AU","University of Technology Sydney","C04235","2008","",false],["AU","University of Technology Sydney","C10413","2025","",false],["AU","University of Technology Sydney","B Arch","","2007",true],["AU","University of Newcastle","12060","2009","",false],["AU","University of Newcastle","B Arch","","2009",true],["AU","Western Sydney University","3761","2021","",false],["AU","Bond University","SD-93017","2022","",false],["AU","Bond University","SD-93045","2002","",false],["AU","Bond University","B Des Arch March","","2022",true],["AU","Bond University","B Arch Studies/M Arch","","2020",true],["AU","University of Queensland","5429","2008","",false],["AU","University of Queensland","B Arch","","2008",true],["AU","Queensland University of Technology","DE83","2023","",false],["AU","Queensland University of Technology","AR49","","2010",true],["AU","Queensland University of Technology","B Arch","","2009",true],["AU","Griffith University","5558","2013","",false],["AU","Griffith University","5759","2025","",false],["AU","Griffith University","B Arc Design","","2014",true],["AU","Griffith University","B Evn Design","","2014",true],["AU","University of Adelaide","3CM021","2022","2026",false],["AU","University of Adelaide","3CM015","2008","2026",false],["AU","University of Adelaide","B Arch","","2008",true],["AU","University of Adelaide","B Arch Design Studies","","2008",true],["AU","University of South Australia","DMAE","2008","2026",false],["AU","University of South Australia","B Arch","","2009",true],["AU","Adelaide University","MAARC","2026","",false],["AU","Adelaide University","YMAAL","2025","",false],["AU","University of Tasmania","D7C","2007","",false],["AU","University of Tasmania","B Arch","","2006",true],["AU","RMIT University","MC163","2008","",false],["AU","RMIT University","B Arch","","2007",true],["AU","Deakin University","S700","2007","",false],["AU","Deakin University","D764","2025","",false],["AU","Deakin University","D306","2025","",false],["AU","Deakin University","S701","","2023",true],["AU","Deakin University","S711","","2020",true],["AU","Deakin University","B Arch","","2006",true],["AU","University of Melbourne","MC-ARCH","2016","",false],["AU","University of Melbourne","MC-ARCHENG","2016","",false],["AU","University of Melbourne","MC-ARCHUCH","2024","",false],["AU","University of Melbourne","MC-ARCHUP","2024","",false],["AU","University of Melbourne","MC-ARCHUD","2025","",false],["AU","University of Melbourne","MC-ARCLARC","2025","",false],["AU","University of Melbourne","MC-ARCHCM","2025","",false],["AU","University of Melbourne","MC-ARCPROP","2025","",false],["AU","University of Melbourne","B Arch/BPC","","2010",true],["AU","University of Melbourne","B Arch","","2012",true],["AU","Monash University","F6001","2022","",false],["AU","Monash University","F6003","2025","",false],["AU","Swinburne University of Technology","MA-ARC","2021","",false],["AU","Swinburne University of Technology","MA-ARCUD","2021","",false],["AU","University of Western Australia","25520","2008","",false],["AU","University of Western Australia","B Arch","","2012",true],["AU","Curtin University","MC-ARCH","2007","",false],["AU","Curtin University","B Arch","","2007",true],["AU","Curtin University via Open Universities Australia","OM-ARCH","2019","",false],["AU","Curtin University via Open Universities Australia","OW-ARCH","2024","",false],["AU","University of Notre Dame Australia (Fremantle)","5152","2020","",false],["NZ","Auckland University of Technology","MArch (Prof)","2020","",false],["NZ","Manukau Institute of Technology and Unitec","MARCP","2010","",false],["NZ","Manukau Institute of Technology and Unitec","BArch","","2010",true],["NZ","University of Auckland","MArch (Prof)","2009","",false],["NZ","University of Auckland","MArch (Prof) UrbDes","2016","",false],["NZ","University of Auckland","MArch (Prof) UrbPlan (Prof)","2016","",false],["NZ","University of Auckland","MArch (Prof) HerCons","","",true],["NZ","University of Auckland","BArch","","2009",true],["NZ","Victoria University of Wellington","MArch (Prof)","2010","",false],["NZ","Victoria University of Wellington","BArch","","2009",true],["NZ","Otago Polytechnic","MArchP","2025","",false],["HK","University of Hong Kong","M Arch","2010-12","2029",false],["HK","University of Hong Kong","M Arch (Design)","2022","2027",false],["HK","Chinese University Hong Kong","M Arch","2010-12","2029",false],["HK","Hong Kong Chu Hai College","M Arch","2017","2027",false],["SG","National University of Singapore","M Arch (Design)","1999-07","2028-05",false],["SG","Singapore University of Technology and Design","M Arch","2023","2028-03",false]])
assert.deepEqual(sources,["https://aaca.org.au/migration-assessments/","https://aaca.org.au/overseas-qualifications-assessment/","https://aaca.org.au/migration-assessments/verification-of-australian-accredited-architecture-qualification/","https://aaca.org.au/overseas-qualifications-assessment/apply/","https://aaca.org.au/wp-content/uploads/Accredited-Architecture-Qualifications.pdf","https://aaca.org.au/wp-content/uploads/OQA-Guide-for-Applicants-1.pdf","https://aaca.org.au/wp-content/uploads/OQA-NSCA-Statements.docx","https://aaca.org.au/wp-content/uploads/OQA-Project-Summaries.pdf","https://aaca.org.au/wp-content/uploads/OQA_Checklist-for-Applicants.docx","https://aaca.org.au/overseas-qualifications-assessment/overseas-qualification-assessment-stage-2-final-assessment/","https://aaca.org.au/wp-content/uploads/Verification-of-Australian-Accredited-Architecture-Qualification-Guide.pdf","https://aaca.org.au/mutual-recognition/united-kingdom/","https://aaca.org.au/experienced-practitioner-assessment/","https://aaca.org.au/wp-content/uploads/OQA-Guide-for-Applicants.pdf","https://aaca.org.au/mutual-recognition/united-kingdom/uk-qualifications-recognition-for-australia/","https://aaca.org.au/experienced-practitioner-assessment/local/","https://aaca.org.au/wp-content/uploads/UK-MRA-UK-qualifications-recognition.pdf","https://aaca.org.au/wp-content/uploads/EPA-Guide-for-Applicants-2.pdf","https://aaca.org.au/wp-content/uploads/EPA-Reference-Template.docx","https://aaca.org.au/wp-content/uploads/Experienced-Practitioner-Assessment-NCSA-Project-Matrix.pdf","https://aaca.org.au/wp-content/uploads/EPA-Checklist-for-Applicants.pdf"])
if(process.argv[2]){
 const hashes=["33751e1a95710692b698f00a0613aa925b0bdfdef1d60b03dffa06e59919ebdc","4a6acc67a95993395a439263da67eec4ff9806981abd8b33b3decbb388490d7d","77b97cc9965a03e1a27ba735c9ca4eb7f69a2cc0c3ebca59c7fe0d6f9ec5d6e3","8ad134ebf7d92071dcae405f1a8fbb6fbf1efa32865c346ee126f1a4f9e1f962","0a1d424c0980675b098cd601dff8f10f273799b240525ad12b2a34f60d606ca6","dbd096d191e00405cbb70046bc7e59b82392a1e4402deba70bc9bc1a77d7526e","2a496df4c349df479de097d3c6aa0df930d1f2a4368fd38d164e26d3a7a54dfe","224febd4b182b7baff44263e53051f29f53aa453b9847b2a7137bcf4241ff027","b97dc6a4c784ba21b03165ffa06132b3c5e37a605efb8962faa98e70d0ad2135","01c063c5bce7b35eefb2db972c5ee072292c38d7005b443e622556a4793938b4","0b8d016d99356a19625cbcdf591f04035dcf7355cafb8b05dda6b70c4839ae2f","84dd17d1b643b8713ffce786fcbb19ef5191ce0007cc6d4c964085be2280af64","632ee926268b62cf7b56b0f7c832b6705ef1b8e8fa5ce3c75630ed8758f52405","4498dd693b531f668a4cfd0a733e58276f33f8ce941387865e847cd100ca39de","1cf6e7d414299f92d85026fcfdb22ce8c27d4400dec00ec0ab9e6e67f3bd8066","f5f6c4515a1da17c0293f7e43820f423d14f67081e38aff357bfcda8ed9a54c5","3e2e9d20001f506c51f2862f86d821f3f9bb1a4ec38342d1ce49d17983244643","03ebbc395635f0a6a107590907c6f91e05a8956d98e79a03902077828f668596","c7af4d7105d2f0328fe65d189b64f48b9c12c8b47984f3ce0504439cb3a19f98","a34ef818014283489d9cb1d98bfac61b5cd2c526bea44f31a7be042bdb2d6f16","9a1134b42f8f2c2a01b395fc079aa28a889b66d73fa67d4fea854e13590923bf"]
 for(const [i,url] of sources.entries()){
  const ext=url.endsWith('/')?'html':url.split('.').pop()
  assert.equal(digest(readFileSync(process.argv[2]+'/org/AACA-'+i+'.'+ext)),hashes[i],url)
 }
 console.log('AACA · 21 source snapshots verified')
}
