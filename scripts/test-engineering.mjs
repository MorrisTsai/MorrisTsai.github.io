import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {profiles,relevance} from '../pr/relevance.js'
import {engineeringTopics,matrix,sources} from '../pr/engineering.js'
import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {writeFileSync} from 'node:fs'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const pool=profiles(all,index,evidence),authority='Engineers Australia'
const rows=all.filter(x=>x.authorities.includes(authority))
assert.equal(rows.length,31)
assert.equal(Object.keys(engineeringTopics).length,31)
assert.equal(sources.length,6)
const mgr=rows.find(x=>x.name==='Engineering Manager')
const civil=rows.find(x=>x.name==='Civil Engineer')
const fields=(job,p,g)=>evaluate(job,{authority,...p,...Object.fromEntries(Object.entries(g).map(([k,v])=>['gate_Engineers_'+k,String(v)]))},evidence)
const gaps=(g={},p={},job=civil)=>fields(job,p,g)[0].issues.join('\n')
const code=job=>job.codes['2022']||job.codes['2013']
const emp={proof:'yes',relevant:'yes',eaType:'employee',eaPay:'yes',eaScope:'yes',eaRef:'yes',eaGov:'yes',eaDuties:5,eaRole:'engineer'}
const boss={...emp,eaRole:'manager',eaExecutive:'yes'}
const jobLine=(dates,name,hours=20)=>dates+' '+name+' paid '+hours+' hours per week in Australia'
const run=(job,work,decisions=[emp],options={},p={})=>analyse(job,{authority,...p},prepare('',work),{asOf:'2025-12',qualification:'2018-12',decisions,...options})
const report=[['version','code','occupation','first_synthetic_course','role_title','excluded_others','verified_months','missing_secondary_months','sub20_months','manager']]
for(const x of rows){
 const role=pool.get(x.name),topics=engineeringTopics[code(x)]
 const def=rules(x,evidence).find(g=>g.name===authority)
 assert.equal(new Set(def.fields.map(f=>f.key)).size,def.fields.length)
 assert.equal(fields(x,{eaRoute:'cdr'},{}).length,1)
 assert(def.fields.some(f=>f.key==='gate_Engineers_matrix'))
 for(const word of topics)assert.equal(relevance(word,role,'course').related,'direct',x.name+' '+word)
 for(const y of rows)if(x!==y)assert.notEqual(relevance(y.name,role).related,'direct',y.name+' → '+x.name)
 const job=jobLine('2018-01 - 2019-12',x.name)
 const r=run(x,job)
 assert.equal(r.periods.checked,12)
 assert.equal(r.entries[0].originalStart,'2018-01')
 assert.equal(r.engineering.engineer,12)
 const missing=run(x,job,[{...emp,eaGov:'no'}])
 assert.equal(missing.periods.checked,0)
 assert.equal(run(x,job,[{...emp,eaDuties:4}]).periods.checked,0)
 assert.equal(run(x,job,[{...emp,eaDuties:5.5}]).periods.checked,0)
 assert.equal(run(x,job,[emp],{qualification:''}).periods.checked,0)
 assert.equal(run(x,job,[emp],{},{gate_Engineers_submission:'2019-06-30'}).periods.checked,5)
 const short=run(x,jobLine('2019-01 - 2019-12',x.name,19))
 assert.equal(short.periods.checked,0)
 const self={...emp,eaType:'self',eaClients:'yes',eaBusiness:'yes',eaRef:'',eaDuties:'',eaGov:''}
 assert.equal(run(x,job,[self]).periods.checked,12)
 assert.equal(run(x,job,[{...self,eaBusiness:'no'}]).periods.checked,0)
 assert.equal(run(x,job+' as a lecturer',[{...emp,eaScope:''}]).periods.total,0)
 report.push([ruleVersion,code(x),x.name,topics[0],relevance(x.name,role).related,30,r.periods.checked,missing.periods.checked,short.periods.checked,x===mgr])
}
const test=(g,p={eaRoute:'wash'})=>gaps({category:'pe',coverage:'ordinary',basis:'entry',entry:2016,finish:2020,first:2016,last:2020,sign:2020,status:'full',...g},p)
assert.doesNotMatch(test({}),/正式签约方|申报认证期间|年份应为/)
assert.match(test({sign:2021}),/正式签约方/)
assert.match(test({entry:2015}),/申报认证期间/)
assert.doesNotMatch(test({basis:'finish',entry:2015}),/申报认证期间/)
assert.match(test({status:'temporary'}),/另核 CDR/)
assert.match(test({category:'ea'}),/协议类别/)
assert.match(test({entry:2015},{eaRoute:'aus'}),/申报认证期间/)
assert.doesNotMatch(test({coverage:'fr',entry:2015}),/申报认证期间/)
const lang=(language,date,s,submitted='2026-01-01')=>gaps({language,testDate:date,submission:submitted,...Object.fromEntries(s.map((v,i)=>['band'+i,v]))})
for(const [k,a,b] of [['ielts',[6,6,6,6],[6,6,6,6]],['toefl',[12,13,21,18],[16,16,19,19]],['pte',[50,50,50,50],[47,48,51,54]],['cam',[169,169,169,169],[169,169,169,169]],['cert',null,[57,60,64,70]],['met',null,[56,55,57,48]],['celpip',null,[7,7,7,7]]]){
 for(const [date,cuts] of [['2025-08-06',a],['2025-08-07',b]]){
  if(!cuts){assert.match(lang(k,date,b),/不在/);continue}
  assert.doesNotMatch(lang(k,date,cuts),/尚差|不在|不符合该考试/)
  for(let i=0;i<4;i++)assert.match(lang(k,date,cuts.with(i,cuts[i]-1)),/尚差 1 分/)
 }
}
assert.match(lang('ielts','2022-12-31',[6,6,6,6]),/超过三年/)
assert.match(gaps({language:'study',weeks:91,level:5}),/尚差 1周/)
assert.doesNotMatch(gaps({language:'study',weeks:92,level:6}),/尚差/)
for(const cat of ['pe','ea','et','em']){
 const keys=matrix('',cat).required
 assert.equal(keys.length,cat==='em'?8:16)
 const lines=keys.map((k,i)=>k+' CE'+(1+i%3)+'.1')
 const valid=matrix(lines.join('\n'),cat)
 assert.deepEqual(valid.episodes,[1,2,3])
 assert.equal(valid.missing.length,0)
 assert.equal(matrix(lines.slice(1).concat(lines[1]).join('\n'),cat).missing.length,1)
 assert.equal(matrix(keys[0]+' CE4.1',cat).invalid.length,1)
 const check=gaps({category:cat,matrix:lines.join('\n')},{eaRoute:'cdr',episodes:3},cat==='em'?mgr:civil)
 assert.doesNotMatch(check,/缺少段落引用|未覆盖三篇/)
}
const duration=(eaEng,eaManager)=>gaps({},{eaEng,eaManager},mgr)
assert.match(duration(59,24),/专业工程师工作月数 尚差 1个月/)
assert.match(duration(60,23),/工程管理工作月数 尚差 1个月/)
assert.doesNotMatch(duration(60,24),/尚差/)
const pair=(a,b)=>[jobLine(a,'Civil Engineer'),jobLine(b,mgr.name)].join('\n')
const pass=run(mgr,pair('2019-01 - 2023-12','2024-01 - 2025-12'),[emp,boss])
assert.deepEqual(recommendInputs(pass,{}),{eaEng:60,eaManager:24})
assert.equal(pass.engineering.second,'2025-12')
const conflict=run(mgr,pair('2019-01 - 2023-12','2023-12 - 2025-12'),[emp,boss])
assert.equal(conflict.engineering.overlap,1)
assert.equal(conflict.engineering.engineer,59)
assert.equal(conflict.engineering.management,0)
const early=run(mgr,pair('2021-01 - 2025-12','2019-01 - 2020-12'),[emp,boss])
assert.equal(early.engineering.early,24)
assert.equal(early.engineering.management,0)
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+report.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('EA · 31 roles · 930 title negatives · 56 competency IDs · 7 exams · accreditation and employment timelines passed')

import {readIndex,indexFor} from '../pr/engineering.js'
const raw='Summary statement\nEM 1.1: CE1.1, CE3.2\nEM1.2 | CE2.6\nEM1.3 This line is not a reference'
const parsed=readIndex(raw)
assert.deepEqual(parsed.values,['EM1.1 CE1.1, CE3.2','EM1.2 CE2.6'])
assert.deepEqual(parsed.unread,[4])
assert(!indexFor([raw,raw],'em').value)
assert(!indexFor([raw],'pe').value)
assert(!indexFor(['EM1.9 CE1.1'],'em').value)
assert.equal(indexFor([raw],'em').value,parsed.values.join('\n'))
assert.deepEqual(readIndex('2022-01 - 2024-01 PE Engineer\nME100 Construction 6 HD'),{values:[],unread:[]})
console.log('Local EA summary index · category, multiple versions, stray text and invalid IDs passed')

const datesReport=['Version,ANZSCO,Occupation,From,To,Months,Days,OneDayShort,OneDayLeave,NoEvidence']
for(const x of rows){
 const text=jobLine('2018-01-01 - 2024-01-15',x.name)
 const options={completed:'2019-01-15'}
 const trial=(s=text,decision=emp,opt=options,params={})=>run(x,s,[decision],opt,params)
 const result=trial(),e=result.engineering
 assert.deepEqual(e,trial().engineering)
 assert.deepEqual(e,trial().engineering)
 assert.equal(e.engineer,60,x.name+' '+JSON.stringify(e.rows))
 assert.equal(e.professional.days,1826)
 assert.equal(e.professional.blocks[0].from,'2019-01-16')
 assert.equal(trial(text.replace('01-15','01-14')).engineering.engineer,59)
 const split=run(x,[jobLine('2019-01-16 - 2021-02-03',x.name),jobLine('2021-02-04 - 2024-01-15',x.name)].join('\n'),[emp,emp],options)
 assert.equal(split.engineering.engineer,60)
 assert.equal(split.engineering.professional.days,1826)
 const overlap=run(x,text+'\n'+text,[emp,emp],options)
 assert.equal(overlap.engineering.professional.days,1826)
 const leave=trial(text,{...emp,eaLeave:'2020-02-29'})
 assert.equal(leave.engineering.professional.days,1825)
 assert.equal(leave.engineering.engineer,59)
 assert.equal(leave.periods.checked,result.periods.checked-1)
 const double=trial(text,{...emp,eaLeave:'2020-02-28 至 2020-03-03\n2020-02-29 至 2020-03-05'}).engineering
 assert.equal(double.rows[0].leave.length,1)
 assert.equal(double.professional.days,1826-7)
 for(const invalid of ['2021-02-29','2022-03-01 至 2022-02-28','2025-01-01','annual leave']){
  assert.equal(trial(text,{...emp,eaLeave:invalid}).engineering.engineer,0)
 }
 const missing=trial(text,{...emp,eaGov:''}).engineering
 assert.equal(missing.engineer,0)
 assert.equal(trial(text,{...emp,hours:19}).engineering.engineer,0)
 assert.equal(trial(text,{...emp,eaDuties:4}).engineering.engineer,0)
 assert.equal(trial(text,{...emp,eaScope:''}).engineering.engineer,0)
 assert.equal(trial(text,{...emp,relevant:'no'}).engineering.engineer,0)
 assert.equal(trial(text,{...emp,paid:'no'}).engineering.engineer,0)
 assert.equal(trial(text,emp,options,{gate_Engineers_submission:'2024-01-15'}).engineering.engineer,59)
 assert.equal(trial(text,emp,options,{gate_Engineers_submission:'2024-01-16'}).engineering.engineer,60)
 assert.equal(trial(text,emp,{...options,asOf:'2023-12'}).engineering.engineer,59)
 assert.equal(trial(text,emp,{completed:'2021-02-29'}).engineering.engineer,0)
 const current=text.replace('2024-01-15','Present')
 assert.equal(trial(current).engineering.engineer,0)
 assert.equal(trial(current,{...emp,current:true},options,{gate_Engineers_submission:'2024-01-16'}).engineering.engineer,60)
 datesReport.push([ruleVersion,code(x),'"'+x.name+'"',e.from,e.professional.blocks[0].to,e.engineer,e.professional.days,59,leave.engineering.engineer,missing.engineer].join(','))
}
const target=pair('2017-06-16 - 2022-06-15','2022-06-16 - 2024-06-15')
const ea=(text=target,decisions=[emp,boss])=>run(mgr,text,decisions,{completed:'2017-06-15'})
const complete=ea()
assert.equal(complete.engineering.fifthDay,'2022-06-15')
assert.equal(complete.engineering.secondDay,'2024-06-15')
assert.deepEqual(recommendInputs(complete,{}),{eaEng:60,eaManager:24})
const short=ea(target.replace('2024-06-15','2024-06-14'))
assert.equal(short.engineering.management,23)
assert(evaluate(mgr,{authority,eaEng:60,eaManager:24},evidence,short)[0].issues.some(t=>t.includes('工程管理申报 24 个月，按已核实日期试算 23 个月')))
const collision=ea(target.replace('2022-06-16','2022-06-15')).engineering
assert.equal(collision.overlapDays,1)
assert.equal(collision.engineer,59)
assert.equal(collision.management,0)
assert.equal(ea(target,[emp,{...boss,eaExecutive:'no'}]).engineering.management,0)
const reset=ea(target,[emp,{...boss,eaLeave:'2023-06-10 至 2023-06-20'}])
assert.equal(reset.engineering.secondDay,'')
assert.equal(reset.engineering.management,22)
const self=ea(target,[{...emp,eaType:'self',eaClients:'yes',eaBusiness:'yes'},boss])
assert.equal(self.engineering.secondDay,'2024-06-15')
const parsedDates=prepare('Bachelor of Engineering\nCompletion date: 2017-06-15',target)
assert.equal(analyse(mgr,{authority},parsedDates,{asOf:'2025-12',decisions:[emp,boss]}).engineering.secondDay,'2024-06-15')
if(process.argv[2])writeFileSync(process.argv[2].replace(/\.csv$/,'-days.csv'),datesReport.join('\n')+'\n')
console.log('EA exact days · 31 roles ×3, graduation, leave, submission, role changes, collisions and manager sequence passed')

for(const x of rows){
 const base=jobLine('2020-01-15 - 2020-03-15',x.name)
 const periods='2020-03-01 至 2020-04-30\n2019-11-01 至 2020-02-28'
 for(const [type,key] of [['employee','eaGovDates'],['self','eaInvoiceDates']]){
  const calculate=s=>run(x,base,[{...emp,eaType:type,eaBusiness:'yes',eaClients:'yes',[key]:s}])
  const missing=calculate(periods)
  assert.deepEqual(missing.engineering.rows[0].proof.gaps,[{from:'2020-02-29',to:'2020-02-29',days:1}])
  assert.equal(missing.engineering.engineer,0)
  assert.equal(missing.periods.checked,0)
  assert.equal(calculate(periods+'\n2020-02-29 to 2020-03-01').engineering.engineer,2)
  assert.equal(calculate('2020-02-30 至 2020-03-01').engineering.engineer,0)
  assert.equal(calculate('2020-01-15 至 2020-03-15').engineering.engineer,2)
 }
 const check=(service,serviceProof)=>fields(x,{authority},{employment:'yes',service,serviceProof})[0]
 assert(check('required','no').issues.some(t=>t.includes('兵役')))
 assert(!check('required','yes').issues.some(t=>t.includes('兵役')))
 assert(!check('none','no').issues.some(t=>t.includes('兵役')))
}
console.log('EA · 31 employment and self-employment coverage reconciliations, leap-day gaps and applicable service proof passed')

// Independent daily oracle for the event sweep. Cover staggered contracts,
// leave during concurrent employment, duplicate periods and cutoff dates.
import {engineeringTimeline} from '../pr/ea-service.js'
const label=n=>new Date(Date.UTC(2023,10,n+1)).toISOString().slice(0,10)
let seed=12201
const roll=n=>{seed=seed*16807%2147483647;return seed%n}
for(let iteration=0;iteration<125;iteration++){
 const expected=Array.from({length:250},()=>new Set()),jobs=[]
 const first=roll(40),last=180+roll(70)
 for(let i=1;i<=8;i++){
  const start=roll(175),end=start+roll(75)
  const role=roll(2)?'engineer':'manager'
  const absent=start+roll(end-start+1),returning=Math.min(absent+roll(12),end)
  const confirmed=roll(6)!==0
  jobs.push({startDay:label(start),endDay:label(end),eaLeave:label(absent)+' 至 '+label(returning),proof:confirmed?'yes':'no',reference:'yes',engineering:{role,base:[],issues:[],evidence:[]}})
  if(confirmed)for(let d=Math.max(first,start);d<=Math.min(last,end);d++)if(d<absent||d>returning)expected[d].add(role)
 }
 const calc=items=>engineeringTimeline({entries:items,award:2023*12},true,'2024-12',label(last+1),label(first-1))
 const r=calc(jobs),reverse=calc(jobs.slice().reverse())
 const state=expected.map(s=>s.size>1?'overlap':s.size?[...s][0]:'')
 for(const result of [r,reverse]){
  const days=state.map(()=>''),index=new Map(days.map((_,i)=>[label(i),i]))
  for(const interval of result.timeline){
   const a=index.get(interval.from),b=index.get(interval.to)
   assert(a!==undefined&&b!==undefined&&a<=b)
   for(let i=a;i<=b;i++){assert(!days[i]);days[i]=interval.role}
  }
  assert.deepEqual(days,state)
  assert.equal(result.overlapDays,state.filter(s=>s==='overlap').length)
  assert.equal(result.earlyDays,state.filter(s=>s==='manager').length)
  assert.equal(result.professional.days,state.filter(s=>s==='engineer').length)
 }
}
console.log('EA event sweep compared to 62,500 daily statuses in both input orders')

import {eaFields} from '../pr/ea-subjects.js'
import {documentBreak} from '../pr/course-ledger.js'
import {submittedRank,submittedEvidence} from '../pr/submitted.js'
import {buildFinder} from '../pr/search.js'
const examples={
 233911:'Flight Mechanics|飛行力學',233912:'Farm Machinery|農業機械',233913:'Tissue Engineering|組織工程',312999:'Instrument Calibration|儀器校正',
 233111:'Reactor Design|反應器設計',233211:'Structural Engineering|結構力學',312211:'Structural Detailing|土木製圖',
 233311:'Electric Drives|電機機械',312311:'Electrical Drawing|電氣製圖',312411:'PCB Design|電子製圖',233411:'Digital Circuits|數位電路',
 133211:'Engineering Leadership|工程管理',233999:'Robotics Engineering|機器人工程',233914:'Engineering Prototyping|工程技術實務',
 233915:'Water Treatment|污水處理',233212:'Slope Stability|邊坡穩定',233511:'Quality Engineering|品質工程',233112:'Polymer Engineering|高分子工程',
 233512:'Machine Design|機械設計',312511:'Mechanical Drawing|機械製圖',233611:'Mine Ventilation|礦井通風',233916:'Ship Stability|船舶穩性',
 233612:'Well Completion|採油工程',233513:'Plant Maintenance|生產工程',233214:'Seismic Design|耐震設計',
 263311:'Antenna Design|天線設計',313212:'Fibre Optic Testing|光纖測試',263312:'Mobile Networks|行動通訊網路',
 313213:'Radio Network Planning|通信網路規劃',313214:'Network Fault Diagnosis|網路故障診斷',233215:'Railway Engineering|鐵路工程'
}
assert.deepEqual(Object.keys(eaFields),Object.keys(examples))
const unit=(title,n=1)=>'CIV10'+n+' '+title+' 6 credits HD'
for(const row of rows){
 const test=(s,courses={},outline='')=>analyse(row,{authority},prepare(s,'',outline),{asOf:'2025-12',courses}).education
 for(const title of examples[code(row)].split('|')){
  const s=unit(title),e=test(s)
  assert.equal(e.summaries[0].subjectCredits,6,title)
  assert.equal(e.summaries[0].relevant,6,title)
  assert.deepEqual(e,test(s))
  assert.equal(test(s+'\n'+s).summaries[0].relevant,6)
  for(const invalid of [test(s.replace('HD','FAIL')),test(s,{0:{related:'no'}}),test(s+'\n'+s.replace('HD','P')),test(s,{},'Unit code: CIV101\nTopics: not taught')]){
   assert.equal(invalid.summaries[0].relevant,0,title)
   assert.equal(invalid.summaries[0].subjectCredits,0,title)
  }
 }
}
const outlineStudy=unit('Special Topics')
const viaOutline=analyse(civil,{authority},prepare(outlineStudy,'','Unit code: CIV101\nTopics: Structural Engineering'),{asOf:'2025-12'})
assert.match(viaOutline.education.rows[0].subjects[0],/大纲/)
const finder=buildFinder(all,index)
const support=study=>submittedRank(all,finder,evidence,{study},'2025-12').find(m=>m.row===civil)?.subjectSupport
for(const [a,b] of [['Structural Engineering','Soil Mechanics'],['結構力學','土壤力學']]){
 const one=unit(a),two=unit(b,2)
 const combined=one+'\n'+two
 assert.equal(support(combined)?.courses.length,2)
 for(const bad of [one,one+'\n'+documentBreak+'\n'+two,one+'\n'+two.replace('HD','FAIL'),one+'\n'+unit('Bridge Engineering',2)])assert.equal(support(bad),undefined)
 const program=submittedEvidence([civil],{study:combined},'2025-12')[0].branches[0].programs[0]
 assert.equal(program.relevant,12)
 assert.equal(program.subjects.length,2)
}
console.log('Engineering subject evidence · 31 occupations, 62 bilingual titles, corrections, retakes, outlines and isolated degree support passed')
