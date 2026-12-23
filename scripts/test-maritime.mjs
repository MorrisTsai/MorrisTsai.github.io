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

import {seaPaths,recognised,seaAnalysis,seaNeeds,maritimeInputs,voyageHints,ranksFor} from '../pr/maritime.js'
const x=all.filter(v=>v.authorities.includes('AMSA'))
assert.equal(x.length,4)
assert.equal(recognised.length,32)
assert.equal(new Set(recognised).size,32)
assert(recognised.every(v=>/^[A-Z][a-zA-Z ]+$/.test(v)))
const authority='AMSA',asOf='2025-12',csv=['version,occupation,rank,route,days,subsets']
const base={authority,gate_AMSA_method:'reference',gate_AMSA_request:'2026-01-01',gate_AMSA_pre:'2010-12-31'}
const job={startDay:'2011-01-01',endDay:'2015-12-31',daily:8,gt:1500,voyage:24,kw:3000,nav:'charge',command:'yes',advanced:'yes',seaVerified:'yes',held:'class2',engineDuty:'first',propulsion:'yes'}
const calc=(p,...jobs)=>seaAnalysis(p,jobs,asOf)
const add=(n)=>new Date(Date.parse(job.startDay)+86400000*n).toISOString().slice(0,10)
const fixtures={master:[1080,720],chief:[360],deck:[540,720,720,1080],engineer:[1080,720,1260],second:[360,720],watch:[252,252,182]}
for(const occ of x){
 const run=(p,duties,decisions)=>analyse(occ,p,prepare('',duties),{asOf,qualification:'2016-12',decisions})
 const issues=p=>evaluate(occ,p,evidence)[0].issues.join('\n')
 if(occ.name==='Marine Surveyor'){
  const s='2016-01 - 2024-12 Marine Surveyor paid 38 hours per week\n2018-01 - 2019-12 Marine Surveyor paid 38 hours per week'
  const proof={proof:'yes',relevant:'yes'}
  const r=run(base,s,[proof,proof])
  assert.equal(r.periods.checked,96)
  assert.equal(run(base,s,[]).periods.checked,0)
  assert.equal(recommendInputs(r,base).marine,96)
  assert.match(issues({...base,marine:'95'}),/尚差 1个月/)
  continue
 }
 const form=rules(occ,evidence)[0].fields
 for(const flag of recognised)assert.doesNotMatch(issues({...base,gate_AMSA_issuer:'other',gate_AMSA_flag:flag}),/未确认 AMSA/)
 assert.match(issues({...base,gate_AMSA_issuer:'other',gate_AMSA_flag:'unknown'}),/未确认 AMSA/)
 assert.match(issues({...base,gate_AMSA_cocFrom:'2022-01-01',gate_AMSA_cocUntil:'2025-12-31'}),/不在适任证有效期/)
 for(const rank of ranksFor(occ.name))for(const [i,path] of Object.keys(seaPaths[rank]).entries()){
  const p={...base,gate_AMSA_rank:rank,['gate_AMSA_'+rank+'Route']:path}
  const expected=fixtures[rank][i]
  const j={...job,endDay:add(expected-1)}
  if(rank==='deck')j.nav='under'
  if(rank==='watch')j.engineDuty='under'
  if(rank==='second')j.held='watch'
  if(path==='third')j.held='class3'
  const jobs=rank==='engineer'&&path==='third'?[{...j,endDay:add(719)},{...j,startDay:add(720),held:'class2'}]:[j]
  const result=calc(p,...jobs)
  assert.deepEqual(calc(p,...jobs),result)
  assert.equal(result.days,expected)
  assert.equal(result.periods.reduce((n,t)=>n+t.days,0),expected)
  const inputs=maritimeInputs(result)
  for(const c of result.checks){
   assert.equal(c.gap,0,c.key)
   const f=form.find(f=>f.key===c.key)
   assert(f.when(p))
   assert.equal(f.min,c.need)
   assert.equal(inputs[c.key],c.count)
   assert(issues({...p,...inputs,[c.key]:String(c.need-1)}).includes(c.label+' 尚差 1天'),c.key)
   assert(!issues({...p,...inputs}).includes(c.label+' 尚差'),c.key)
  }
  assert.equal(calc(p,{...j,gt:499,kw:749}).days,0)
  assert.equal(calc(p,{...j,detached:true}).days,0)
  assert.equal(calc(p,{...j,daily:7.99}).days,0)
  assert.equal(calc(p,{...j,seaVerified:''}).days,0)
  assert.equal(calc(p,{...j,startDay:'2023-02-29'}).days,0)
  assert.equal(calc(p,{...j,daily:24}).days,expected)
  assert.equal(calc({...p,gate_AMSA_request:add(30)},j).days,30)
  assert.deepEqual(maritimeInputs(calc(p,j,j)),{})
  const overlap=calc(p,j,{...j,startDay:add(2),endDay:add(28)})
  assert.equal(overlap.days,expected-27)
  assert.equal(overlap.rows[0].overlap,27)
  assert.equal(overlap.periods[1].keys.length,0)
  const source='2011-01-01 - '+j.endDay+' '+occ.name+' 1,500 GT 3000 kW 24 hour voyage 8 hours per day'
  const {startDay,endDay,gt,kw,voyage,daily,...decision}=j
  const report=run(p,source,[decision])
  assert.equal(report.sea.days,expected,JSON.stringify(report.sea.rows))
  assert.equal(report.periods.checked,0)
  assert.deepEqual(run(p,source,[decision]),report)
  assert.deepEqual(recommendInputs(report,p),maritimeInputs(report.sea))
  csv.push([ruleVersion,occ.codes['2013'],rank,path,expected,result.checks.map(c=>c.label+' '+c.need).join('|')].join(','))
 }
}
assert.equal(csv.length,18)
assert.deepEqual(voyageHints('1500 GT 500 GT 12 hours per day 8 hours per day'),{})
assert.equal(calc({...base,gate_AMSA_rank:'deck',gate_AMSA_deckRoute:'cadet',gate_AMSA_pre:'2015-12-30'},job).days,1)
assert.deepEqual(seaNeeds('master','cadet'),{})
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+csv.join('\n'))
console.log('AMSA · 4 occupations, 6 grades, 17 occupation/route combinations, 32 issuers, service and overlapping days passed')


import {submittedEvidence} from '../pr/submitted.js'
{
 const occ=x.find(x=>x.name==='Marine Surveyor')
 const study='Bachelor of Naval Architecture and Ocean Engineering\nAwarded: 2016-06-15'
 const w='2016-01-01 - 2024-06-15 Marine Surveyor paid 38 hours per week'
 const preview=(s,...work)=>submittedEvidence([occ],{study:s,work},asOf)[0].branches[0].marineSurvey.cases[0]
 const full=preview(study,w)
 assert.equal(full.preview.months,96)
 assert.equal(full.checked.months,0)
 assert.equal(full.preview.milestones[96],'2024-06-15')
 assert.equal(preview(study,w,w).preview.days,2922)
 assert.equal(preview(study,w.replace('2024-06-15','2024-06-14')).gap,1)
 for(const bad of [study.replace('Awarded','Expected award date'),study.replace('Awarded','Completed on'),study.replace('Naval Architecture and Ocean Engineering','Arts'),study+'\nAwarded: 2018-01-01'])assert.equal(preview(bad,w).preview.months,0)
 const r=analyse(occ,base,prepare(study,w),{asOf,decisions:[{proof:'yes',relevant:'yes'}]})
 assert.equal(recommendInputs(r,base).marine,96)
}

