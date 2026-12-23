import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate,rules,ruleVersion,quantifiedMigration} from '../pr/rules.js'
import {analyse,prepare,initialise,recommendInputs,allResults} from '../pr/assessment-record.js'
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {stabilise} from '../pr/structure.js'
import {osteoEvidence,osteoSources,awards,uk} from '../pr/osteopathy.js'
const hashes=["fb8f34c8bd1f2655d5cbc2d0c4fef50f754b45d4108dc82cbfef458e6fac5223","bea089997cc068d0e02da1bf23676eca39caeb4995b55b4c38ccdc2c987d49c6","7e6eb74c48cb372f4d8c9e398fe783b6e60567438bf667f7183f632a9fcba305","1e1b7bed58284cb83a9622937b2ec2d1e28c8dcd40f335fce5a8c69432edae36","7855d4978b256c852ae7456a8dea7eb0081f97fb26802c9f4c7c1cc203e8364f","9389498cf588b50f4a0fb68a00db61b71d33f49fcd30e4fa71a2875c77b10847","ea43793c4c7a02c8f61e618b146917de536fc6212fc657063822e97158ad862c","c54965d04959a3ab696bf5a41795f6d33e07c5fa4a5dd84558209e2adb6858e2","82178c0e076bc1fc4a8ac69d8b7aa12ad5a1b17dc9dfbf35cfa922d681e05cdc","0a1b922a7c7b70b11087a62c415e5a3e81d55980670e7f9ac2f32a35fc0fae9a"]
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const x=all.find(x=>x.codes['2022']==='252112')
const prefix='gate_AOAC_',fields=rules(x,evidence)[0].fields
assert.equal(quantifiedMigration(rules(x,evidence)[0]),false)
assert.equal(new Set(fields.map(f=>f.key)).size,fields.length)
const profile=v=>({authority:'AOAC',confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries(v).map(([k,t])=>[prefix+k,String(t)]))})
const base={basis:'degree',award:'vu',ausUni:'yes',timing:'no',recency:'skip',application:'yes',submission:'2025-08-01',awardDate:'2024-06-01',identity:'yes',evidence:'yes',initial:'yes',registrationProof:'yes',certifier:'jp',endorse:'yes',pdf:'yes',count:20,size:5,outcome:'suitable',decision:'2025-09-01',visaDay:'2025-09-02'}
const reg={basis:'reg',current:'yes',window:'yes',from:'2025-01-01',asAt:'2025-08-01',until:'2026-01-01',standing:'yes'}
const prep={basis:'pending',licences:'yes',englishRoute:'ielts',taken:'2024-06-06',ieltsTotal:7,ielts0:7,ielts1:7,ielts2:7,ielts3:7,englishProof:'yes',desktop:'2025-12-04',desktopProof:'yes',obeDate:'2026-03-22',obe:80,obeProof:'yes'}
const supervised={monitor:'done',granted:'2026-04-01',start:'2026-04-01',through:'2026-09-30',continuous:'yes',month3:'yes',month6:'yes'}
const cap={...prep,route:'cap',gosc:'yes',school:'londonM',review:'yes',attempt:'one',provisional:'2026-03-28',supervisors:'yes',...supervised}
const tt={basis:'pending',route:'tt',nzReg:'precept',...supervised}
const spa={...prep,route:'spa',level:'yes',standingOverseas:'yes',book:'yes',hours:'yes',stage:'obe',writtenDate:'2026-03-02',written:50,writtenPass:'yes',paid:'2026-04-06',firstMonday:'2026-04-20',onlineDate:'2026-04-24',onlinePass:'yes',request:'2026-05-05',limited:'2026-06-01',clinicDate:'2026-06-05',limitedProof:'yes',writing:'yes',cex1:'yes',cex2:'yes',cex3:'yes',clinicPass:'yes',obeDate:'2026-07-23'}
for(const n of [2,3,5,6,7])Object.assign(spa,{['min'+n]:n===6?4:3,['yes'+n]:'yes'})
const run=v=>evaluate(x,profile({...base,...v}),evidence)[0]
const issues=v=>run(v).issues.join('\n')
for(const v of [{},reg,cap,spa,tt]){
 const r=run(v)
 assert.equal(r.issues.length,v.basis==='pending'?1:0,JSON.stringify(r.issues))
 if(v.basis==='pending')assert.match(r.issues[0],/先核注册/)
 for(let i=0;i<2;i++)assert.deepEqual(run(v),r)
}
assert.match(issues({count:21}),/附件总数/)
assert.match(issues({count:1.5}),/整数/)
assert.match(issues({size:5.001}),/最大单份/)
assert.match(issues({size:0}),/正数/)
assert.match(issues({visaDay:'2025-08-31'}),/签证递交前/)
assert.match(issues({...reg,until:'2025-07-31'}),/已到期/)
assert.match(issues({basis:'unitec',anzoc:'yes'}),/书面确认/)
assert.match(issues({award:'other'}),/表外/)
assert.match(issues({...cap,provisional:'2026-06-05'}),/六个月期限/)
assert.match(issues({...cap,through:'2026-09-29'}),/不足六个月/)
assert.match(issues({...cap,month3:'no'}),/缺三个月/)
assert.doesNotMatch(issues({...tt,month3:'no'}),/缺三个月/)
assert.match(issues({...tt,month6:'no'}),/缺六个月/)
assert.match(run({...cap,obe:79,attempt:'two'}).details.join(' '),/转入 SPA/)
assert.match(issues({...spa,desktop:'2025-12-05'}),/常规笔试/)
assert.match(issues({...spa,paid:'2026-04-07'}),/提前至少两周/)
assert.match(issues({...spa,request:'2026-05-06'}),/不足一个月/)
assert.match(issues({...spa,limited:'2026-06-06'}),/实操前/)
assert.match(issues({...spa,written:49}),/尚差 1分/)
assert.match(issues({...spa,obe:79.99}),/尚差 0.01%/)
assert.match(issues({...spa,obeDate:'2027-12-05'}),/超过两年/)
assert.match(issues({...spa,taken:'2023-08-01'}),/指南两年/)
assert.match(issues({...spa,taken:'2022-08-01'}),/三年边界/)
for(const n of [2,3,5,6,7]){
 assert.match(issues({...spa,['min'+n]:2}),/尚差 1分/)
 assert.match(issues({...spa,['yes'+n]:'no'}),/能力项/)
}
for(const n of [0,1,2,3])assert.match(issues({...cap,['ielts'+n]:6.5}),/尚差 0.5分/)
for(const method of ['pte','toefl','oet'])assert.match(issues({...cap,englishRoute:method}),/适用性须由 AOAC/)
assert.equal(issues({...spa,basis:'degree',obe:0,written:0,ielts0:0}),'')
assert.equal(issues({...spa,stage:'written',obe:0,min2:0}),issues(spa))
const csv=['version,code,source,program,start,end,note']
assert.equal(Object.keys(awards).length,5)
assert.equal(Object.keys(uk).length,12)
for(const [award,name] of Object.entries(awards)){
 if(award!=='unitec')assert.equal(issues({award}),'')
 csv.push([ruleVersion,252112,'1A',name,'','',''].join(','))
}
for(const [school,[name,start,end,flag]] of Object.entries(uk)){
 const d=start.length===7?start+'-01':start
 const v={...cap,school,awardDate:d}
 assert.doesNotMatch(issues(v),/超出当前/)
 assert.match(issues({...v,awardDate:new Date(Date.parse(d)-86400000).toISOString().slice(0,10)}),/超出当前/)
 if(end)assert.match(issues({...v,awardDate:'2032-01-01'}),/超出当前/)
 if(flag==='待审批')assert.match(issues(v),/待批准/)
 csv.push([ruleVersion,252112,'GOsC',name,start,end,flag].join(','))
}
const docs=['osteo','osteo-english'].map(k=>readFileSync(new URL('./demo-'+k+'.txt',import.meta.url),'utf8').trim().replaceAll('\r',''))
const go=()=>{
 const draft=stabilise(docs.join('\n'),docs,[])
 const values=k=>draft.values.filter(r=>r.key===k).map(r=>r.text).join(' · ')
 const p={...profile({basis:'pending',route:'spa'}),other:values('other'),english:values('english')}
 const report=analyse(x,p,prepare('',''),{asOf:'2026-11'})
 return [report.osteo,recommendInputs(report,p),p]
}
const [r,inputs,form]=go()
assert.deepEqual(r.issues,[])
assert.equal(r.rows.length,26)
assert.equal(Object.keys(inputs).length,26)
for(const [name,v] of Object.entries(inputs))assert.equal(v,String(({...base,...spa})[name.slice(prefix.length)]),name)
for(let i=0;i<2;i++)assert.deepEqual(go(),[r,inputs,form])
const conflict=osteoEvidence({...form,other:form.other+' · AOAC OBE: 75% · AOAC Stage 4: 2026-02-30'})
assert.equal(conflict.issues.length,2)
assert(!conflict.inputs.gate_AOAC_obe)
assert(!conflict.inputs.gate_AOAC_clinicDate)
const dates89={Application:'submission','Award date':'awardDate','Stage 1':'desktop','Stage 2':'writtenDate','Stage 3':'onlineDate','Stage 4':'clinicDate','Stage 5':'obeDate','OBE date':'obeDate','Limited application':'request','Limited approval':'limited','Online booking':'paid','First Monday':'firstMonday','Provisional application':'provisional','Registration approved':'granted','Supervision start':'start','Supervision through':'through','Migration outcome':'decision','申請日':'submission','毕业日':'awardDate'}
for(const [label,key] of Object.entries(dates89)){
 for(const date of ['2024/2/29','29/02/2024','29 February 2024','29-Feb-2024','February 29, 2024','2024年2月29日']){
  const line='AOAC '+label+': '+date
  const trial=()=>{
   const other=stabilise(line,[line],[]).values.filter(v=>v.key==='other').map(v=>v.text).join(' · ')
   return osteoEvidence({other})
  }
  const res=trial()
  for(let i=0;i<2;i++)assert.deepEqual(trial(),res)
  assert.equal(res.inputs[prefix+key],'2024-02-29',line)
 }
 for(const value of ['02/03/2024','29 February 2023','31 June 2024','2024-02-29 pending']){
  const other='AOAC '+label+': '+value+' · AOAC '+label+': 29 February 2024'
  const report=osteoEvidence({other})
  assert(!report.inputs[prefix+key])
  assert.match(report.issues.join(' '),/YYYY-MM-DD/)
 }
}
for(const [bad,key] of [['Stage 2: 101%','written'],['Stage 5 score: 110/100','obe'],['OSCE station 2 minimum: 5/4','min2']]){
 const trial=osteoEvidence({...form,other:form.other+' · AOAC '+bad})
 assert(!trial.inputs[prefix+key])
 assert.equal(trial.inputs[prefix+'writtenDate'],inputs[prefix+'writtenDate'])
 assert.equal(trial.inputs[prefix+'obeDate'],inputs[prefix+'obeDate'])
 assert.equal(trial.issues.length,1)
}
for(const overrides of [{gate_AOAC_basis:'degree'},{gate_AOAC_route:'cap'},{other:form.other+' · AOAC Form 1A'}])assert.deepEqual(osteoEvidence({...form,...overrides}).inputs,{})
assert(!osteoEvidence({...form,gate_AOAC_englishRoute:'pte'}).inputs.gate_AOAC_taken)
const branch=[...allResults(prepare('',''),'2026-11',form)].find(([,[[name]]])=>name===x.name)[1][1][0]
assert.deepEqual(branch.osteo,r)
if(process.argv[2]){
 assert.equal(osteoSources.length,10)
 for(const [i,url] of osteoSources.entries())assert.equal(createHash('sha256').update(readFileSync(process.argv[2]+'/org/AOAC-'+i+(url.endsWith('.pdf')?'.pdf':'.html'))).digest('hex'),hashes[i],url)
 writeFileSync(process.argv[2]+'/RewardSchool-AOAC.csv','\ufeff'+csv.join('\n')+'\n')
}
console.log('AOAC 252112 · Form 1A, CAP, SPA, TTMR, 17 courses, dates, scores, 26 evidence rows × 3 and full batch checked')
