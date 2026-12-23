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

import {socialPlacements,socialRoutes,socialSources} from '../pr/social.js'
import {socialPrograms} from '../pr/social-programs.js'
const x=all.find(x=>x.name==='Social Worker'),authority='AASW'
const gates=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>['gate_AASW_'+k,String(v)]))
const base={authority,socialRoute:'work',...gates({submission:'2026-01-01',award:'2014-12-31',region:'both'})}
const form=(p={})=>({...base,...p})
const issues=(route,values,p={})=>evaluate(x,form({socialRoute:route,...gates(values),...p}),evidence)[0].issues.join('\n')
const fields=rules(x,evidence)[0].fields
const visible=(k,p)=>fields.find(f=>f.key==='gate_AASW_'+k).when(p)
const report=(body,decisions,p={},study='')=>analyse(x,form(p),prepare(study,body),{asOf:'2026-06',fullTime:38,decisions})
assert.equal(Object.keys(socialRoutes).length,8)
assert.equal(Object.values(socialSources).filter(Boolean).length,20)
assert.match(issues('work',{award:'2025-12-01',au:12,off:0}),/超过资格完成/)
assert.equal(new Set(fields.map(f=>f.key)).size,fields.length)
assert.equal(socialPrograms.length,226)
const csv=['version,code,route,state,school,program']
let starts=0,historical=0,restricted=0
for(const [i,[state,school,title]] of socialPrograms.entries()){
 const nz=state.startsWith('NZ'),route=nz?'nz':'aus',k=nz?'nzProgram':'auProgram'
 const opt=fields.find(f=>f.key==='gate_AASW_'+k).values['p'+i]
 assert(opt.includes(school)&&opt.includes(title))
 const v={[k]:'p'+i}
 if(!nz){
  const year=title.match(/\b(19\d\d|20\d\d)\b/)?.[1]
  if(year){
   starts++
   assert.match(issues(route,{...v,award:(+year-1)+'-12-31'}),/早于清单/)
   assert.doesNotMatch(issues(route,{...v,award:year+'-01-01'}),/早于清单/)
  }
 }
 if(state==='NZ2'){
  historical++
  assert(visible('commenced',{socialRoute:'nz',...gates(v)}))
  assert.match(issues(route,{...v,commenced:'2005-12-31',award:'2010-01-01'}),/历史二须在 2005.*\n历史二须在 2009/)
  assert.doesNotMatch(issues(route,{...v,commenced:'2005-12-30',award:'2009-12-31'}),/历史二须在/)
 }
 if(state==='NZ1'&&/\(19\d\d\s*[-–]/.test(title)){
  restricted++
  assert.match(issues(route,{...v,award:'2020-01-01'}),/超出历史/)
 }
 csv.push([ruleVersion,'272511',route,state,school,title].map(v=>JSON.stringify(v)).join(','))
}
assert.equal(historical,23);assert.equal(restricted,6);assert.equal(starts,95)
const auProgram='p'+socialPrograms.findIndex(r=>r[2].includes('M6012'))
assert.match(issues('aus',{auProgram,monash:'m6012',award:'2016-12-31'}),/早于清单/)
assert.doesNotMatch(issues('aus',{auProgram,monash:'original',award:'2016-12-31'}),/早于清单/)
assert.match(issues('aus',{auProgram:'p'+socialPrograms.findIndex(r=>r[2].includes('June 2026')),intake:'2026-06-01',award:'2028-06-01'}),/停招/)
const overseas={socialRoute:'overseas'}
const line1='Placement 1: Year 2, direct practice, 500 hours'
const line2='Placement 2: Year 3, indirect practice, 500 hours'
const study=line1+'\n'+line2
assert.equal(stabilise(study,[study],[]).values.filter(v=>v.key==='study').length,2)
const r=report('',[],overseas,study)
assert.deepEqual(recommendInputs(r,overseas),{placements:2,placementHours:1000,gate_AASW_direct:1,gate_AASW_years:2})
assert.deepEqual(r,report('',[],overseas,study))
assert.deepEqual(socialPlacements('實習 1：第2學年 直接服務 600 小時\n实习 2：第3学年 间接服务 400 小时').hours,1000)
assert.equal(socialPlacements(line1+'\n'+line1.replace('1:','01:')).count,1)
assert.equal(socialPlacements(study+'\n'+line1.replace('500','490')).hours,500)
for(const v of ['pending 500 hours','not completed 500 hours','500 hours per week','400 to 500 hours','500-600 hours','500 hours and 100 hours','500.5 hours','failed 500 hours','1,500 hours','total 500 hours'])assert.equal(socialPlacements('Placement 1: '+v).count,0,v)
const course=report('',[],overseas,'Subject Credits Grade\nSWK201 Human Rights 6 HD\nSWK202 Social Policy 6 D\nSWK301 First Nations 6 F').social
assert.deepEqual(course.courses.map(c=>c.candidate),[true,true,false])
assert.equal(course.missing.length,1)
const iq=(h,n=2,o={})=>issues('overseas',o,{placements:String(n),placementHours:String(h)})
assert.match(iq(499),/低于 500/);assert.match(iq(500),/恰好 500/);assert.match(iq(501),/可提出补证/)
assert.match(iq(1000,1),/不足两段/);assert.doesNotMatch(iq(1000),/可提出补证|恰好 500|低于 500/)
assert.match(iq(999,2,{deficit:'statement',caseDate:'2018-12-31',words:4801}),/超出输入范围/)
assert.match(iq(999,2,{deficit:'statement',caseDate:'2018-12-31'}),/近七年/)
assert.doesNotMatch(iq(999,2,{deficit:'statement',caseDate:'2019-01-01',words:4800}),/超出输入范围|近七年/)
assert.match(iq(999,2,{deficit:'asye'}),/ASYE 档案/)
assert.match(iq(999,2,{deficit:'other'}),/实习明细/)
assert.doesNotMatch(issues('aus',{}),/实习段数|实习总时数/)
assert.match(issues('phd',{}),/博士学位专属/)
assert.match(issues('graduate',{}),/仅核对 485/)
assert.match(issues('reissue',{}),/补发不推算/)
for(const submission of ['2025-09-30','2026-04-02'])assert.match(issues('renew',{prior:'2023-01-01',submission}),/超出到期/)
for(const submission of ['2025-10-01','2026-04-01'])assert.doesNotMatch(issues('renew',{prior:'2023-01-01',submission}),/超出到期/)
const lang={english:'two',exam1:'2025-01-01',result1:'2025-01-08',exam2:'2025-07-01',result2:'2025-07-05',band10:6.5,band11:7,band12:7,band13:7,band20:7,band21:6.5,band22:7,band23:7}
for(const route of ['aus','nz','overseas','renew','reissue','phd']){
 const check=o=>issues(route,{...lang,...o})
 assert.doesNotMatch(check({}),/未达到|相隔不超过/)
 for(let i=0;i<4;i++){
  assert.match(check({['band1'+i]:6,['band2'+i]:8}),/尚差 0.5分/)
  assert(check({['band1'+i]:6.5,['band2'+i]:6.5}).includes(['听力','阅读','写作','口语'][i]+'未达到'))
 }
 assert.match(check({exam2:'2025-07-02'}),/相隔不超过/)
 assert.match(check({english:'one'}),/听力未达到/)
 assert.match(check({english:'one',exam1:'2022-12-01',result1:'2022-12-31'}),/36 个月/)
 const osr={english:'osr',component:'b0',score:7,retake:'2025-03-02',retakeResult:'2025-03-03'}
 assert.doesNotMatch(check(osr),/未达到|60 天|12 个月/)
 assert.match(check({...osr,component:'b1'}),/听力未达到/)
 assert.match(check({...osr,retake:'2025-03-03'}),/60 天/)
 assert.match(check({...osr,submission:'2026-03-04'}),/12 个月/)
 assert.match(check({english:'education',study:35}),/尚差 1个月/)
}
const job=(a,b,h=30,region='in Australia')=>a+' - '+b+' Social Worker '+region+' paid '+h+' hours per week'
const verified={relevant:'yes',proof:'yes',swRole:'title',swActive:'yes',swDocs:'yes',swPayroll:'yes'}
const body=job('2012-01','2022-12',25,'overseas employment')+'\n'+job('2023-01','2026-05')
const run=()=>report(body,[verified,verified])
const result=run(),s=result.social
assert.deepEqual(run(),result)
assert.deepEqual(s.inputs,{gate_AASW_au:36,gate_AASW_off:84})
assert.equal(s.timeline.length,120)
for(const [i,t] of s.timeline.entries()){
 const month=(2016+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'),au=i>=84
 assert.deepEqual(t,{month,source:au?2:1,sources:[au?2:1],region:au?'au':'off',hours:au?30:25})
 assert.equal(s.rows[au?1:0].quarters[Math.floor((au?i-84:i)/3)],month.slice(0,4)+'Q'+(Math.floor(i%12/3)+1))
}
assert.deepEqual(s.rows[1].years,[2023,2024,2025])
assert.equal(report(body,[verified,verified],overseas).social.timeline.length,0)
const single=(h,v={})=>report(job('2025-01','2025-12',h),[{...verified,...v}]).social.totals.au
assert.equal(single(20),0);assert.equal(single(20,{swBoundary:'yes'}),12);assert.equal(single(19,{swBoundary:'yes'}),0)
for(const k of ['proof','relevant','swRole','swActive','swDocs','swPayroll','paid'])assert.equal(single(30,{[k]:'no'}),0,k)
for(const reason of ['maternity leave','pro bono','volunteer'])assert.equal(report(job('2025-01','2025-12')+' '+reason,[verified]).social.totals.au,0)
const pair=(h,h2,region)=>report(job('2025-01','2025-12',h)+'\n'+job('2025-07','2025-12',h2,region),[verified,verified]).social
assert.equal(pair(10,11).timeline.length,0)
assert.equal(pair(30,30).timeline.length,12)
const clash=pair(30,30,'overseas employment')
assert.deepEqual(clash.totals,{au:6,off:0})
assert.deepEqual(clash.conflicts,['2025-07','2025-08','2025-09','2025-10','2025-11','2025-12'])
assert.equal(report(job('2025-10','2025-12'),[verified]).social.totals.au,3)
assert.equal(report(job('2025-10-02','2025-12-31'),[verified]).social.totals.au,0)
assert.equal(report(body,[verified,verified],gates({award:'2025-09-30'})).social.totals.au,3)
assert.equal(report(body,[verified,verified],gates({submission:'2026-01-02'})).social.totals.off,83)
assert.match(issues('work',{au:11,off:35}),/尚差 1个月/)
if(process.argv[2])writeFileSync(process.argv[2],csv.join('\n')+'\n')
console.log('AASW · 8 routes, 226 programs, '+starts+' start years, NZ restrictions, placements, language, 120 individual months and evidence checked')
