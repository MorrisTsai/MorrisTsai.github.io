import {appendix} from '../pr/optometry.js'
import {indicators} from '../pr/aopa-data.js'
import {vetReferences} from '../pr/vet-study.js'
import {analyse,initialise,prepare} from '../pr/assessment-record.js'
import index from '../pr/search-index.json' with {type:'json'}
import {activeField,evaluate,ruleVersion,rules} from '../pr/rules.js'
import {witness} from './field-scenarios.mjs'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const parsed=prepare('','')
const rows=[['版本','清冊序號','職業','機構','欄位','題目','模擬背景','初值','改值','結果位置','原結果','新結果']]
const gaps=new Set()
function report(obj,path='',out={}){
 for(const [k,v] of Object.entries(obj||{})){
  if(!v||typeof v!=='object')continue
  if(/issues|warnings|errors|problems|notes|checks/i.test(k)&&Array.isArray(v))out[path+k]=v
  else if(!Array.isArray(v)||k==='branches')report(v,path+k+'.',out)
 }
 return out
}
for(const [i,x] of all.entries())for(const g of rules(x,evidence))for(const f of g.fields){
 if(!f.branchOnly)continue
 const p=witness(f,g)
 const a=g.a.split(' ')[0],k='gate_'+a+'_'
 const put=(name,value)=>{if(f.key!==k+name&&!p[k+name])p[k+name]=value}
 if(p[k+'recency']){
  put('reference','2026-01-01')
  if(p[k+'recency']==='graduate')put('graduation','2025-12-01')
  if(p[k+'recency']==='exam')put('examDate','2025-12-01')
  if(a==='CMBA')put('division',x.name==='Acupuncturist'?'acu':'herbal')
 }
 if(a==='MedBA'&&p[k+'recency']==='hours'){
  if(f.key===k+'breakStart')put('returnDate','2025-06-01')
  if(f.key===k+'returnDate')put('breakStart','2022-05-01')
 }
 if(p[k+'plan']==='portfolio'&&a==='CMBA')put('streams','acu+herbal')
 if(p[k+'plan']==='listed')put('course','p0')
 if(p[k+'review']){
  put('notice','2024-02-29')
  put('request','2024-02-29')
 }
 if(a==='Engineers'&&x.name!=='Engineering Manager')put('category','pe')
 if(a==='Legal'){
  if(['ACT','NT','QLD'].includes(p[k+'prep']))put('hearing','2026-03-01')

  if(p[k+'prep']==='VIC')put('filed','2024-01-01')
  if(f.key.endsWith('waResidence'))p[k+'waSchool']='other'
 }
 const fill=o=>{for(const [key,v] of Object.entries(o))if(f.key!==key&&!p[key])p[key]=v}
 if(a==='ASMIRT'){
  put('submission','2026-06-01')
  if(p[k+'registry']==='local'){
   put('asar','s0');put('first','2020-01-01');put('full','yes');put('clinical','100');put('outside','0')
  }else put('recognition','2020-01-01')
 }
 if(/^vet_(major|grad|award)$/.test(f.key))fill({degree:'Bachelor',field:'other',vet_grad:'therapy',vet_award:'gd'})
 if(/^vet_(origin|equivalence|dental)$/.test(f.key))fill({field:'related',vet_dental:'yes',vet_equivalence:'yes'})
 if(/^vet_(card|expires|asAt)$/.test(f.key))fill({vet_card:'2023-01-01',vet_expires:'2026-12-31',vet_asAt:'2025-01-01'})
 if(p.vet_published==='published')fill({vet_submission:'2026-01-01',vet_pubType:'journal',vet_pubProof:'yes'})
 if(p.vet_published==='exception')fill({vet_auRank:'yes',vet_auTerm:'fixed'})
 if(/^vet_(teachLevel|extraLevel)$/.test(f.key))fill({vet_teachLevel:'6',vet_extraLevel:'7'})
 const school={'241213':'Primary School ages 7–9','241311':'Middle School ages 10-15','241411':'Secondary School ages 15 to 17','241511':'Special Needs School ages 8-16','241512':'School for the Deaf ages 8-16','241513':'School for the Blind ages 8-16','241599':'Special Education School ages 8-16'}
 if(a==='AITSL'){
  if(x.codes['2013']==='241311')put('setting','school')
  if(x.codes['2013'].startsWith('2415'))put('format','inside')
 }
 if(f.key==='gate_NAATI_log'){
  put('start','2024-01-01');put('end','2027-01-01');put('renewDate','2026-10-01')
 }
 if(f.key==='gate_AACA_statements')put('projects','3')
 if(f.key==='gate_DAA_priorDates'){put('award','2016-01-01');put('applied','2021-02-01');put('submission','2021-06-01')}
 if(f.key==='gate_DAA_lines')put('award','2023-10-01')
 const entries={
  gate_NAATI_log:'2026-08-10 | A1 | 2 | 01 | 已核',
  gate_AACA_statements:'1 | 325 | 1,2 | 5,6,19,23',
  gate_DAA_lines:'2023-01-01 | 2023-03-31 | 临床 | 50 天',
  gate_DAA_priorDates:'2020-03-01',
  gate_DAA_reports:'IELTS Academic | 2025-01-01 | Listening 8 | Reading 7 | Writing 7 | Speaking 7 | Overall 7.5',
  gate_SPA_matrix:'1 | 沟通 | 1,2,3,11',
  gate_AITSL_placements:'STP: '+school[x.codes['2013']]+', 45 days',
  gate_ACECQA_lines:'Placement 1: supervised childcare ages 0-5 years 280 hours',
  gate_APS_placement:'Placement 1: 180 hours, direct client 70 hours, supervision 24 hours, individual 12 hours',
  gate_AASW_lines:'Placement 1: Year 2, direct practice, 500 hours',
  gate_ISNSW_lines:'CPD 2025-03-15 | 协会 | 4 | GNSS 培训 | 掌握质量控制 | Y',
  gate_AOPA_matrix:'AOPA 2026 E1 | video | '+indicators[2026][0][0]
 }
 if(a==='ISNSW')put('submission','2026-01-01')
 if(a==='AOPA')put('edition','2026')
 if(f.key==='gate_ASMIRT_practice')put('award','2020-02-01')
 if(f.key==='gate_NAATI_renewDate'){put('start','2023-01-01');put('end','2026-01-01')}
 if(a==='ANZSNM'){delete p[k+'graduation'];put('award','2025-12-01')}
 if(f.key==='gate_OCANZ_supervised')p[k+'years']='3'
 if(f.key==='gate_OCANZ_awardName'){
  const item=appendix.find(s=>s.programs.length===1&&s.programs[0].from)
  put('school',item.id);put('gradYear',String(item.programs[0].from))
 }
 if(f.key.startsWith('gate_IML_'))entries[f.key]='I led a project team and coordinated weekly reviews.'
 if(f.key.startsWith('gate_AACA_map'))entries[f.key]='1, 2, 3'
 const values=entries[f.key]?[entries[f.key]]:f.date?['2024-02-29','2027-03-31']:f.unit?['1','0','3','5','12','48','120','2000'].filter(n=>n<=(f.max??999)):f.values?Object.keys(f.values):f.key==='gate_Engineers_matrix'?x.name==='Engineering Manager'?['EM1.1 CE1.2']:['PE1.1 CE1.2']:['yes','no']
 const read=value=>{
  const q={...p,[f.key]:value}
  if(f.key==='gate_Legal_waLaw'){
   const school=g.fields.find(t=>t.key==='gate_Legal_waSchool')
   assert.equal(school.when(q),value==='yes')
   if(value==='yes')q[school.key]='all'
  }
  const analysis=analyse(x,q,parsed,{asOf:'2026-11'})
  const assessment=evaluate(x,q,evidence).find(r=>r.name===g.name)
  const out=report({assessment,analysis})
  if(f.key==='gate_DAA_lines')out.days=assessment.details.filter(d=>d.startsWith('实习按明细核对'))
  if(entries[f.key]){
   const n=analysis.teacher?.stp.practice??analysis.care?.placements.filter(t=>t.ok).reduce((n,t)=>n+t.value,0)??analysis.psych?.placements.inputs.gate_APS_total??analysis.social?.placement?.hours??analysis.survey?.cpd.total
   if(n!==undefined)out[a+'.amount']=[n]
  }
  // This field only scopes suggested study examples. It cannot grant eligibility.
  if(f.key==='vet_specialty')out.majorExamples=vetReferences(x,evidence,all,value).terms
  if(a==='ASMIRT')out.asar=assessment.details.filter(d=>d.startsWith('ASAR 单独核对'))
  return out
 }
 const active=t=>activeField(t.key,p)&&(!t.when||t.when(p))
 assert(active(f),f.key)
 for(const key of Object.keys(p)){
  if(key==='authority'||key==='degree'||key==='field')continue
  const other=g.fields.find(t=>t.key===key)
  assert(other&&active(other),key+' for '+f.key)
  if(other.values)assert(Object.hasOwn(other.values,p[key]),key)
 }
 const before=read('')
 let change
 for(const v of values){
  const after=read(v)
  const key=[...new Set([...Object.keys(before),...Object.keys(after)])].find(k=>JSON.stringify(before[k]||[])!==JSON.stringify(after[k]||[]))
  if(key){
   const diff=(a,b)=>(a[key]||[]).filter(t=>!(b[key]||[]).some(u=>JSON.stringify(u)===JSON.stringify(t)))
   assert.notDeepEqual(diff(before,after),diff(after,before),f.key)
   assert.deepEqual(after,read(v),f.key)
   assert.deepEqual(before,read(''),f.key)
   const expected={AITSL:45,ACECQA:280,APS:180,AASW:500,ISNSW:4}
   if(Object.hasOwn(expected,a))assert.deepEqual(after[a+'.amount'],[expected[a]])
   if(f.key==='gate_DAA_lines')assert.match(after.days.join(),/50 \/ 100/)
   if(f.key==='gate_NAATI_log')assert.equal(after['analysis.naati.pd.notes'].some(t=>t.includes('110.00')),true)
   if(f.key==='gate_Legal_waLaw')assert.match(after[key].join(),/全部中小学/)
   change=['',f.key==='gate_Legal_waLaw'?v+' → gate_Legal_waSchool=all':v,key,JSON.stringify(diff(before,after)),JSON.stringify(diff(after,before))]
   break
  }
 }
 if(!change)gaps.add(f.key)
 rows.push([ruleVersion,i+1,x.name,g.name,f.key,f.label,JSON.stringify(p),...change||[]])
}
assert.equal(rows.length-1,468+34*14)
assert.deepEqual([...gaps],[])
console.log(ruleVersion,rows.length-1,'branch effects and repeat checks passed')
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-branch-effects.csv'),'\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
