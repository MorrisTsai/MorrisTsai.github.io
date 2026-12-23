import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {evaluate,ruleVersion} from '../pr/rules.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const out=[['版本','職業','代碼','途徑','測試','核實天數','結果']]
const dates=(a,b)=>{
 const result=[]
 for(let t=Date.parse(a);t<=Date.parse(b);t+=86400000)result.push(new Date(t).toISOString().slice(0,10))
 return result
}
const span=dates('2020-01-01','2022-12-31')
const proof={proof:'yes',relevant:'yes',eligibility:'yes'}
const cases=[
 ['閏日','2020-02-29',['2020-02-29']],
 ['跨年和重疊','2021-01-01 至 2021-01-04\n2020-12-30 to 2021-01-01\n2020-12-30',dates('2020-12-30','2021-01-04')],
 ['相鄰','2020-06-30\n2020-07-01',dates('2020-06-30','2020-07-01')],
 ['整月','2020-02-01 至 2020-02-29',dates('2020-02-01','2020-02-29')],
 ['首尾','2020-01-01\n2022-12-31',['2020-01-01','2022-12-31']],
 ['整段','2020-01-01 至 2022-12-31',span],
 ['日期錯誤','2020-02-28\n2021-02-29',null],
 ['任職外','2019-12-31',null],['倒置','2020-03-06 至 2020-03-05',null],
 ['重疊工作','2020-02-01 至 2020-02-29',dates('2020-02-01','2020-02-29'),'2020-02-01'],
 ['部分補足','2020-02-01 至 2020-02-29',dates('2020-02-01','2020-02-29'),'2020-02-15'],
 ['遞交邊界','2020-12-29 至 2021-01-02',dates('2020-12-29','2021-01-02'),null,'2021-01-01'],
 ['在職跨月','2022-12-10 至 2022-12-31',dates('2022-12-10','2022-12-31'),null,'2022-12-15',true],
 ['學歷邊界','2020-02-22 至 2020-03-02',dates('2020-02-22','2020-03-02'),null,null,false,'2020-02-29'],
 ['十年回溯','2020-02-22 至 2020-03-02',dates('2020-02-22','2020-03-02'),null,'2030-02-28']
]
for(const x of rows){
 const authority=x.authorities.find(a=>a.startsWith('ACS'))
 if(!authority)continue
 const entry=(a,b)=>a+' - '+b+' '+x.name+' paid 38 hours per week'
 for(const [name,acsLeave,excluded,parallel,submission,current,completion='2019-12-31'] of cases){
  const parsed=prepare('Completion date: '+completion,entry('2020-01-01',current?'Present':'2022-12-31')+(parallel?'\n'+entry(parallel,'2020-02-29'):''))
  const decisions=[{...proof,acsLeave,current:!!current},...(parallel?[proof]:[])]
  const remaining=span.filter(d=>(!submission||d<submission)&&excluded&&(!excluded.includes(d)||parallel&&d>=parallel&&d<='2020-02-29'))
  for(const acsPath of ['post','general','rpl']){
   const p={authority,acsPath,post:'days',degree:'Bachelor',ict:'major',field:'related',ds:'dsMajor',gate_ACS_submission:submission||'2023-01-01'}
   const expected=remaining.filter(d=>acsPath!=='post'||d>completion)
   const run=()=>{
    const r=analyse(x,p,parsed,{asOf:'2022-12',decisions})
    const fields=recommendInputs(r,p)
    const result=evaluate(x,{...p,...fields},evidence,r).find(v=>v.name===authority)
    return {r,fields,result}
   }
   const first=run(),{r,fields,result}=first
   assert.deepEqual(run(),first)
   assert.deepEqual(run(),first)
   if(!excluded||excluded===span)assert(result.issues.some(s=>s.includes('排除日期')||s.includes('扣除休假后')))
   if(excluded)assert.equal(r.entries[0].acsBreaks.days,excluded.length)
   if(acsPath==='post'){
    assert.equal(r.days.verified.total,expected.length,name+' '+x.name)
    assert.equal(r.days.verified.met,expected[364]||'')
    if(expected.length)assert.equal(fields.gate_ACS_postDays,expected.length)
   }else{
    const s=r.acsService
    assert.deepEqual(s.checked.blocks.flatMap(b=>dates(b.from,b.to)),expected,name+' '+x.name)
    assert.equal(s.checkedTen.days,expected.filter(d=>d>=s.from).length)
    if(name==='整月'){
     assert.equal(s.checked.months,35)
     assert.equal(r.periods.checked,35)
     assert.equal(s.checked.milestones[24],'2022-01-31')
     if(acsPath==='general'){
      assert.equal(s.skill.first.date,'2022-01-31')
      assert.equal(s.skill.after.days,334)
     }
    }
    if(name==='重疊工作')assert.equal(s.checked.months,36)
    if(name==='在職跨月'){
     assert.equal(s.active,false)
     assert.equal(s.exactEnd,'')
     assert(!fields.gate_ACS_recentEnd)
    }
   }
   out.push([ruleVersion,x.name,x.codes[2022]||x.codes[2013],acsPath,name,expected.length,'逐日驗證與三次比對一致'])
  }
 }
}
assert.equal(out.length-1,35*3*cases.length)
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-acs-leave.csv'),'\ufeff'+out.map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log(ruleVersion,out.length-1,'ACS leave and concurrent service cases x3 passed')

