import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate,ruleVersion} from '../pr/rules.js'
import {vetChecks,vetSpec} from '../pr/vet-policy.js'
import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {writeFileSync} from 'node:fs'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const vet=rows.filter(x=>x.pages.length)
assert.equal(vet.length,362)
const proof={proof:'yes',relevant:'yes',vetEligible:'yes',region:'au'}
const special={vet_card:'2023-01-01',vet_expires:'2027-12-31',vet_asAt:'2026-03-01',specialAward:'yes',vet_major:'crime',vet_grad:'counselling',vet_award:'gd',vet_origin:'ie',vet_dental:'yes',vet_equivalence:'yes',vet_methods:'yes',vet_tesol:'aqf'}
const base={authority:'VETASSESS',degree:'Bachelor',field:'related'}
const sample=vet.find(j=>j.name==='Marketing Specialist')
function run(periods,x=sample,p=base,configs={}){
 const data=periods.map(period=>period+' '+x.name+' paid 20 h/week').join('\n')
 return analyse(x,p,prepare('',data),{asOf:'2025-12',qualification:'2020-12',decisions:periods.map(()=>proof),...configs})
}
const results=[['version','occupation','group','path','basis','first_required','next_required','allocated_first','allocated_next','reference_month','after_reference_10y','source']]
let ordered=0,specials=0
for(const job of vet){
 const page=job.pages[0]
 const hasOrder=page.paths.some(r=>r.pre)
 if(hasOrder)ordered++
 const periods=['2016-01 - 2020-12','2021-01 - 2025-12']
 for(const raw of page.paths){
  const rule=vetSpec(page,raw)
  const p={...base,...special,authority:job.authorities.find(a=>a.startsWith('VETASSESS')),degree:rule.degree||'Bachelor',field:rule.field||'related',extra:rule.extra}
  if(page.slug==='university-lecturer')Object.assign(p,{vet_role:'research',vet_faculty:'yes',vet_pay:'full',vet_published:'published',vet_pubType:'journal',vet_pubDate:'2025-10-12',vet_pubProof:'yes',vet_submission:'2026-01-01'})
  if(page.slug==='vocational-education-teacher-non-trades')p.vet_voc='adult'
  if(rule.manual){
   specials++
   if(job.name==='Apiarist')p.degree='Certificate III'
   if(/Counsellor|Psychotherapist/.test(job.name))p.field='other'
  }
  const a=run(periods,job,p),i=page.paths.indexOf(raw)
  const b=a.vet.rows[i],d=a.offsets[i]
  assert(b.verified,job.name)
  assert.equal(b.priorCount+b.count,rule.need)
  assert.equal(b.count,rule.pre?12:rule.need)
  assert.equal(b.priorCount,rule.pre?(page.group==='B'?60:36):0)
  if(rule.kind==='recent')assert.equal(d.date,'')
  else{
   assert.equal(d.date,(2020+b.count/12)+'-12',job.name+' '+d.why)
   assert.equal(d.eligible,60-b.count)
   assert.equal(d.domestic,d.eligible)
  }
  const fills=recommendInputs(a,p)
  assert.equal(fills.preOrder,hasOrder?'yes':undefined)
  const checked=evaluate(job,{...p,...fills},evidence).find(g=>g.name===p.authority).branches[i]
  assert.deepEqual(checked.issues,[],job.name)
  const short=rule.pre?{total:rule.need-1}:rule.kind==='recent'?{recent:23}:{work:rule.need-1}
  assert(vetChecks(page,{...p,...fills,...short})[i].issues.length)
  if(rule.pre){
   const bad=run(['2015-01 - 2020-12','2025-02 - 2025-12'],job,p)
   assert.equal(bad.vet.rows[i].count,11)
   assert.equal(bad.offsets[i].date,'')
   assert.equal(recommendInputs(bad,p).preOrder,undefined)
  }
  results.push([ruleVersion,job.name,page.group,rule.id,rule.kind,b.prior,b.target,b.priorCount,b.count,d.date,d.eligible,'https://www.vetassess.com.au/check-my-occupation/professional-occupations/'+page.slug])
 }
}
assert.equal(ordered,272)
assert.equal(specials,10)
assert.equal(results.length-1,1182)
const same=['2019-01 - 2023-12','2021-01 - 2023-12']
assert.equal(run(same).periods.total,60)
assert.equal(run(same).vet.ordered,false)
const scenario=run(['2018-01 - 2022-12','2023-02 - 2024-01'])
assert.equal(scenario.vet.rows.at(-1).first,'2018-01 至 2022-12')
assert.equal(scenario.vet.rows.at(-1).used,'2023-02 至 2024-01')
assert.equal(scenario.offsets.at(-1).date,'2024-01')
const duplicate=run(['2018-01 - 2022-12','2022-12 - 2023-11'])
assert.equal(duplicate.vet.rows.at(-1).count,11)
assert.equal(duplicate.offsets.at(-1).date,'')
const pending=run(['2018-01 - 2023-12'],sample,base,{decisions:[{proof:'yes',relevant:'yes'}]})
assert.equal(pending.offsets.at(-1).date,'')
assert.deepEqual(recommendInputs(pending,base),{})
assert.equal(run(['2023-01 - 2023-12 partially paid leave'],sample,base,{decisions:[]}).periods.total,0)
assert.equal(run(['2023-01 - 2023-12'],sample,base,{decisions:[{...proof,hours:19}]}).periods.total,0)
assert.equal(run(['2023-01 - 2023-12'],sample,base,{qualification:'2023-01'}).periods.work,11)
const gaps=(slug,id,p)=>vetChecks(vet.find(x=>x.pages[0].slug===slug).pages[0],{...special,...base,recent:24,work:36,...p})[id-1].issues.join('\n')
assert.match(gaps('diver',5,{vet_expires:'2025-12-31'}),/有效期/)
assert.match(gaps('diver',5,{vet_expires:'2026-02-30'}),/有效的/)
assert.match(gaps('apiaristbeekeeper',3,{degree:'Certificate IV'}),/Certificate III/)
assert.match(gaps('dental-hygienist',2,{vet_dental:'no'}),/牙科/)
assert.match(gaps('careers-counsellor',2,{field:'other',vet_award:'other'}),/Graduate Diploma/)
assert.match(gaps('psychotherapist',2,{field:'other',vet_major:'other'}),/指定领域/)
const tesol=p=>gaps('teacher-of-english-to-speakers-of-other-languages',2,{field:'other',...p})
assert.equal(tesol({vet_tesol:'celta'}),'')
assert.match(tesol({vet_tesol:'case',vet_contact:99,vet_practice:5}),/100.*\n.*6 /)
assert.equal(tesol({vet_tesol:'case',vet_contact:100,vet_practice:6}),'其他 TESOL 课程须个案审查')
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+results.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('VETASSESS · 362 occupations · 1182 pathways · 272 ordered branches · 10 exceptions · thresholds, overlap, gaps and evidence passed')

const combination=['2021-01 - 2021-12','2022-01 - 2022-12','2023-01 - 2023-03']
const close={...proof,vetScope:'close',vetCode:'225111',region:'off'}
const mixed=run(combination,sample,base,{skilled:'2021-12',decisions:[proof,close,{}]})
assert.equal(mixed.periods.total,15)
assert.equal(mixed.periods.checked,12)
assert.equal(mixed.offsets[0].overseas,12)
assert.equal(mixed.offsets[1].date,'2021-12')
assert.equal(mixed.offsets[1].eligible,12)
assert.equal(recommendInputs(mixed,base).total,12)
for(const vetCode of ['225113','111111','2251','']){
 const bad=run(combination,sample,base,{skilled:'2021-12',decisions:[proof,{...close,vetCode},{}]})
 assert.equal(bad.offsets[0].overseas,0)
}
console.log('VETASSESS · same-unit related employment separated from qualification and unsupported months')

const dated=(day,periods,opts={},p={})=>run(periods,sample,{...base,vet_submission:day,...p},{qualification:'2010-12',skilled:'2011-01',...opts})
const periods65=['2016-01 - 2016-12','2021-01 - 2021-12']
for(const job of vet){
 const authority=job.authorities.find(a=>a.startsWith('VETASSESS'))
 for(const day of ['01','02']){
  const p={...base,authority,vet_submission:'2026-01-'+day}
  const outputs=Array.from({length:3},()=>run(periods65,job,p,{qualification:'2010-12',skilled:'2011-01'}))
  for(const out of outputs.slice(1))assert.deepEqual([out.vet,out.periods,out.offsets],[outputs[0].vet,outputs[0].periods,outputs[0].offsets])
  const {vet:v,periods,offsets}=outputs[0]
  const n=day==='01'?12:11
  assert.deepEqual(v.answers,{total:24,ten:12+n,recent:n,work:n},job.name)
  assert.equal(periods.ten,12+n)
  assert.equal(periods.work,n)
  assert.equal(offsets[0].domestic,12+n)
  for(const row of v.rows)assert.equal(row.count,row.prior?0:n,job.name)
 }
}
const stale=dated('2026-04-02',periods65,{}, {work:12})
assert.equal(stale.vet.answers.work,8)
assert.match(stale.vet.issues.join(' '),/12 \/ 8/)
assert.equal(dated('2025-05-15',['2024-01 - 2025-12']).vet.answers.total,16)
assert.equal(dated('2024-02-29',['2019-02 - 2019-03']).vet.answers.recent,1)
assert.equal(dated('2024-02-01',['2019-02 - 2019-03']).vet.answers.recent,2)
assert.equal(dated('2036-01-01',periods65).offsets[0].eligible,0)
assert.deepEqual(recommendInputs(dated('2025-02-29',periods65),base),{})
console.log('362 VETASSESS occupations × 2 submission days × 3 replays, five/ten-year windows, stale claims and dates checked')

assert.match(gaps('diver',5,{vet_submission:'2028-01-01'}),/有效期/)
assert.match(gaps('diver',5,{vet_submission:'2027-12-31'}),/到期当日/)
assert.equal(gaps('diver',5,{vet_asAt:'2028-01-01',vet_submission:'2027-12-30'}),'')

import {vetReferences,studyEvidence,excludedTitle} from '../pr/vet-study.js'
import reviewed from './vet-study-fields.json' with {type:'json'}
let fields=0,exclusions=0,withFields=0
for(const job of vet){
 const ref=vetReferences(job,evidence,rows)
 if(ref.terms.length)withFields++
 for(const term of ref.terms){
  const example=studyEvidence(ref,['Major: '+term,'Minor: '+term,'Major: not '+term],[])
  assert(example.matches.some(m=>m.term===term&&m.line===1),job.name+' '+term)
  assert(example.matches.every(m=>m.line===1))
  fields++
 }
 for(const [title,role] of ref.excluded){
  assert.equal(excludedTitle(ref,{title},{}),role)
  exclusions++
 }
}
assert.equal(withFields,324)
assert.equal(fields,1057)
assert.equal(Object.keys(reviewed).length,172)
for(const [slug,terms] of Object.entries(reviewed))assert.deepEqual(evidence.pages[slug].majors,terms)
const example66=prepare('Bachelor of Economics\nMajor: Marketing\nMKT101 Marketing 6 credits HD\nMKT102 Advertising 6 credits F\nMKT103 Not Public Relations 6 credits HD','')
const study66=analyse(sample,base,example66,{asOf:'2025-12'})
assert.deepEqual(study66.vet.study.matches,[{line:2,kind:'主修或专业',term:'Marketing'}])
assert.deepEqual(study66.vet.study.subjects.map(c=>[c.code,c.credit]),[['MKT101',6],['MKT102',null]])
assert.equal(recommendInputs(study66,base).field,undefined)
const analyst=rows.find(j=>j.name==='Market Research Analyst')
for(const role of [analyst.name,analyst.cn,analyst.codes['2013']]){
 const report=analyse(sample,base,prepare('','2021-01 - 2021-12 '+role+' paid 20 h/week'),{decisions:[proof],asOf:'2024-01',skilled:'2020-12'})
 assert.match(report.entries[0].reasons.join(' '),/排除岗位/,String(role))
 assert.equal(report.periods.total,0)
 assert.equal(report.offsets[0].eligible,0)
}
console.log('VETASSESS study and excluded titles',withFields,fields,exclusions)


const blocked66=analyse(sample,base,prepare('','2022-01 - 2022-12 Market Research Analyst paid 20 h/week'),{decisions:[proof],asOf:'2025-12'})
assert.match(blocked66.vet.issues.join(' '),/已申报相关/)
const stale66=vetReferences(sample,{pages:{}},rows)
assert.equal(stale66.terms.length+stale66.excluded.size,0)
assert.equal(excludedTitle(vetReferences(sample,evidence,rows),{title:'Marketing Specialist',body:'Worked with Market Research Analyst'},{}),'')


const bySlug67=slug=>vet.find(j=>j.pages[0].slug===slug)
const scoped67=(slug,study,p={})=>{
 const job=bySlug67(slug)
 return analyse(job,{...base,authority:job.authorities.find(a=>a.startsWith('VETASSESS')),...p},prepare(study,'2022-01 - 2023-12 '+job.name+' paid 20 h/week'),{decisions:[proof],asOf:'2024-12',qualification:'2020-01'})
}
for(const slug of ['medical-administrator','orthoptist','naturopath']){
 const page=evidence.pages[slug]
 for(const subject of page.negative){
  const course='Major: '+subject
  const r=scoped67(slug,course)
  assert(r.vet.issues.some(t=>t.includes(subject)))
  assert(r.offsets.every(o=>!o.date&&o.eligible===null))
  assert.equal(scoped67(slug,course+'\nMajor: '+page.majors[0]).vet.issues.length,0)
  assert.equal(scoped67(slug,'Minor: '+subject).vet.study.conflicts.length,0)
 }
}
const tech67='medical-technicians-nec'
const choices67=evidence.pages[tech67].specialties
assert.equal(Object.keys(choices67).length,9)
for(const [scope,terms] of Object.entries(choices67)){
 const study=Object.values(choices67).flat().map(t=>'Major: '+t).join('\n')
 const r=scoped67(tech67,study,{vet_specialty:scope})
 assert.deepEqual([...new Set(r.vet.study.matches.map(m=>m.term))],terms)
 assert.equal(scoped67(tech67,study).vet.study.matches.length,0)
}
for(const slug of ['internal-auditor','mine-deputy']){
 const topics=evidence.pages[slug].topics
 const course=topics.map((t,i)=>'TST'+(100+i)+' '+t+' 6 credits '+(i?'HD':'F')).join('\n')
 const report=scoped67(slug,course)
 assert.deepEqual(report.vet.study.topics.map(t=>t.records[0]?.status),topics.map((_,i)=>i?'通过':'未计入'))
 assert(scoped67(slug,'').vet.study.topics.every(t=>!t.records.length))
}
console.log('VETASSESS · 9 specialty scopes, 8 exclusions, 14 syllabus topics')


import {academicIssues,publicationDates} from '../pr/vet-academic.js'
const lecturer='university-lecturer',voc='vocational-education-teacher-non-trades'
const good68={vet_submission:'2025-03-01',vet_published:'published',vet_pubDate:'2020-03-01',vet_pubType:'journal',vet_pubProof:'yes',vet_role:'dual',vet_higher:'course',vet_pay:'full'}
const lecture=over=>academicIssues(lecturer,{...good68,...over})
for(const change of [{},{vet_pay:'leave'},{vet_role:'session',vet_sessions:'yes'},{vet_role:'research',vet_faculty:'yes',vet_higher:'diploma'},{vet_pubType:'conference'}])assert.deepEqual(lecture(change),[])
for(const change of [{vet_pubDate:'2020-02-29'},{vet_pubDate:'2025-03-01'},{vet_pubDate:'2026-01-01'},{vet_pubDate:'2024-02-30'},{vet_higher:'diploma'},{vet_role:'only'},{vet_role:'session'},{vet_role:'research'},{vet_pay:'stipend'},{vet_pubProof:'no'},...['pending','thesis','none','exception'].map(vet_published=>({vet_published}))])assert(lecture(change).length)
assert.match(lecture({vet_published:'exception',vet_auRank:'yes',vet_auTerm:'fixed'}).join(''),/个案/)
for(let level=1;level<=10;level++)for(let extra=1;extra<=10;extra++){
 const issue=academicIssues(voc,{vet_voc:'extra',vet_teachLevel:level,vet_extraLevel:extra})
 assert.match(issue.join(''),extra<level?/低于/:/个案/)
}
assert.deepEqual(academicIssues('university-tutor',{}),[])
assert.deepEqual(publicationDates(['Submitted: 2025-01-01','Publication Date: 2026-02-29','Published on 2023/2/1','正式發表日：2023年2月1日']),['2023-02-01'])
const results68=[]
for(let i=0;i<3;i++){
 const r=scoped67(lecturer,'Publication date: 2020-03-01',good68)
 assert.equal(recommendInputs(r,good68).vet_pubDate,'2020-03-01')
 assert.equal(r.offsets[0].date,'2022-12')
 assert.equal(scoped67(lecturer,'',{...good68,vet_published:'thesis'}).offsets[0].date,'')
 assert.equal(recommendInputs(scoped67(lecturer,'Publication date: 2020-03-01\nPublication date: 2022-01-01',good68),good68).vet_pubDate,undefined)
 results68.push([r.vet,r.offsets])
}
assert.deepEqual(results68[0],results68[1]);assert.deepEqual(results68[0],results68[2])
const exercise=bySlug67('exercise-physiologist')
assert.equal(analyse(exercise,base,prepare('','2021-01 - 2021-12 Physiotherapist paid 20 h/week'),{decisions:[proof],asOf:'2024-01'}).periods.total,0)
assert.match(scoped67('exercise-physiologist','Major: Physiotherapy').vet.issues.join(''),/冲突/)
console.log('VETASSESS academic work, publication checks ×3, tutor isolation, 100 AQF comparisons and exercise physiology exclusions passed')

// Independent examples: source line breaks, punctuation, definitions,
// conditionally relevant subject areas and accidental duty lists.
const cases166={
 'actor':['Performing Arts'],
 'construction-estimator':['Building and Construction Estimating','Building and Construction (Building)'],
 'chemist':['Science (Chemistry major)'],
 'dancer-or-choreographer':['Fine Arts (Dance)','Creative Arts (Dance)','Professional Dance','Musical Theatre'],
 'director-film-television-radio-or-stage':['Theatre Arts','Cinematography','Film Editing','Video Production'],
 'film-and-video-editor':['Film Editing','Media Production'],
 'environmental-manager':['Engineering with a sustainability focus'],
 'fleet-manager':['Shipping and Logistics'],
 'transport-company-manager':['Shipping and Logistics'],
 'graphic-designer':['Graphic Design'],
 'horse-breeder':['Animal Science','Veterinary Science'],
 'human-resource-adviser':['Learning and Development'],
 'music-professionals-nec':['Music'],
 'photographer':['Visual Arts (Photography)'],
 'potter-or-ceramic-artist':['Fine Arts'],
 'print-journalist':['Media Studies','Written Communication'],
 'private-tutors-and-teachers-nec':['Education Studies'],
 'public-relations-professional':['Public Relations']
}
for(const [slug,terms] of Object.entries(cases166)){
 for(const term of terms){
  const source='Major: '+term+'\nSUB101 '+term+' 6 credits HD'
  const s=scoped67(slug,source).vet.study
  assert(s.matches.some(m=>m.term.toLowerCase()===term.toLowerCase()),slug+' '+term)
  assert(s.subjects.some(v=>v.credit===6),slug+' '+term)
  assert.deepEqual(scoped67(slug,source).vet.study,s)
  assert.deepEqual(scoped67(slug,source).vet.study,s)
 }
}
for(const [slug,term] of [['horse-breeder','Animal Science/breedingVeterinary Science'],['mixed-crop-farmer','Selecting and purchasing seed for planting'],['dancer-or-choreographer','Fine Arts'],['film-and-video-editor','Video'],['chemist','Science'],['photographer','Visual Arts']]){
 assert.equal(scoped67(slug,'Major: '+term).vet.study.matches.length,0,slug)
}
let conditionalCount=0
for(const [slug,v] of Object.entries(evidence.pages))for(const term of v.conditional||[]){
 const check=scoped67(slug,'Major: '+term+'\nMinor: '+term+'\nMajor: not '+term)
 assert.deepEqual(check.vet.study.conditional,[{line:1,term,note:v.note}])
 assert.equal(check.vet.study.matches.length,0)
 assert.equal(recommendInputs(check,base).field,undefined)
 conditionalCount++
}
assert.equal(conditionalCount,10)
for(const v of Object.values(evidence.pages))for(const term of v.majors){
 assert.equal(term.split('(').length,term.split(')').length,term)
 assert(!/[a-z][A-Z]|\bthe study of\b/.test(term),term)
}
console.log('18 reviewed occupation lists × 3, 10 conditional fields and 1057 label checks passed')

