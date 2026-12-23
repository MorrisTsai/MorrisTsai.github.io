import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse} from '../pr/assessment-record.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {materialField} from '../pr/materials.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const report=[['版本','職業','代碼','途徑','證明類型','情境','採計日數','檢查','重複三次']]
for(const x of rows)for(const group of rules(x,evidence).filter(g=>g.a==='ACS')){
 const source=dates=>prepare('Completion date: 2019-12-31',dates+' '+x.name+' paid 38 hours per week')
 const closed=source('2020-01-01 - 2020-12-31'),ongoing=source('2020-01-01 - Present')
 for(const mode of ['unavailable','self','freelance']){
  const profile={authority:group.name,post:'days',gate_ACS_mode:mode,gate_ACS_submission:'2021-01-01'}
  const docKeys='declaration unaltered refusal supervisor relationship refereeService applicantService refDetails owner businessRegistration businessLetter contracts clients income'.split(' ')
  const keys=mode==='unavailable'?docKeys.slice(0,8):mode==='self'?[...docKeys.slice(0,2),...docKeys.slice(8)]:docKeys.slice(-2)
  for(const acsPath of ['general','post','rpl']){
   const p={...profile,acsPath}
   const active=group.fields.filter(f=>!f.when||f.when(p))
   for(const k of docKeys){
    const f=active.find(f=>f.key==='gate_ACS_'+k)
    assert.equal(!!f,keys.includes(k))
    if(f)assert(materialField(f))
   }
   for(const k of ['start','end','external'])assert.equal(active.some(f=>f.key==='gate_ACS_'+k),mode==='unavailable')
   assert(!active.some(f=>f.key==='gate_ACS_reference'))
   const datesByJob=[['2020-01-01','2020-06-30'],['2020-07-01','2020-12-31']]
   for(const reverse of [false,true])for(const failure of [0,1,-1]){
    const order=reverse?[1,0]:[0,1]
    const files=source(order.map(i=>datesByJob[i].join(' - ')).join(' '+x.name+' paid 38 hours per week\n'))
    const decisions=order.map(i=>({
     relevant:'yes',eligibility:'yes',proof:'yes',
     ['acs_'+mode+'_from']:datesByJob[i][0].slice(0,-1)+(failure===i?'2':'1'),
     ['acs_'+mode+'_to']:datesByJob[i][1]
    }))
    const replay=()=>analyse(x,p,files,{asOf:'2020-12',decisions})
    const pair=replay()
    assert.deepEqual(replay(),pair)
    assert.deepEqual(replay(),pair)
    assert.equal(pair.entries.length,2)
    const expected=failure===0?184:failure===1?182:366
    assert.equal(acsPath==='post'?pair.days.verified.total:pair.acsService.checked.days,expected)
    const result=evaluate(x,p,evidence,pair).find(a=>a.name===group.name)
    const gaps=result.issues.filter(t=>t.includes('缺 1 天'))
    assert.equal(gaps.length,failure<0?0:1)
    if(failure>=0)assert(gaps[0].includes('第 '+(order.indexOf(failure)+1)+' 段'))
    report.push([ruleVersion,x.name,x.codes[2022]||x.codes[2013],acsPath,mode,(reverse?'倒序':'正序')+'兩段',expected,gaps[0]||'兩段完整','一致'])
   }
   const dates={from:'2020-01-01',to:'2020-12-31'}
   const sign={signed:'2020-12-31',witnessed:'2020-12-31'}
   const cases=[
    ['本人確認',{},366],['全年',dates,366],['起日差一天',{...dates,from:'2020-01-02'},0,'缺 1 天'],
    ['末日差一天',{...dates,to:'2020-12-30'},0,'缺 1 天'],['閏日',{from:'2020-02-29',to:'2020-02-29'},0,'缺 365 天'],
    ['無重疊',{from:'2019-01-01',to:'2019-12-31'},0,'缺 366 天'],['缺末日',{from:dates.from},0,'不完整'],
    ['在職截止',dates,366,'',true],['在職差一天',{...dates,to:'2020-12-30'},0,'缺 1 天',true],
    ['日期倒置',{from:dates.to,to:dates.from},0,'倒置'],['日期無效',{...dates,to:'2020-02-30'},0,'不完整'],
    ['其他分支',{},366,'',false,true]]
   if(mode!=='freelance')cases.push(['同日見證',sign,366],['隔日見證',{...sign,witnessed:'2021-01-01'},0,'不同日'],['缺見證日',{signed:sign.signed},0,'补齐'],['遞交後',{signed:'2021-01-02',witnessed:'2021-01-02'},0,'晚于递交日'])
   for(const [label,input,expected,msg,current,foreign] of cases){
    const changes=Object.fromEntries(Object.entries(input).map(([k,v])=>['acs_'+mode+'_'+k,v]))
    if(foreign)changes['acs_'+(mode==='self'?'unavailable':'self')+'_from']='2020-01-02'
    const run=()=>{
     const r=analyse(x,p,current?ongoing:closed,{asOf:'2020-12',decisions:[{relevant:'yes',eligibility:'yes',proof:'yes',...changes,...(current?{current:true}:{})}]})
     const result=evaluate(x,p,evidence,r).find(a=>a.name===group.name)
     const days=acsPath==='post'?r.days.verified.total:r.acsService.total.days
     assert.equal(days,expected,x.name+' '+mode+' '+acsPath+' '+label+' '+JSON.stringify(r.entries[0].dayIssues))
     if(msg)assert(result.issues.some(t=>t.includes(msg)),label+JSON.stringify(result.issues))
     return {days,result,entries:r.entries,service:r.acsService,post:r.days}
    }
    const first=run()
    assert.deepEqual(run(),first)
    assert.deepEqual(run(),first)
    report.push([ruleVersion,x.name,x.codes[2022]||x.codes[2013],acsPath,mode,label,expected,msg||'無日期衝突','一致'])
   }
  }
 }
}
assert.equal(report.length-1,35*3*(44+18))
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-acs-declarations.csv'),'\ufeff'+report.map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log(ruleVersion,report.length-1,'ACS alternative evidence and date cases ×3 passed')
