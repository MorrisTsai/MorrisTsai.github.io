import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {profiles,relevance} from '../pr/relevance.js'

import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {stabilise} from '../pr/structure.js'
import {writeFileSync} from 'node:fs'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)

import {management,imlTitles,imlDuties,managementHints,competencyCounts,competences} from '../pr/management.js'
const authority='IML',items=all.filter(x=>x.authorities.includes(authority))
const pool=profiles(all,index,evidence)
assert.equal(items.length,9)
assert.equal(Object.values(competences).flatMap(g=>g[1]).length,25)
const csv=['version,code,degree,otherOrInclusive,target,recent,first,last,promotionDays,targetReached,recentReached,overlapDays']
const base={authority,imlDegree:'yes',gate_IML_submission:'2026-01-01'}
const signed={imlStatement:'yes',imlChart:'yes',imlType:'target',imlLetter:'signed',imlStatus:'employee',imlFinancial:'yes',imlLevel:'yes',imlCountry:'other',imlDuties:'yes',imlCurrency:'yes',proof:'yes',relevant:'yes'}
const prior={...signed,imlType:'prior',imlCurrency:'no'}
const message='company size: 1,200 direct reports: 7'
assert.equal(managementHints(message,'111111').staff,'1200')
assert.equal(managementHints(message,'111111').direct,'7')
assert.equal(managementHints(message+' direct reports: 8','111111').direct,'')
for(const ambiguous of ['3 to 5','2 – 3','5+','3 至 4','1,2','12%','2k'])assert.equal(managementHints('direct reports: '+ambiguous,'111111').direct,'')
assert.equal(managementHints('indirect reports: 7','111111').direct,'')
const words=n=>'managed '.repeat(n).trim()
const examples={selfText:words(500),peopleText:words(499),businessText:words(500)}
assert.deepEqual(competencyCounts(k=>examples[k]).map(v=>[v.words,v.duplicate]),[[500,false],[499,false],[500,true]])
for(const x of items){
 const code=x.codes['2013'],profile=pool.get(x.name),separate=['111111','111211','133211'].includes(code)
 assert(management[code])
 const report=(body,decisions,form={},study='')=>analyse(x,{...base,...form},prepare(study,body),{asOf:'2026-03',fullTime:38,decisions})
 const issues=o=>evaluate(x,{...base,...o},evidence)[0].issues.join('\n')
 const title=imlTitles[code][0]
 assert.equal(relevance(title,profile).related,'direct',title)
 if(code==='111111')for(const duty of ['向董事會彙報','向董事会汇报','reported to the board'])assert.equal(relevance(duty,profile).related,'direct',duty)
 assert.equal(relevance(imlDuties[code][0],profile).related,'direct')
 if(code==='133612')for(const t of ['Procurement Specialist','Purchasing Officer','采购专员','採購專員']){
  assert.equal(relevance(t,profile).related,'direct',t)
  assert(!managementHints(t,code).title)
  assert.equal(report('2022-01 - 2022-12 '+t+' paid 38 hours per week',[]).iml.timeline.length,0)
 }
 const job=(a,b,h=38,role=title)=>a+' - '+b+' '+role+' paid '+h+' hours per week '+message
 const promoted=job('2018-03-15','2023-03-14',38,'Prior position')+'\n'+job('2023-03-15','2025-03-14')
 const daily=report(promoted,[prior,signed])
 const m=daily.iml
 for(let n=0;n<2;n++)assert.deepEqual(report(promoted,[prior,signed]),daily)
 assert.deepEqual(m.count,{imlWork:separate?60:84,imlRole:24,imlRecent:24})
 assert.equal(m.totals.role.reached,'2025-03-14')
 assert.equal(m.totals.recent.reached,'2024-03-14')
 assert.equal(m.totals.days,2557)
 assert.equal(m.totals.overlapDays,0)
 assert.deepEqual(m.timeline.filter(t=>t.month==='2023-03').map(t=>[t.source,t.days]),[[1,14],[2,17]])
 assert.equal(m.timeline.reduce((n,t)=>n+t.days,0),2557)
 assert.equal(report(promoted,[prior,signed],{gate_IML_submission:'2025-03-14'}).iml.count.imlRole,23)
 assert.equal(report(promoted,[prior,signed],{gate_IML_submission:'2025-03-15'}).iml.count.imlRole,24)
 assert.equal(report(promoted,[prior,signed],{gate_IML_submission:'2028-03-16'}).iml.count.imlRecent,23)
 assert.equal(report(promoted,[prior,signed],{gate_IML_submission:'2033-03-16'}).iml.count.imlRole,23)
 assert.equal(report(job('2023-03-15','2025-03-14',19),[signed]).iml.count.imlRole,12)
 assert.equal(report(job('2023-03-15','2025-03-13',19),[signed]).iml.count.imlRecent,11)
 assert.equal(report(job('2023-03-15','2025-03-14'),[{...signed,endDay:''}]).iml.count.imlRole,0)
 const oneDay=report(promoted.replace('2023-03-14','2023-03-15'),[prior,signed]).iml
 assert.equal(oneDay.totals.overlapDays,1)
 assert.deepEqual(oneDay.count,m.count)
 assert.equal(oneDay.timeline.find(t=>t.overlap.length).source,2)
 assert.equal(report(job('2024-02-29','2025-02-27'),[signed]).iml.count.imlRole,12)
 const same=job('2023-03-15','2025-03-14')
 const doubles=report(same+'\n'+same,[signed,signed]).iml
 assert.equal(doubles.totals.overlapDays,731)
 assert.equal(doubles.totals.days,731)
 assert.equal(doubles.count.imlRole,24)
 assert.match(evaluate(x,{...base,imlRole:'25'},evidence,daily)[0].issues.join(),/逐日核算不一致/)
 const recent=job('2024-01','2025-12'),old=job('2019-01','2023-12',38,'Prior position')
 const rows=old+'\n'+recent
 for(const degree of ['yes','no']){
  const input={imlDegree:degree}
  const result=report(rows,[prior,signed],input)
  assert.deepEqual(report(rows,[prior,signed],input),result)
  const r=result.iml
  assert.equal(r.need,degree==='yes'?36:60)
  assert.equal(r.separate,separate)
  assert.deepEqual(recommendInputs(result,base),{imlWork:separate?60:84,imlRole:24,imlRecent:24})
  assert.equal(r.timeline.length,84)
  for(const [i,m] of r.timeline.entries()){
   const target=i>=60
   const start=new Date(Date.UTC(2019,i,1)),end=new Date(Date.UTC(2019,i+1,0))
   assert.deepEqual(m,{from:start.toISOString().slice(0,10),to:end.toISOString().slice(0,10),days:end.getUTCDate(),month:(2019+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'),source:target?2:1,role:target?'目标管理岗':management[code][1],target,currency:target,fraction:1,overlap:[]})
  }
  assert.match(issues({...input,imlWork:String(r.need-1)}),/尚差 1个月/)
  csv.push([ruleVersion,code,degree,...Object.values(r.count),r.first,r.last,m.totals.days,m.totals.role.reached,m.totals.recent.reached,oneDay.totals.overlapDays].join(','))
 }
 assert.equal(report(recent,[signed]).iml.count.imlWork,separate?0:24)
 assert.equal(report(rows,[]).iml.timeline.length,0)
 assert.equal(report(recent,[]).iml.draft.length,24)
 assert.equal(report(recent.replace(title,'Never worked as '+title),[]).iml.draft.length,0)
 assert(!managementHints('Assistant to '+title,code).title)
 assert.equal(report(recent,[{...signed,imlLevel:'no'}]).iml.timeline.length,0)
 assert.equal(report(recent,[{...signed,imlStaff:'49'}]).iml.timeline.length,24)
 assert.equal(report(recent,[{...signed,imlStaff:'49'}]).iml.rows[0].warnings.some(w=>w.includes('50')),['111111','111211','132311'].includes(code))
 assert.equal(report(recent,[{...signed,imlDirect:'1201'}]).iml.timeline.length,0)
 assert.equal(report(recent,[{...signed,imlStatus:'owner',imlStaff:'19',imlOwnerHead:'yes'}]).iml.rows[0].warnings.some(w=>w.includes('创业')),true)
 assert.equal(report(recent,[{...signed,imlStatus:'head',imlFinancial:'no'}]).iml.timeline.length,0)
 assert.equal(report(recent,[signed],{gate_IML_submission:'2025-01-01'}).iml.count.imlRole,12)
 assert.equal(report(recent,[signed],{gate_IML_submission:'2024-01-01'}).iml.count.imlRole,0)
 assert.equal(report(job('2010-01','2026-02'),[signed]).iml.count.imlRole,120)
 assert.equal(report(job('2010-01','2026-02'),[signed],{gate_IML_submission:'2026-01-02'}).iml.count.imlRecent,59)
 assert.equal(report(job('2010-01','2026-02'),[signed],{gate_IML_submission:'2026-01-02'}).iml.count.imlRole,119)
 assert.equal(report(job('2024-01-15','2025-12-14'),[signed]).iml.count.imlRole,23)
 assert.equal(report(job('2024-01','2025-12',19),[signed]).iml.count.imlRecent,12)
 assert.equal(report(job('2024-01','2025-12',19),[{...signed,base:40}]).iml.count.imlRecent,11)
 assert.equal(report(recent.replace(' paid ',' unpaid '),[signed]).iml.count.imlRole,0)
 assert.equal(report(recent.replace(title,'never worked as '+title),[signed]).iml.count.imlRole,0)
 const overlap=report(recent+'\n'+job('2024-02','2024-12'),[prior,signed]).iml
 assert.equal(overlap.timeline.length,24)
 assert.equal(overlap.timeline[1].source,2)
 assert.deepEqual(overlap.timeline[1].overlap,[1,2])
 assert.equal(overlap.count.imlRole,11)
 assert.equal(overlap.count.imlWork,separate?13:24)
 const check=o=>report(recent,[{...signed,...o}]).iml.timeline.length
 for(const k of ['imlStatement','imlChart'])assert.equal(check({[k]:'no'}),0)
 assert.equal(check({imlLetter:'affidavit',imlStatement:'',imlChart:'',imlDeclarant:'yes'}),24)
 assert.equal(check({imlLetter:'affidavit'}),0)
 assert.equal(check({imlLetter:'affidavit',imlDeclarant:'yes'}),24)
 for(const imlCountry of ['cn','ir','lk','pk']){
  const o={imlCountry}
  assert.equal(check(o),0)
  if(['cn','ir'].includes(imlCountry)){
   o.imlSocial='yes'
   assert.equal(check(o),imlCountry==='cn'?24:0)
   if(imlCountry==='ir')o.imlNotice='yes'
  }else{
   assert.equal(check({...o,imlFund:'fund'}),24)
   o.imlFund='official'
   if(imlCountry==='pk'){assert.equal(check(o),0);o.imlPakistan='yes'}
  }
  assert.equal(check(o),24)
 }
 for(const k of ['cn','eu','ng','lb','pk']){
  const claim={gate_IML_education:'yes',['gate_IML_source_'+k]:'yes'}
  const proof=rules(x,evidence).find(g=>g.a===authority).fields.find(f=>f.key==='gate_IML_proof_'+k)
  assert(issues(claim).includes(proof.label))
  assert(!issues({...claim,[proof.key]:'yes'}).includes('待核 · '+proof.label))
 }
 assert.match(issues({gate_IML_examples:'local',gate_IML_selfText:words(501)}),/事例超过 500 词/)
 assert.doesNotMatch(issues({gate_IML_examples:'local',gate_IML_selfText:words(500)}),/事例超过 500 词/)
 assert.deepEqual(recommendInputs(report(recent,[signed],{gate_IML_submission:''}),base),{})
 if(code==='133211'){
  assert.match(report(recent+' software',[signed]).iml.rows[0].warnings.join(' '),/1351/)
  assert.equal(report(recent,[signed],{authority:'Engineers Australia'}).iml,null)
 }
}
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+csv.join('\n'))
console.log('IML · 9 roles, 18 degree branches, 84 months each, 5 education and 4 employment jurisdictions, overlap, hierarchy, competency checks passed')
