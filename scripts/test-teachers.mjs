import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {profiles,relevance} from '../pr/relevance.js'
import {teaching,checklist,placements} from '../pr/teacher.js'
import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {stabilise} from '../pr/structure.js'
import {writeFileSync} from 'node:fs'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const pool=profiles(all,index,evidence),authority='AITSL'
const rows=all.filter(x=>x.authorities.includes(authority))
assert.equal(rows.length,7)
const job=code=>rows.find(x=>x.codes['2013']===code)
const input=g=>Object.fromEntries(Object.entries(g).map(([k,v])=>['gate_AITSL_'+k,String(v)]))
const test=(code,g={},p={})=>evaluate(job(code),{authority,...input(g),...p},evidence)[0].issues.join('\n')
const upper='STP 1: Primary School, ages 10-12, 11 days'
const lower='STP 2: Secondary School ages 13-15, 34 days'
const split=upper+'\n'+lower
import {mask} from '../pr/mask.js'
const scrub=mask(split.replace('Primary','Sample Park Primary'))
assert.doesNotMatch(scrub,/Sample|Park/)
assert.equal(mask(scrub),scrub)
assert.equal(placements(scrub,'241311','','split').practice,45)
assert.equal(mask('TE100 Middle School Education 6 HD'),'TE100 middle school Education 6 HD')
assert.equal(mask('Example University'),'[学校]')
assert.match(mask('Middle School Teacher'),/middle school Teacher/)
for(const marker of ['Present','Current','Ongoing','Now']){
 const text='2019-03-15 - '+marker+' Sample Park Primary School Teacher paid 20 hours per week'
 const safe=mask(text)
 assert.equal(safe,'2019-03-15 - '+marker+' [学校] primary school Teacher paid 20 hours per week')
 assert.equal(mask(safe),safe)
 assert.equal(prepare('',safe).employment.jobs[0].current,true)
 assert.equal(mask(marker+' Park Primary School'),'[学校] primary school')
}
const docs={statement:'yes',supervised:'yes',age:'yes'}
const school={'241213':'Primary School ages 7–9','241311':'Middle School ages 10-15','241411':'Secondary School ages 15 to 17','241511':'Special Needs School ages 8-16','241512':'School for the Deaf ages 8-16','241513':'School for the Blind ages 8-16','241599':'Special Education School ages 8-16'}
const report=[['version','occupation','code','simulated_STP_days','simulated_AU_months','cross_title_checks','source','AU_days','AU_reference','overseas_reference','overlap_days']]
const proof=teachingCode=>({proof:'yes',relevant:'yes',registeredSchool:'yes',qualifiedDate:'yes',employerLetter:'yes',teachingCode,region:'au'})
const run=(code,lines,decisions=[proof(code)],config={},p={},study='')=>analyse(job(code),{authority,...p},prepare(study,lines),{asOf:'2025-12',qualification:'2018-12',decisions,...config})
const work=(a='2018-01',b='2019-12',h=20,name='Primary School Teacher')=>a+' - '+b+' '+name+' paid '+h+' hours per week'
for(const x of rows){
 const code=x.codes['2013'],role=pool.get(x.name)
 assert(rules(x,evidence)[0].links.includes(checklist(code)))
 const line='STP: '+school[code]+', 45 days'
 const p=input({...docs,format:'inside',setting:'school'})
 const r=run(code,work(undefined,undefined,20,x.name),undefined,{},p,line)
 assert.equal(r.teacher.stp.practice,45,code)
 assert.equal(recommendInputs(r,p).practice,45)
 assert.equal(recommendInputs(r,{}).practice,undefined)
 assert.equal(r.teacher.counts.au,12)
 assert.equal(r.periods.checked,12)
 assert.match(test(code,{},{practice:44}),/尚差 1天/)
 assert.match(test(code,{},{higher:47}),/尚差 1个月/)
 assert.match(test(code,{},{ite:11}),/尚差 1个月/)
 assert.match(test(code,{},{ite:60,higher:48}),/不能超过/)
 for(const other of rows)if(x!==other){
  assert.notEqual(relevance(other.name,role).related,'direct',x.name+' '+other.name)
  const k=other.codes['2013']
  assert.equal(run(code,work(),[proof(k)]).teacher.counts.au,code.slice(0,4)===k.slice(0,4)?12:0)
 }
 for(const word of teaching[code].slice(4))assert.equal(relevance(word,role,'course').related,'direct',word)
 if(code.startsWith('2415')){
  assert.match(test(code,{format:'inside',inside:'no'}),/ITE 实习在/)
  assert.doesNotMatch(test(code,{format:'separate'}),/ITE 实习在/)
  if(['241512','241513'].includes(code)){
   assert.match(test(code,{format:'separate',additional:29}),/尚差 1天/)
   assert.doesNotMatch(test(code,{format:'separate',additional:30}),/尚差 1天/)
   const extra='STP: separate qualification '+school[code]+' 30 days'
   const r=placements(line+'\n'+extra,code,'separate')
   assert.equal(r.practice,45);assert.equal(r.additional,30)
   assert.equal(placements(extra,code,'inside').practice,0)
  }
 }
 const exact=(from='2019-03-15',to='2020-03-14',changes={},config={},request='2021-03-15')=>run(code,work(from,to,20,x.name),[{...proof(code),...changes}],config,input({ses:'yes',request}))
 const full=exact()
 for(let t=0;t<2;t++)assert.deepEqual(exact(),full)
 const {service,months:calendar}=full.teacher
 assert.equal(service.au.days,366,JSON.stringify(full.entries))
 assert.equal(service.au.reached,'2020-03-14')
 assert.equal(full.periods.checked,12)
 assert.equal(calendar.reduce((n,m)=>n+m.au,0),366)
 assert.equal(calendar.length,13)
 assert.equal(exact(undefined,'2020-03-13').teacher.counts.au,11)
 assert.equal(exact(undefined,undefined,{},{completed:'2019-03-15'}).teacher.counts.au,11)
 assert.equal(exact(undefined,undefined,{},{completed:'2019-03-14'}).teacher.counts.au,12)
 assert.equal(exact(undefined,undefined,{endDay:''}).teacher.counts.au,0)
 assert.equal(exact(undefined,undefined,{},{} ,'2029-03-15').teacher.counts.au,12)
 assert.equal(exact(undefined,undefined,{},{} ,'2029-03-16').teacher.counts.au,11)
 const overseas=exact(undefined,'2022-03-14',{region:'off'},{},'2022-03-15')
 assert.equal(overseas.teacher.service.off.reached,'2022-03-14')
 assert.equal(overseas.teacher.counts.off,36)
 const current=exact(undefined,'Present',{current:true,letterDate:'2020-03-14'})
 assert.equal(current.teacher.service.au.days,366)
 assert.equal(exact(undefined,'Present',{current:true,letterDate:'2020-03-13'}).teacher.counts.au,11)
 assert.equal(exact(undefined,'Present',{current:true,letterDate:'2022-03-13'}).teacher.counts.au,0)
 const lines=work('2019-03-15','2020-03-14',20,x.name)+'\n'+work('2020-03-14','2020-04-14',20,x.name)
 const conflict=run(code,lines,[proof(code),{...proof(code),region:'off'}])
 assert.deepEqual(Object.values(conflict.teacher.service).map(s=>s.days),[365,31,1])
 assert.equal(conflict.teacher.months.find(m=>m.month==='2020-03').unknown,1)
 assert.equal(run(code,lines,[proof(code),proof(code)]).teacher.service.au.days,397)
 const dated='STP 1: '+school[code]+', 25 days, 2018-02-01 to 2018-03-01'
 const other='STP 2: '+school[code]+', 20 days, 2018-03-01 to 2018-04-01'
 const pract=s=>placements(s,code,'inside','school')
 assert.equal(pract(dated+'\n'+other).practice,0)
 assert.equal(pract(dated+'\n'+other.replace('03-01','03-02')).practice,45)
 assert.equal(pract(dated.replace('25 days','40 days')).practice,0)
 assert.equal(pract(dated.replace('02-01','02-30')).practice,0)
 const bad={...p,...input({placements:dated+'\n'+other}),practice:45}
 const result=evaluate(x,{...bad,authority},evidence,run(code,'',[],{},bad))[0]
 assert.match(result.issues.join(),/实习申报与分段/)
 report.push([ruleVersion,x.name,code,r.teacher.stp.practice,r.teacher.counts.au,6,checklist(code),service.au.days,service.au.reached,overseas.teacher.service.off.reached,conflict.teacher.service.unknown.days])
}
const stp=placements(split,'241311','','split')
assert.equal(stp.practice,45);assert.equal(stp.lower,34);assert.equal(stp.primary,11)
assert.equal(placements(split+'\n'+upper,'241311','','split').practice,45)
assert.equal(placements(split+'\n'+upper.replace('11 days','12 days'),'241311','','split').practice,34)
assert.equal(placements(split,'241311','','school').practice,0)
assert.equal(placements('受督導教學實習 小學 6至8歲 45天','241213').practice,45)
for(const line of ['STP 45 days Primary School ages 4-8','STP required 45 days Primary School ages 5-12','STP 45 days Secondary School ages 5-12','STP 45 days Primary School','STP 45 days Primary School ages 5-12 total','STP 12 days 33 days Primary School ages 8-9','paid 45 days as Primary School Teacher ages 7-9']){
 assert.equal(placements(line,'241213').practice,0,line)
}
assert.equal(stabilise(split,[split],[]).values.filter(e=>e.key==='study').length,2)
assert.match(test('241311',{setting:'split',primary:10,lower:10},{practice:45}),/之和/)
assert.doesNotMatch(test('241311',{setting:'split',primary:10,lower:35},{practice:45}),/之和|尚差 1天/)
const study=g=>test('241213',{awards:2,country1:'au',country2:'uk',level1:7,level2:8,type1:'award',type2:'ite',duration1:36,duration2:12,...g},{teachEnglish:'study'})
assert.doesNotMatch(study({}),/英语合资格学习|途径缺/)
assert.match(study({type1:'doctor',level1:10}),/英语合资格学习尚差 12 个月/)
assert.match(study({type2:'award'}),/途径缺/)
assert.match(study({country2:'other'}),/途径缺/)
assert.match(study({level1:6}),/尚差 36 个月/)
assert.match(study({duration2:11}),/途径缺/)
const exam=date=>test('241213',{exam:'2023-08-01',submission:date,mode:'osr'},{teachEnglish:'ielts',ieltsL:8,ieltsS:8,ieltsR:7,ieltsW:7})
assert.match(exam('2026-08-02'),/已超过三年/)
assert.match(exam('2026-08-01'),/正好三年/)
assert.doesNotMatch(exam('2026-07-31'),/超过三年|尚差|正好三年/)
assert.match(test('241213',{timing:'yes'}),/结果信填写截止日/)
assert.match(test('241213',{ses:'yes',from:'2023-01-01',until:'2025-01-01',request:'2025-02-01'}),/有效期内/)
const au=proof('241213')
const months=(lines,d=[au],opts={},p={})=>run('241213',lines,d,opts,p).teacher.counts
assert.equal(months(work('2012-01','2025-12'),[au],{qualification:'2011-12'}).au,120)
assert.equal(months(work('2018-01','2019-12',19)).au,0)
for(const k of ['registeredSchool','qualifiedDate','employerLetter','proof'])assert.equal(months(work(),[{...au,[k]:'no'}]).au,0)
assert.equal(months(work('2019-01','Present'),[{...au,current:true,letterDate:'2019-12-30'}]).au,11)
assert.equal(months(work('2019-01','Present'),[{...au,current:true,letterDate:'2019-12-31'}]).au,12)
assert.equal(months(work('2019-01','Present'),[{...au,current:true}]).au,0)
assert.equal(months(work(),[au],{},input({ses:'yes',request:'2019-06-01'})).au,5)
assert.equal(months(work()+'\n'+work(),[au,au]).au,12)
assert.deepEqual(months(work()+'\n'+work(),[au,{...au,region:'off'}]),{au:0,off:0,unknown:12})
for(const v of ['ages 10+', 'ages 10 years to 17','ages 12.5','ages 10-17'])assert.equal(placements(upper.replace('ages 10-12',v),'241213').practice,0,v)
for(const v of ['10 – 11','10 to 11','10.5'])assert.equal(placements(upper.replace('11 days',v+' days'),'241213').practice,0,v)
assert.equal(placements(upper+'\n'+upper.replace('11 days','pending'),'241213').practice,0)
assert.equal(months(work('2019-01','Present'),[{...au,current:true,letterDate:'2019-12-31'}],{},input({ses:'yes',request:'2019-06-01'})).au,0)
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+report.map(row=>row.map(v=>'"'+v+'"').join(',')).join('\r\n')+'\r\n')
console.log('AITSL · 7 occupations, 42 cross-role comparisons, practice days, English, award timing and SES passed')
