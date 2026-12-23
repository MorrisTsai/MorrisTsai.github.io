import assert from 'node:assert/strict'
import {validitySources} from '../pr/criteria.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import catalog from '../pr/catalog.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
const reports=[['版本','清冊序號','職業','機構','分支','類別','期限核對依據','效期來源範圍','邀請日','60 天參考日','第 59 天簽發','第 60 天簽發','第 61 天簽發','官方來源']]
const credentials=[['版本','職業','機構','日期測試','模擬設定','日期核對訊息','重跑次數']]
let covered=0,vet=0,trade=0,manual=0
for(const [i,x] of catalog.occupations.entries()){
 const visas=x.visas.filter(k=>['189','190','491S','491F'].includes(k))
 if(visas.length)covered++
 for(const g of rules(x,evidence)){
  const prefix='gate_'+g.a.split(' ')[0]+'_'
  const question=g.fields.find(f=>f.key===prefix+'timing')
  assert.equal(!!question,!!visas.length,x.name)
  if(!question)continue
  const proof=['MedBA','CMBA','PodBA'].includes(g.a)||g.a.startsWith('Legal')
  const run=(extra={},base={})=>{
   const p={authority:g.name,...(g.a==='TRA'?{traPath:'msa',gate_TRA_outcomeType:'msa'}:{}),...(g.a==='AOAC'?{gate_AOAC_basis:'reg'}:{}),...base}
   for(const [k,v] of Object.entries({timing:'yes',inviteDate:'2024-02-01',issued:'2024-01-01',...extra}))p[prefix+k]=v
   const result=evaluate(x,p,evidence).find(r=>r.name===g.name)
   return {issues:result.issues.join(' / '),details:result.details.join(' / '),first:result.issues[0]}
  }
  if(['AOAC','PodBA','CMBA'].includes(g.a)||g.a.startsWith('Legal')){
   const osteo=g.a==='AOAC',law=g.a.startsWith('Legal')
   const ok=osteo?{basis:'degree',outcome:'suitable',decision:'2024-01-01',expiry:'2024-12-31'}:{
    window:'yes',from:'2024-01-01',until:'2024-12-31',asAt:'2024-02-01',expiry:'2024-12-31',standing:'yes',
    ...(law?{proof:'practice',invited:'yes'}:{general:'yes',division:g.a==='PodBA'?'general':x.name==='Acupuncturist'?'acu':'herbal'})
   }
   for(const [label,settings,pattern] of [
    ['日期相符',ok,/邀请时点未发现日期冲突/],
    ['證明尚缺',{...ok,...(osteo?{outcome:'submitted'}:law?{proof:'pending'}:{division:'pending'})},/暂停/],
    ['兩欄日期衝突',{...ok,...(osteo?{decision:'2023-12-01'}:{from:'2023-12-01'})},/签发日冲突|续期记录/],
    ['已過有效期',{...ok,expiry:'2024-01-31',...(!osteo?{until:'2024-01-31'}:{})},/邀请时证明已过期/]
   ]){
    const snapshot=run(settings)
    for(let i=1;i<3;i++)assert.deepEqual(run(settings),snapshot)
    const actual=(settings===ok?snapshot.details:snapshot.issues).split(' / ').find(s=>pattern.test(s))
    assert(actual,x.name+' '+label+' '+JSON.stringify(snapshot))
    if(settings!==ok)assert.doesNotMatch(snapshot.details,/邀请时点未发现/)
    credentials.push([ruleVersion,x.name,g.a,label,JSON.stringify({inviteDate:'2024-02-01',issued:'2024-01-01',...settings}),actual,3])
   }
  }
  if(g.a==='AOAC'){
   for(const outcome of ['prepare','submitted','pending']){
    assert.match(run({outcome}).issues,/暂停评估函效期/)
    assert.doesNotMatch(run({outcome}).details,/评估期限参考边界|邀请时点未发现/)
   }
   assert.match(run({outcome:'suitable',decision:'2024-01-02'}).issues,/签发日冲突/)
  }
  if(g.a.startsWith('Legal')||['CMBA','PodBA'].includes(g.a)){
   const absent=run(g.a.startsWith('Legal')?{proof:'pending'}:{division:'pending'})
   assert.match(absent.issues,/暂停邀请时点证明核对/)
   assert.doesNotMatch(absent.details,/邀请时点未发现/)
   assert.match(absent.details,/第 60 天参考日/)
   const conflict=run({window:'yes',from:'2023-01-01',until:'2024-01-02'})
   assert.match(conflict.issues,/续期记录/)
   assert.doesNotMatch(conflict.details,/邀请时点未发现/)
   if(g.a.startsWith('Legal'))assert.match(run({proof:'practice'}).issues,/执业证书有效期/)
  }
  for(const v of visas)assert(question.label.includes(v.slice(0,3)))
  assert.match(run().details,/第 60 天参考日 · 2024-04-01/)
  assert.doesNotMatch(run({timing:'no'}).details,/第 60 天参考日/)
  if(g.a==='TRA')assert.doesNotMatch(run({},{traPath:'psa'}).details,/第 60 天参考日/)
  assert.match(run({issued:'2024-02-29',expiry:'2024-01-20'}).issues,/早于签发/)
  assert.match(run({expiry:'2024-01-31'}).issues,/邀请时证明已过期/)
  assert.match(run({expiry:'2024-02-01'}).issues,/边界日期/)
  assert.match(run({invitationEnd:'2024-01-31'}).issues,/递交截止日早于/)
  for(const field of ['invitationEnd','visaDay','issued','expiry','inviteDate']){
   const bad=run({[field]:'2024-02-30'})
   assert.match(bad.issues,/日期无效/)
   assert.doesNotMatch(bad.details,/邀请时点未发现日期冲突|评估期限参考边界/)
   assert.equal(bad.details.includes('第 60 天参考日'),['expiry','issued'].includes(field))
   if(g.a==='AOAC'&&field==='visaDay')assert.match(run({timing:'no',visaDay:'2024-02-30'}).issues,/日期无效/)
   else for(const stale of ['2024-02-30','2023-05-01','2028-01-01']){
    assert.deepEqual(run({timing:'no',[field]:stale}),run({timing:'no'}),g.name+' '+field)
   }
  }
  assert.match(run({inviteDate:'2024-12-31'}).details,/第 60 天参考日 · 2025-03-01/)
  assert.equal(g.fields.filter(f=>f.key===prefix+'visaDay').length,1)
  assert.match(run({visaDay:'2024-01-31'}).issues,/递交日早于本次邀请/)
  assert.match(run({visaDay:'2024-03-31'}).details,/距邀请 59 天，距较早截止参考日 1 天/)
  assert.match(run({visaDay:'2024-04-01'}).issues,/递交日处于邀请期边界/)
  assert.match(run({visaDay:'2024-04-02'}).issues,/递交日晚于邀请信期限/)
  assert.match(run({visaDay:'2024-03-02',invitationEnd:'2024-03-01'}).issues,/递交日晚于邀请信期限/)
  assert.match(run({visaDay:'2024-03-02',issued:'2024-03-03'}).issues,/递交早于评估签发/)
  assert.match(run({visaDay:'2024-03-02',issued:'2024-03-02'}).issues,/递交与签发或生效同日/)
  assert.match(run({visaDay:'2024-03-02',expiry:'2024-03-01'}).issues,/递交日已达或超过原信截止日/)
  if(g.a==='TRA'){
   trade++
   assert.match(run({outcomeType:''}).issues,/暂停评估信效期试算/)
   assert.doesNotMatch(run({outcomeType:''}).details,/评估期限参考边界/)
   assert.match(run({outcomeType:'other',issued:''}).issues,/缺正式移民评估结果/)
   assert.match(run({outcomeType:'os'}).issues,/与所选 TRA 项目不一致/)
   assert.doesNotMatch(run({outcomeType:'other'}).details,/评估期限参考边界/)
   assert.match(run({issued:'2021-03-01',visaDay:'2024-03-02'}).issues,/递交日已达或超过评估期限/)
   const routes=Object.keys(g.fields.find(f=>f.key==='traPath').values)
   for(const traPath of routes.filter(v=>['jrp','os1','os2','msa'].includes(v))){
    const outcomeType=traPath.startsWith('os')?'os':traPath
    if(traPath==='jrp')assert.match(run({outcomeType,stage:'work'},{traPath}).issues,/尚在 JRE/)
    assert.match(run({outcomeType,stage:'final'},{traPath}).details,/邀请时点未发现日期冲突/)
   }
  }
  if(g.a==='APC'){
   assert(!g.fields.some(f=>f.key===prefix+'letterLimit'))
   assert.match(run().details,/邀请时点未发现/)
   assert.match(run({expiry:'2024-05-01'}).issues,/APC 技能评估证书通常不设截止日/)
   assert.match(run({issued:'2021-01-31'}).issues,/已超过三年/)
  }
  if(g.a==='AMSA'){
   assert.match(run({stage:'oral'}).issues,/临时函不能代替/)
   assert.match(run({stage:'final',hasFinal:'yes',finalDate:'2023-12-31'}).issues,/最终函签发日与邀请核对栏不一致/)
  }
  if(g.a==='CCEA'){
   assert.match(run({route:'board'}).issues,/考试不能替代/)
   assert.match(run({route:'exam',letter:'2023-12-31'}).issues,/第一阶段结果函日期与邀请核对栏不一致/)
  }
  if(g.fields.some(f=>f.key===prefix+'letterLimit')){
   manual++
   assert.match(run().issues,/待核 · 已核对本次评估信/)
   assert.doesNotMatch(run().details,/邀请时点未发现/)
   assert.match(run({letterLimit:'yes'}).details,/符合（本人已核實） · 已核对本次评估信/)
   assert.match(run({letterLimit:'no'}).issues,/未满足或缺件 · 已核对本次评估信/)
   assert.doesNotMatch(run({expiry:'2024-01-31',letterLimit:'yes'}).details,/已核对本次评估信/)
   assert.match(run({expiry:'2024-01-31',letterLimit:'yes'}).issues,/邀请时证明已过期/)
  }
  const post=['2024-03-31','2024-04-01','2024-04-02'].map(issued=>run({issued}))
  assert.deepEqual(post,['2024-03-31','2024-04-01','2024-04-02'].map(issued=>run({issued})))
  if(proof){
   for(const r of post)assert.match(r.first,/尚未生效/)
  }else{
   assert.match(post[0].first,/第 59 天.*可能适用/)
   assert.match(post[1].first,/第 60 天.*截止边界/)
   assert.match(post[2].first,/第 61 天.*超出/)
   assert.match(run({issued:'2024-03-31',invitationEnd:'2024-03-30'}).issues,/第 59 天.*超出/)
   assert.match(run({issued:'2024-03-31',invitationEnd:'2024-03-31'}).issues,/第 59 天.*截止边界/)
   assert.match(run({issued:'2024-04-02',invitationEnd:'2024-04-15'}).issues,/第 61 天.*超出/)
  }
  if(validitySources[g.a])assert(g.links.includes('https://'+validitySources[g.a]))
  if(['ACS','AIQS','ANMAC','ISNSW'].includes(g.a)){
   assert.match(run({issued:'2022-02-01'}).issues,/边界日期/)
   assert.match(run({issued:'2022-01-31',expiry:'2026-02-01'}).issues,/超过两年/)
   assert.match(run({issued:'2022-02-02'}).details,/评估期限参考边界 2024-02-02/)
   assert.match(run({issued:'2022-02-02',expiry:'2024-01-31'}).issues,/证明已过期/)
   assert.match(run({issued:'2020-02-29',inviteDate:'2022-02-28'}).issues,/边界日期/)
  }
  if(g.a==='AIMS'&&g.fields.some(f=>f.key===prefix+'stageOne')){
   const route=x.codes['2013']==='234611'?'science':'equivalent'
   const mismatch=run({route,stage:'passed',stageOne:'2021-01-01'})
   assert.match(mismatch.issues,/同一份原始第一阶段/)
   assert.doesNotMatch(mismatch.details,/邀请时点未发现/)
   assert.match(run({route,stage:'invited',stageOne:'2024-02-02',issued:'2024-02-02'}).issues,/第一阶段日期只用于计算期限/)
  }
  if(g.a==='VETASSESS'){
   vet++
   assert(g.links.some(v=>v.endsWith('/renewal-of-full-skills-assessment')))
   assert.doesNotMatch(run({timing:''}).issues,/是否已有邀请日期/)
   assert.match(run({issued:'2021-02-01'}).issues,/边界日期/)
   assert.match(run({issued:'2021-01-31'}).issues,/超过三年/)
   assert.match(run({issued:'2021-02-02'}).details,/评估期限参考边界 2024-02-02/)
   assert.match(run({issued:'2020-02-29',inviteDate:'2023-02-28'}).issues,/边界日期/)
  }
  const short=['ACS','ANMAC','AIQS','ISNSW'].includes(g.a)
  const basis=g.a==='APC'?'APC 證書不設期限，積分邀請另核三年上限':g.a==='TRA'?'TRA 或認可 RTO 正式評估，自簽發日起三年上限':proof?'註冊或准入生效日及原證期限':short?'兩年，原信更短時從短':g.a==='AITSL'?'結果信實際截止日，另核三年上限':g.a==='AIMS'?'原始第一階段三年':g.a==='SPA'?'MRA / OSQCA 兩年，其他另核原信':'三年上限，另核原信更短期限'
  const scope=proof?'註冊或准入另核':g.a==='AOAC'?'LOD 另有機構依據，Form 1A 核對原信':g.a==='ASMIRT'&&x.name!=='Sonographer'?'紐西蘭預認可途徑有機構依據，其他核對原信':validitySources[g.a]?'內政部與機構連結':'內政部上限，機構期限另核'
  if(!proof&&!short){
   const extra=g.a==='SPA'?{route:'mra'}:{}
   const year=g.a==='SPA'?2022:2021
   assert.match(run({issued:year+'-02-01',...extra}).issues,/边界日期/,x.name)
   assert.match(run({issued:year+'-01-31',...extra}).issues,/评估签发至邀请已超过/,x.name)
   assert.match(run({issued:year+'-02-02',expiry:'2024-02-01',...extra}).issues,/边界日期/,x.name)
  }
  reports.push([ruleVersion,i+1,x.name,g.name,visas.join(' / '),proof?'註冊或准入':'評估信',basis,scope,'2024-02-01','2024-04-01',...post.map(r=>r.first),g.links.filter(v=>v.includes('/visa-listing/')||v==='https://'+validitySources[g.a]||v.endsWith('OQAP-SOQ-App-recognised-programs-2025.pdf')).join(' ')])
 }
}
assert.equal(credentials.length,25)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-credential-dates-6.csv'),'\ufeff'+credentials.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
assert.deepEqual([trade,manual],[93,8])
assert.deepEqual([covered,vet,reports.length-1],[504,242,520])
console.log(ruleVersion,covered,'occupations,',vet,'VETASSESS,',reports.length-1,'authority routes, invitation and expiry boundary checks passed')
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-invitation-timing.csv'),'\ufeff'+reports.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
