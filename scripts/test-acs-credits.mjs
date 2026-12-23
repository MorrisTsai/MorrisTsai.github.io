import assert from 'node:assert/strict'
import {submittedEvidence} from '../pr/submitted.js'
import {readFileSync,writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {evaluate,ruleVersion} from '../pr/rules.js'
import {documentBreak} from '../pr/course-ledger.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const source=readFileSync(new URL('demo-acs-credits.txt',import.meta.url),'utf8')
const p={acsPath:'general',ict:'minor',degree:'Bachelor',field:'related',aus:'no',gate_ACS_study:'pg',gate_ACS_research:'none'}
const first={split:'yes',itPct:50,jobPct:32.5,splitProof:'yes'}
let ordinary=0,data=0
for(const x of rows.filter(x=>x.authorities.some(a=>a.startsWith('ACS')))){
 const authority=x.authorities.find(a=>a.startsWith('ACS'))
 const profile={...p,authority}
 const run=(edit={},text=source,choice='')=>analyse(x,profile,prepare(text),{choice,asOf:'2026-05',courses:{0:{...first,...edit},1:{ict:'unlikely',related:'no'},2:{...first,itPct:100,jobPct:100}}})
 const r=run()
 assert.deepEqual(run().education,r.education)
 assert.deepEqual(run().education,r.education)
 const v=recommendInputs(r,profile)
 if(['224114','224115','224999'].includes(x.codes[2022]||x.codes[2013])){
  data++
  assert.equal(r.acsSummary,null)
  assert(!r.education.rows[0].split)
  assert(!('gate_ACS_ratio' in v))
  continue
 }
 ordinary++
 const diploma={...profile,degree:'Diploma',ict:'major',gate_ACS_study:'dLoad',gate_ACS_yearCredits:'5',gate_ACS_loadProof:'yes'}
 const fill=recommendInputs(r,diploma)
 assert.equal(fill.gate_ACS_awardCredits,15)
 assert.equal(fill.gate_ACS_loadProof,undefined)
 assert.equal(fill.gate_ACS_yearCredits,undefined)
 const load=(extra={},ledger=r)=>evaluate(x,{...diploma,...fill,...extra},evidence,ledger)[0]
 assert(load().details.some(t=>t.includes('5 / 全年 5 学分 · 达到一个学年')),JSON.stringify(load().issues))
 assert(load().details.some(t=>t.endsWith(' · 主修')))
 assert(load({gate_ACS_yearCredits:5.01}).details.some(t=>t.includes('尚差 0.01 学分')))
 assert(load({gate_ACS_yearCredits:5.01}).issues.some(t=>t.includes('课程比例与')))
 assert(load({gate_ACS_awardCredits:16}).issues.some(t=>t.includes('总学分与')))
 assert(load({gate_ACS_loadProof:''}).issues.some(t=>t.includes('本人核实全年')))
 for(const bad of [0,-1,16,0.001,'',NaN])assert(!load({gate_ACS_yearCredits:bad}).details.some(t=>t.includes('达到一个学年')))
 assert(!load({gate_ACS_ratio:90}).details.some(t=>t.includes('达到一个学年')))
 assert(load({},null).details.some(t=>t.includes('尚差 0.0005 学分')))
 assert(load({gate_ACS_awardCredits:72,gate_ACS_yearCredits:48,gate_ACS_ratio:66.67},null).details.some(t=>t.includes('达到一个学年')))
 assert(load({gate_ACS_awardCredits:72,gate_ACS_yearCredits:48,gate_ACS_ratio:66.66},null).details.some(t=>t.includes('尚差')))

 const s=r.acsSummary
 assert.deepEqual([s.total,s.computing,s.specific,s.units,s.provisional],[15,5,3.25,2,false])
 assert.equal(v.gate_ACS_ratio,33.33)
 assert.equal(v.gate_ACS_related,65)
 const check=(extra={},a=r)=>evaluate(x,{...profile,...v,...extra},evidence,a)[0]
 assert(check().details.some(t=>t.endsWith(' · 辅修')))
 assert(!check().issues.some(t=>t.includes('课程比例与')))
 assert(check({},null).issues.some(t=>t.includes('课程比例与')))
 const mismatch={...profile,...v,ict:'major',total:48,ten:48}
 const locked=analyse(x,mismatch,prepare(source),{asOf:'2026-05',courses:{0:first,1:{ict:'unlikely',related:'no'}}})
 assert.equal(locked.offsets.length,0)
 assert(locked.warnings.some(t=>t.includes('暂不推算技能认定日')))
 const ruled=evaluate(x,mismatch,evidence,locked)[0]
 assert(ruled.courseHold&&ruled.branches[0].issues.length)
 assert(!check().courseHold)
 assert(check({gate_ACS_ratio:55}).issues.some(t=>t.includes('学分试算不同')))
 assert(check({gate_ACS_study:'accredited',gate_ACS_related:64}).issues.some(t=>t.includes('不足 65%')))
 assert(check({gate_ACS_study:'au12',aus:'yes',gate_ACS_units:12}).issues.some(t=>t.includes('科目数与')))
 for(const edit of [{itPct:101},{itPct:-1},{itPct:15},{jobPct:51},{splitProof:''},{jobPct:''},{jobPct:-1},{jobPct:32.501}]){
  const result=run(edit)
  assert(result.acsSummary.provisional)
  assert(!('gate_ACS_ratio' in recommendInputs(result,profile)))
 }
 const under=run({jobPct:32.49})
 assert.equal(recommendInputs(under,profile).gate_ACS_related,64.98)
 for(const more of [{gate_ACS_research:'thesis'},{acsPath:'rpl'}])assert(!('gate_ACS_ratio' in recommendInputs(r,{...profile,...more})))
 const both=source+'\n'+documentBreak+'\n'+source
 assert.equal(run({},both).acsSummary,null)
 assert.equal(run({},both,'1').acsSummary.total,15)
 assert(!('gate_ACS_ratio' in recommendInputs(run({},'partial transcript\n'+source),profile)))
}
const extra=source.trim()+'\n'
const reviewCases=[
 ['Total credits earned: 15',0],['Total credit points: 21',6],['Total Credits\n14.5',-.5],
 ['已修總學分：15',0],['總學分 20',5],['總學分\n15',0],['累计学分：15',0],
 ['Total credits: 15\nTotal credits: 15',0],['Total ECTS: 15\nTotal ECTS: 12',null]
]
const transfer=extra+'FIT4001 Networks 6 TR\nTransfer credits: 6\nTotal credits: 21'
const dataSource=readFileSync(new URL('demo-acs-data.txt',import.meta.url),'utf8').trim()
for(const x of rows.filter(x=>x.authorities.some(a=>a.startsWith('ACS')))){
 const authority=x.authorities.find(a=>a.startsWith('ACS'))
 const profile={...p,authority}
 const run=(text,choice='',edit={})=>analyse(x,profile,prepare(text),{choice,asOf:'2026-05',courses:{0:first,1:{ict:'unlikely',related:'no'},...edit}})
 if(run(source).dataStudy){
  const full=run(dataSource+'\nTotal credits: 24')
  const gap=run(dataSource+'\nTotal credits: 30')
  assert(full.dataStudy.ds)
  assert(!gap.dataStudy.ds)
  assert(!recommendInputs(gap,profile).ds)
  assert(evaluate(x,profile,evidence,gap)[0].courseHold)
  assert.equal(run('Partial transcript\n'+dataSource+'\n'+documentBreak+'\n'+dataSource,'2').dataStudy.ds,full.dataStudy.ds)
  continue
 }
 for(const [line,difference] of reviewCases){
  const result=run(extra+line)
  const s=result.acsSummary
  assert.equal(s.total,15,line)
  assert.equal(s.review?.difference,difference,line)
  assert.equal(s.provisional,difference!==0,line)
  assert.equal(recommendInputs(result,profile).gate_ACS_ratio,difference===0?33.33:undefined,line)
  if(difference!==0){
   const evaluated=evaluate(x,{...profile,gate_ACS_ratio:90,gate_ACS_related:100},evidence,result)[0]
   assert(evaluated.courseHold)
   assert(evaluated.issues.some(v=>v.includes('学历学分待核')))
   assert.equal(result.offsets.length,0)
  }
 }
 const t=run(transfer)
 assert.equal(t.education.rows[3].credit,6)
 assert.equal(t.education.rows[3].status,'check')
 assert(t.acsSummary.provisional)
 assert(!recommendInputs(t,profile).gate_ACS_ratio)
 const resolved=run(transfer,'',{3:{ict:'likely',related:'direct',status:'passed'}})
 assert.equal(resolved.acsSummary.review.identified,6)
 assert.equal(recommendInputs(resolved,profile).gate_ACS_ratio,52.38)
 assert.equal(recommendInputs(resolved,profile).gate_ACS_related,84.09)
 const incomplete='partial transcript\n'+extra+'Total credits: 24\n'+documentBreak+'\n'+extra+'Total credits: 15'
 const other=run(incomplete,'2',{3:first,4:{ict:'unlikely',related:'no'}})
 assert.equal(other.education.summaries[0].provisional,true)
 assert.equal(other.acsSummary.provisional,false)
 assert.equal(recommendInputs(other,profile,'2').gate_ACS_ratio,33.33)
 assert(!run(extra+'Semester credits: 100').acsSummary.review)
 assert(run(extra+'Transfer credits: 12').acsSummary.review.issues.length>0)
 assert(!run(extra+'FIT5010 Transfer Learning 6 P').education.rows[3].transfer)
}
// Exercise Australian 12-subject threshold after a failed attempt, a
// replacement pass and recognition of the final transferred subject.
let pgCount=0
for(const x of rows.filter(x=>x.authorities.some(a=>a.startsWith('ACS')))){
 if(['224114','224115','224999'].includes(x.codes[2022]||x.codes[2013]))continue
 const authority=x.authorities.find(a=>a.startsWith('ACS'))
 const profile={...p,authority,aus:'yes',ict:'major',gate_ACS_study:'au12',gate_ACS_units:'12'}
 for(const ict of [66.99,67,67.01]){
  const lines=['Master of Computing','Subject Credits Grade','FIT1001 Software 6 N']
  const edits={}
  for(let i=1;i<=12;i++){
   lines.push('FIT'+(1000+i)+' Software 6 '+(i===12?'TR':'P'))
   edits[i]={...first,itPct:ict,jobPct:50,status:'passed'}
  }
  lines.push('Total credits: 72','Transfer credits: 6')
  const parsed=prepare(lines.join('\n'))
  const analysis=analyse(x,profile,parsed,{asOf:'2026-05',courses:edits})
  const suggested=recommendInputs(analysis,profile)
  assert.equal(suggested.gate_ACS_ratio,ict)
  assert.equal(analysis.acsSummary.units,12)
  const assessed=evaluate(x,{...profile,...suggested},evidence,analysis)[0]
  assert.equal(!!assessed.courseHold,ict<67)
  assert(assessed.details.some(s=>s.endsWith(ict<67?' · 辅修':' · 主修')))
  delete edits[12].status
  const pending=analyse(x,profile,parsed,{asOf:'2026-05',courses:edits})
  assert.equal(recommendInputs(pending,profile).gate_ACS_ratio,undefined)
  assert(evaluate(x,{...profile,...suggested},evidence,pending)[0].courseHold)
  pgCount++
 }
}
assert.equal(pgCount,96)
console.log(pgCount+' Australian postgraduate cases at 66.99, 67 and 67.01 percent with reattempt and transferred unit passed')
const mixed=extra+'Total credits: 24\n'+documentBreak+'\n'+extra+'Total credits: 15'
const batch=()=>submittedEvidence(rows,{study:mixed},'2026-05')
const firstBatch=batch()
for(let i=0;i<2;i++)assert.deepEqual(batch(),firstBatch)
const report=[['版本','序號','英文名稱','機構','第一組學分差額','第二組核對','三次逐項比對']]
let evaluated=0
for(const [i,x] of firstBatch.entries()){
 if(x.special)continue
 evaluated++
 for(const b of x.branches){
  const [a,c]=b.programs
  assert(a.uncertain&&a.creditIssues.some(t=>t.includes('少列 9 学分')))
  assert(!c.uncertain&&!c.creditIssues)
  assert.equal(a.total,15)
  assert.equal(c.total,15)
  assert.equal(a.ict,null)
  report.push([ruleVersion,i+1,rows[i].name,b.authority,9,'相符','一致'])
 }
}
assert.equal(evaluated,690)
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+report.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log(evaluated+' ordinary records, '+(report.length-1)+' authority branches x3, transcript totals, transfers, manual recovery and program isolation passed')
assert.equal(ordinary,32)
assert.equal(data,3)
console.log('ACS mixed credits 32 ordinary occupations ×3, 3 data exclusions, fractional minor threshold, 65% boundary, failed units, 8 invalid splits, incomplete transcripts, manual conflicts and program isolation passed')
