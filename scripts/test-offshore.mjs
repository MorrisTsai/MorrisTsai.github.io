import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {profiles,relevance} from '../pr/relevance.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {msaRoute} from '../pr/msa.js'
import {osap} from '../pr/osap.js'
import {offshoreRoute,osapCode} from '../pr/offshore.js'
import {initialise,analyse,prepare,recommendInputs} from '../pr/assessment-record.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const pool=profiles(all,index,evidence)
const trades=all.filter(x=>x.authorities.some(a=>a.startsWith('TRA')))
const rows=trades.filter(x=>osap[osapCode(x)])
assert.equal(trades.length,138)
assert.equal(rows.length,30)
const base={traPath:'os2',gate_TRA_osBasis:'vet',gate_TRA_visa:'ordinary',gate_TRA_passport:'other',gate_TRA_osDate:'2026-01-01'}
const confirmed={base:38,relevant:'yes',proof:'yes',osRole:'nominated',osWritten:'yes'}
const line=(x,span='2023-01 - 2025-12',hours=38)=>span+' '+x.name+' paid '+hours+' hours per week in Australia'
const run=(x,p=base,d=[confirmed],text=line(x))=>analyse(x,{...p,authority:x.authorities.find(a=>a.startsWith('TRA'))},prepare('',text),{asOf:'2025-12',decisions:d})
const report=[['版本','代码','职业','OSAP 代码匹配','有培训门槛','无培训门槛','路径二门槛','当前资格范围','职业版本']]
const issues=(x,p)=>evaluate(x,{authority:'TRA',...p},evidence)[0].issues.join('\n')
let pairs=0,combos=0
for(const x of trades){
 const profile=pool.get(x.name)
 assert.equal(relevance(x.name,profile).related,'direct',x.name)
 for(const y of trades)if(!Object.values(y.codes).some(c=>Object.values(x.codes).includes(c))){
  assert.notEqual(relevance(y.name,profile).related,'direct',x.name+' vs '+y.name)
  pairs++
 }
 const code=osapCode(x),table=osap[code],licensed=table==='*'
 const a=run(x)
 assert.equal(a.entries[0].related,'direct',x.name)
 const version=x.codes['2013']?'2013':'2022'
 const review=msaRoute(x,base).issues.join('、')||'另核个人资格'
 if(!table){
  assert(a.offshore.route.blocked)
  assert.deepEqual(recommendInputs(a,base),{})
  assert.equal(a.offsets.length,0)
  report.push([ruleVersion,code,x.name,'未匹配','','','',review,version])
  continue
 }
 const p={...base,gate_TRA_osVersion:'yes'}
 if(version==='2022')assert(a.offshore.route.blocked)
 const low=licensed?48:36,high=licensed?72:60
 for(const passport of licensed?['other']:table){
  const r=offshoreRoute(x,{...p,gate_TRA_passport:passport})
  assert.equal(r.blocked,false)
  assert.match(r.selection,licensed?/持牌/:/命中/)
  combos++
 }
 if(!licensed)assert.match(offshoreRoute(x,p).selection,/自选/)
 for(const visa of ['v482','v485','other',''])assert(offshoreRoute(x,{...p,gate_TRA_visa:visa}).blocked)
 for(const [osType,need] of [[licensed?'lf':'nf',low],[licensed?'ln':'nn',high]]){
  const one={...p,traPath:'os1',osType}
  assert.equal(offshoreRoute(x,one).need,need)
  assert.match(issues(x,{...one,fte:need-1,currency:12}),/尚差 1个月/)
  assert.doesNotMatch(issues(x,{...one,fte:need,currency:12}),/尚差 1个月/)
  const work=run(x,one)
  assert.equal(work.offshore.gap,need-36)
  assert.equal(work.offshore.recentGap,0)
  assert.equal(run(x,one,[{...confirmed,osRole:'related'}]).periods.total,0)
  assert.equal(run(x,{...one,osType:licensed?'nf':'lf'}).offshore.route.blocked,true)
 }
 const result=run(x,p)
 assert.equal(result.offshore.route.need,36)
 assert.deepEqual(result.offshore.timeline,Array.from({length:36},(_,i)=>({month:2023+Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0'),job:1,role:'nominated',fraction:1,recentJob:1,recent:1,overlap:false})))
 assert.deepEqual(result.offshore,run(x,p).offshore)
 assert.deepEqual(recommendInputs(result,p),{fte:36,currency:36,gate_TRA_osRole:'yes',gate_TRA_osEvidence:'yes'})
 const related=run(x,p,[{...confirmed,osRole:'related'}])
 assert.equal(related.periods.total,36)
 assert.equal(related.periods.currency,0)
 assert.equal(related.offshore.recentGap,12)
 assert.equal(recommendInputs(related,p).gate_TRA_osRole,undefined)
 report.push([ruleVersion,code,x.name,licensed?'持牌':'非持牌',low,high,36,review,version])
}
const chef=rows.find(x=>x.name==='Chef')
for(const k of ['osRole','osWritten','proof','relevant','base','paid'])assert.equal(run(chef,base,[{...confirmed,[k]:'no'}]).offshore.total,0,k)
const overlap=run(chef,base,[{...confirmed,osRole:'related'},confirmed],line(chef)+'\n'+line(chef,'2025-01 - 2025-12',19))
assert.equal(overlap.periods.total,36)
assert.equal(overlap.periods.currency,6)
assert.equal(overlap.offshore.recentGap,6)
assert.deepEqual(overlap.offshore.timeline.at(-1),{month:'2025-12',job:1,role:'related',fraction:1,recentJob:2,recent:0.5,overlap:true})
assert.equal(run(chef,{...base,gate_TRA_osDate:'2026-01-02'}).periods.currency,35)
assert.equal(run(chef,{...base,gate_TRA_osDate:'2024-01-01'}).periods.total,12)
assert.equal(run(chef,{...base,gate_TRA_osDate:'2029-01-01'}).periods.currency,0)
assert.equal(run(chef,base,[confirmed],line(chef,'2025-01-02 - 2025-12-30')).periods.currency,11)
assert.equal(run(chef,base,[confirmed],line(chef,'2025-01 - 2025-12',80)).periods.currency,12)
const licence={...base,gate_TRA_osBasis:'licence',gate_TRA_course:'licence',gate_TRA_osIssued:'2025-01-01',gate_TRA_osExpiry:'2025-12-31'}
assert.deepEqual(recommendInputs(run(chef,licence),licence),{})
assert.match(issues(chef,licence),/执照已过期/)
assert.match(issues(chef,{...licence,gate_TRA_osDate:'2024-01-01'}),/尚未生效/)
assert.match(issues(chef,{...licence,gate_TRA_osDate:'2025-12-31'}),/边界日期/)
for(const [a,b] of [['Carpenter','Carpenter and Joiner'],['Fitter (General)','Diesel Motor Mechanic'],['Painter','Vehicle Painter']]){
 const x=trades.find(x=>x.name===a),y=trades.find(x=>x.name===b)
 const mismatch=run(x,base,[{}],line(y))
 assert.notEqual(mismatch.entries[0].related,'direct')
 assert.equal(mismatch.entries[0].related,mismatch.dutyLines[0].related)
}
assert.equal(relevance('Electrician (General)',pool.get('Chef')).related,'unknown')
assert.equal(report.length,139)
assert.equal(report.filter(r=>r[7].startsWith('ROL')).length,45)
assert.equal(report.filter(r=>r[7].includes('仅见 CSOL')).length,7)
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+report.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('OSAP · 138 records, 29 codes / 30 rows, '+pairs+' cross-code job titles, '+combos+' passport-row cases, training, month allocation and licence dates passed')
