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
const table=[['版本','職業','分區','順序','情境','邀請日','目標日','邀請證書生效','邀請證書到期','目標證書生效','目標證書到期','證書警示','逐項比對']]
for(const x of all.filter(x=>['CMBA','PodBA'].includes(x.authorities[0]))){
 const a=x.authorities[0],k='gate_'+a+'_'
 const groups=x.name==='Acupuncturist'?[['acu','acupuncturist','針灸師']]:a==='PodBA'?[['general','podiatrist','足病醫師']]:[['herbal','Chinese herbal medicine practitioner','中藥執業師'],['dispense','Chinese herbal dispenser','中藥調劑師']]
 for(const [division,en,cn] of groups)for(const reverse of [false,true]){
  const old=[a+' General registration: '+en,a+' Registration start: 2024-01-01',a+' Registration expiry: 2024-12-31']
  const next=['Ahpra 一般註冊：'+cn,'Ahpra 註冊生效日：2025-01-01','Ahpra 註冊到期日：2025-12-31']
  const before='2024-02-29',after='2025-06-15'
  function check(scenario,docs,inviteDate=before,asAt=after,opts={}){
   const run=()=>{
    const normal=(reverse?[...docs].reverse():docs).map(d=>mask(d.join('\n')))
    const {fields}=localDraft({normal,local:[],categories:normal.map(()=>'proof')},false)
    const p={...fields,authority:a,cmReg:'yes',confirm0_0:'yes',confirm0_1:'yes',...Object.fromEntries(Object.entries({timing:'yes',inviteDate,window:'yes',asAt,standing:'yes',discipline:'yes',board:'yes',general:'yes',...opts}).map(([id,v])=>[k+id,v]))}
    const r=analyse(x,p,prepare('',''),{asOf:'2026-11'})
    const inputs=recommendInputs(r,p)
    const f={...p,...inputs}
    const issues=renewalProof=>evaluate(x,{...f,[k+'renewalProof']:renewalProof},evidence,r)[0].issues.join(' ')
    assert.equal(inputs[k+'renewalProof'],undefined)
    return {r,fields,inputs,pending:issues(''),confirmed:issues('yes'),missing:issues('no')}
   }
   const result=run()
   for(let i=0;i<2;i++)assert.deepEqual(run(),result)
   const dates=['issued','expiry','from','until'].map(key=>result.inputs[k+key]||'')
   const warnings=result.r.registration.evidence.certificateIssues.join(' / ')
   table.push([ruleVersion,x.name,division,reverse?'逆序':'正序',scenario,inviteDate,asAt,...dates,warnings,'一致'])
   return {...result,dates,warnings}
  }
  const years=['2024-01-01','2024-12-31','2025-01-01','2025-12-31']
  for(const docs of [[old,next],[old,old,next],[old,next,next]]){
   const t=check('續證',docs)
   assert.deepEqual(t.dates,years)
   assert.equal(t.inputs[k+'division'],division)
   assert.equal(t.warnings,'')
   assert.match(t.pending,/日期不同/)
   assert.match(t.missing,/日期不同/)
   assert.equal(t.confirmed,'')
  }
  for(const i of ['2023-12-31','2024-01-01',before,'2024-12-31','2025-01-01',after,'2025-12-31','2026-01-01']){
   for(const j of [before,after,'2026-01-01']){
    const pair=s=>s.startsWith('2024')?years.slice(0,2):s.startsWith('2025')?years.slice(2):['','']
    const v=check('日期覆蓋',[old,next],i,j)
    assert.deepEqual(v.dates,[...pair(i),...pair(j)])
    if(!pair(i)[0]||!pair(j)[0])assert.match(v.warnings,/未找到/)
    if(years.includes(i))assert.match(v.confirmed,/边界/)
   }
  }
  for(const docs of [[old.slice(0,2),old.slice(2)],[old.slice(0,1),next.slice(1)],[old,next.slice(1)],[old,[...next,'Ahpra Registration expiry: 2026-01-01']],[old,[...next,'Ahpra Registration start: 2025-02-30']],[old,[next[0],next[2],next[1].replace('2025','2026')]],[old,['Ahpra General registration: unknown']],[old,[a+' General registration: '+(a==='CMBA'?'podiatrist':'acupuncturist'),...next.slice(1)]],[old.concat(next)]]){
   const t=check('拒絕拼接',docs)
   assert.deepEqual(t.dates,['','','',''],JSON.stringify(docs))
   assert(!t.inputs[k+'division'])
   assert(t.warnings)
  }
  const heading='Certificate of general registration as '+(division==='acu'?'an ':'a ')+en+'.'
  const unlabelled=[heading,'Registration start date: 2024-01-01','Registration expiry date: 2024-12-31']
  for(const prefix of ['',a+' ','Ahpra: ']){
   const title=prefix+heading
   for(const page of [[title,...unlabelled.slice(1)],['Registration valid from: 2024-01-01','Registration valid until: 2024-12-31',title]]){
    const t=check('完整證書標題',[page,next])
    assert.deepEqual(t.dates,years,t.fields.other)
    assert.equal(t.inputs[k+'division'],division)
    assert.equal(t.confirmed,'')
   }
  }
  const otherDate=check('獨立日期無證書',[unlabelled,['Registration expiry: 2030-06-30']],before,before)
  assert.deepEqual(otherDate.dates,[...years.slice(0,2),...years.slice(0,2)])
  const partial=check('完整標題缺起日',[unlabelled.slice(0,1),unlabelled.slice(1)])
  assert.deepEqual(partial.dates,['','','',''])
  const mixed=check('機構混雜',[[...unlabelled,'Certificate of general registration as '+(a==='CMBA'?'a podiatrist':'an acupuncturist')]])
  assert.deepEqual(mixed.dates,['','','',''])
  assert.match(mixed.warnings,/不同注册机构/)
  const overlap=check('重疊',[old,[next[0],next[1].replace('2025','2024'),next[2]]])
  assert.deepEqual(overlap.dates,['','',...years.slice(2).map(s=>s.replace('2025-01','2024-01'))])
  assert.match(overlap.warnings,/重叠/)
  assert.deepEqual(check('只核對邀請日',[old,next],before,after,{window:'no'}).dates,[...years.slice(0,2),'',''])
  assert.deepEqual(check('只核對目標日',[old,next],before,after,{timing:'no'}).dates,['','',...years.slice(2)])
 }
}
assert.equal(table.length,385)
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-registration-intervals.csv'),'\ufeff'+table.map(r=>r.map(v=>JSON.stringify(v)).join(',')).join('\r\n'))
console.log(ruleVersion,table.length-1,'registration scenarios ×3, four divisions, both orders, exact dates, proof and split-file checks passed')
