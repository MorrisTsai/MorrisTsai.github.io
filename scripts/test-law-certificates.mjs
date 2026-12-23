import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {localDraft} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const regions={NSW:'New South Wales',VIC:'Victoria',QLD:'Queensland',ACT:'the Australian Capital Territory',NT:'the Northern Territory',SA:'South Australia',TAS:'Tasmania',WA:'Western Australia'}
const table=[['版本','職業','州別','順序','案例','證明','邀請生效','邀請截止','目標生效','目標截止','待核原因','逐欄重播','合成測試原文','輸入條件差異']]
const k='gate_Legal_'
for(const x of all.filter(x=>x.authorities[0]?.startsWith('Legal')))for(const [state,name] of Object.entries(regions))for(const reverse of [false,true]){
 const admission=['Supreme Court of '+name,'Certificate of Admission','Date of Admission: 2024-02-29']
 const old=['Australian Legal Practising Certificate','Jurisdiction: '+state,'Valid from: 2023-07-01','Valid until: 2024-06-30']
 const next=[state+' '+x.name+' Practising Certificate','Commencement date: 2024-07-01','Expiry date: 2025-06-30']
 const test=(label,docs,extra={})=>{
  const run=()=>{
   const normal=(reverse?[...docs].reverse():docs).map(d=>mask(d.join('\n')))
   const {fields}=localDraft({normal,categories:normal.map(()=>'proof'),local:[]},false)
   const p={...fields,authority:x.authorities[0],admitted:'yes',confirm0_0:'yes',...Object.fromEntries(Object.entries({window:'yes',timing:'yes',asAt:'2024-12-15',inviteDate:'2024-04-01',invited:'yes',standing:'yes',admissionScope:'yes',...extra}).map(([key,value])=>[k+key,value]))}
   const report=analyse(x,p,prepare('',''),{asOf:'2026-11'})
   const inputs=recommendInputs(report,p)
   for(const key of ['admitted','admissionScope','invited','standing','renewalProof'])assert(!inputs[key]&&!inputs[k+key])
   const evaluateAs=renewalProof=>evaluate(x,{...inputs,...p,[k+'renewalProof']:renewalProof},evidence,report)[0]
   return {report,fields,inputs,pending:evaluateAs(''),yes:evaluateAs('yes'),no:evaluateAs('no')}
  }
  const v=run()
  for(let i=0;i<2;i++)assert.deepEqual(run(),v)
  const r=v.report.admission.certificates
  const dates=['issued','expiry','from','until'].map(id=>v.inputs[k+id]||'')
  table.push([ruleVersion,x.name,state,reverse?'逆序':'正序',label,v.inputs[k+'proof']||'',...dates,r?.issues.join(' / ')||'','一致',v.fields.other||'',Object.entries(extra).map(([k,v])=>k+'='+v).join(' / ')])
  return {...v,r,dates}
 }
 const dates=['2023-07-01','2024-06-30','2024-07-01','2025-06-30']
 for(const docs of [[admission],[admission,admission],[[state+' 律師准入證書','准入日期：2024年2月29日']]]){
  const t=test('法院准入',docs)
  assert.deepEqual(t.dates,['2024-02-29','','2024-02-29',''],JSON.stringify(t.fields))
  assert.equal(t.inputs[k+'proof'],'certificate')
  assert.equal(t.inputs[k+'jurisdiction'],state)
  assert.deepEqual(t.pending.issues,[])
 }
 for(const docs of [[old,next],[old,next,next],[old,old,next]]){
  const t=test('跨期續證',docs)
  assert.deepEqual(t.dates,dates,JSON.stringify(t.r))
  assert.equal(t.inputs[k+'jurisdiction'],state)
  assert.equal(t.inputs[k+'proof'],'practice')
  assert.deepEqual(t.yes.issues,[])
  for(const result of [t.pending,t.no])assert.match(result.issues.join('/'),/续期记录/)
  assert(t.r.rows.every(r=>!r.admitted))
 }
 assert.deepEqual(test('選准入',[admission,old,next],{proof:'certificate'}).dates,['2024-02-29','','2024-02-29',''])
 assert.deepEqual(test('選執業',[admission,old,next],{proof:'practice'}).dates,dates)
 for(const docs of [[admission,old],[admission.slice(0,2),admission.slice(2)],[old.slice(0,3),old.slice(3)],[old.slice(0,2),old.slice(2)],[old.concat(next)],[[...old,'Date of Admission: 2024-02-29']],[[...old,'State: '+(state==='NSW'?'VIC':'NSW')]],[[...admission.slice(0,2),'Date of Issue: 2024-02-29']],[[...admission.slice(0,2),'Admission date: 2025-02-29']],[[...admission.slice(0,2),'Admission date: 02/03/2024']],[[...admission.slice(0,2),'Admission date: 2024-02-29','Admission date: 2024-03-01']],[[...old.slice(0,3),'Valid until: 2022-06-30']],[[old[0],'State: Ontario',...old.slice(2)]],[['Practising Certificate','State: '+state,...old.slice(2)]]]){
  const v=test('拒絕拼接或衝突',docs)
  assert.deepEqual(v.dates,['','','',''],JSON.stringify(docs))
  assert(v.r.issues.length)
  assert(v.yes.issues.includes(v.r.issues[0]))
 }
 const official=['Australian Practising Certificate','Law Society of New South Wales',...old.slice(2)]
 if(state==='NSW'){
  const nsw=test('公會名稱辨識',[official])
  assert.equal(nsw.inputs[k+'jurisdiction'],'NSW')
  assert.equal(nsw.inputs[k+'proof'],'practice')
  assert.deepEqual(nsw.dates,[...dates.slice(0,2),...dates.slice(0,2)])
  assert.deepEqual(test('非律師執業證書',[[official[0],'State: NSW',...old.slice(2)]]).dates,['','','',''])
  assert.deepEqual(test('州別不符',[[...official,'State: VIC']]).dates,['','','',''])
 }
 const mismatch=test('手動日期衝突',[admission],{issued:'2024-03-01'})
 assert.match(mismatch.yes.issues.join(' '),/日期不同/)
 assert.match(test('未准入',[admission],{inviteDate:'2024-02-28'}).yes.issues.join(' '),/早于准入/)
 assert.match(test('同日邊界',[admission],{inviteDate:'2024-02-29'}).yes.issues.join(' '),/边界/)
 assert.match(test('已過期',[old],{inviteDate:'2024-07-01'}).yes.issues.join(' '),/已过期/)
 assert.match(test('無日期覆蓋',[old,next],{asAt:'2025-07-01'}).yes.issues.join(' '),/缺覆盖/)
 assert.match(test('期間重疊',[old,[next[0],'Valid from: 2024-03-01',next[2]]]).yes.issues.join(' '),/重叠/)
 assert(!test('非准入證書',[['Certificate of Compliance','Bachelor of Laws','Admission date: 2024-02-29']]).r)
}
assert.equal(table.length,941)
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-law-certificates.csv'),'\ufeff'+table.map(r=>r.map(v=>JSON.stringify(v)).join(',')).join('\r\n'))
console.log(ruleVersion,table.length-1,'legal certificate cases × 3, 8 jurisdictions and both legal roles passed')
