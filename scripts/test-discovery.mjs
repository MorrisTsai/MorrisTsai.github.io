import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {enrich,rank,grantRows,grantNumbers,interimRows,regionalRows} from '../pr/discover.js'
const get=n=>JSON.parse(readFileSync(new URL('../pr/'+n+'.json',import.meta.url)))
const labels=get('labels'),stats=get('grants')
const rows=get('catalog').occupations.map((x,i)=>{
 assert.equal(x.name,labels[i].name)
 return enrich(x,labels[i],i)
})
assert.equal(rows.length,714)
for(const [q,name] of [['軟體工程師','Software Engineer'],['做帳','Accountant (General)'],['261313','Software Engineer'],['廣告投放','Advertising Specialist'],['照顧老人','Registered Nurse (Aged Care)']]){
 assert.equal(rank(rows,q)[0].row.name,name)
}
assert.equal(rank(rows,'Software Engineer Python Java',true)[0].row.name,'Software Engineer')
assert.equal(rank(rows,'',true).filter(x=>x.hits.length).length,0)
for(const x of rows){
 assert(x.cn)
 if(x.conflict)assert.equal(grantRows(x,stats).length,0)
}
for(const g of Object.values(stats.grants)){
 for(const [type,{page,values}] of Object.entries(g)){
  assert.equal(values.length,stats.years.length)
  assert(values.every(v=>/^(?:[0-9]+|<5|-)$/.test(v)))
  const [min,max]={189:[22,24],190:[24,30],186:[63,70]}[type]
  if(stats.release==='DA 25/10/00483')assert(page>=min&&page<=max)
 }
}
assert.equal(stats.grants['261313']['189'].values[4],'132')
assert.equal(stats.grants['261313']['190'].values[4],'882')
assert.equal(stats.grants['261313']['186'].values[4],'1052')
console.log('Verified',rows.length,'labels;',rows.filter(x=>grantRows(x,stats).length).length,'records with historical data')


const supplemental=stats.interim
assert.equal(supplemental.release,'DA 26/06/00293')
assert.equal(supplemental.start,'2025-07-01')
assert.equal(supplemental.end,'2026-05-31')
const tally={189:0,190:0,491:0}
for(const [code,visas] of Object.entries(supplemental.grants)){
 assert.match(code,/^[1-9]\d{5}$/)
 for(const [visa,{value,page,repeat}] of Object.entries(visas)){
  assert(Object.hasOwn(tally,visa))
  tally[visa]++
  assert(value==='<5'||/^\d+$/.test(value)&&Number(value)>=5)
  assert(Number.isInteger(page)&&Number.isInteger(repeat))
  const [lo,hi,first,last]={189:[18,21,36,39],190:[21,28,40,47],491:[28,36,47,54]}[visa]
  assert(page>=lo&&page<=hi&&repeat>=first&&repeat<=last)
 }
}
assert.deepEqual(tally,{189:167,190:328,491:345})
const matches=rows.filter(x=>interimRows(x,stats).length)
assert.equal(matches.length,411)
const routed=matches.flatMap(x=>interimRows(x,stats))
assert.equal(routed.length,840)
assert.equal(new Set(routed.map(r=>r.code+'-'+r.visa)).size,840)
const osteo=rows.find(x=>x.name==='Osteopath')
assert.deepEqual(interimRows(osteo,stats).map(r=>r.value),['<5','<5'])
assert.deepEqual(interimRows({...osteo,name:'Other'},stats),[])
assert.equal(matches.filter(x=>!grantRows(x,stats).length).length,11)
for(const row of rows){
 for(const r of interimRows(row,stats)){
  assert.equal(r.code,row===osteo?'252112':row.codes['2013'])
  assert.deepEqual(grantNumbers(row,stats,r.visa+'-partial'),[r.value])
  if(!grantRows(row,stats).length)assert.equal(r.visa,'491')
 }
 assert.deepEqual(grantNumbers(row,stats,'186-partial'),[])
 assert.deepEqual(interimRows({...row,conflict:true},stats),[])
}
const sw=rows.find(x=>x.name==='Software Engineer')
for(const [key,value] of Object.entries({'189-partial':'78','190-partial':'712','491-partial':'282',189:'132',190:'882',186:'1052'}))assert.deepEqual(grantNumbers(sw,stats,key),[value])
console.log('DA 26/06/00293 · 840 observations, 411 matched entries, provisional and annual data separate')


const regional=stats.regional
assert.equal(regional.release,'DA 25/10/00483')
assert.deepEqual(regional.years,['2020–21','2021–22','2022–23','2023–24','2024–25'])
assert.equal(Object.keys(regional.grants).length,438)
const annual=rows.flatMap(x=>regionalRows(x,stats))
assert.equal(annual.length,438)
assert.equal(new Set(annual.map(r=>r.code)).size,438)
assert.equal(rows.filter(x=>regionalRows(x,stats).length&&!grantRows(x,stats).length).length,16)
for(const row of rows){
 assert.deepEqual(regionalRows({...row,conflict:true},stats),[])
 assert(!grantRows(row,stats).some(r=>r.visa==='491'))
 const records=regionalRows(row,stats)
 assert.deepEqual(grantNumbers(row,stats,'491'),records.map(r=>r.values.at(-1)))
 for(const r of records){
  assert.match(r.code,/^[1-9]\d{5}$/)
  assert(r.page>=30&&r.page<=36)
  assert.equal(r.values.length,5)
  assert(r.values.every(v=>/^(?:<5|-|\d+)$/.test(v)))
  if(!row.codes['2013'])assert.deepEqual(regionalRows({...row,name:'Other'},stats),[])
 }
}
assert.deepEqual(grantNumbers(sw,stats,'491'),['341'])
assert.deepEqual(regionalRows(rows.find(x=>x.name==='Cotton Grower'),stats)[0].values,['-','-','-','<5','-'])
console.log('438 regional occupations × 5 years, including 16 without annual PR records')
if(process.argv[2]){
 const {writeFileSync}=await import('node:fs')
 const {join}=await import('node:path')
 const {ruleVersion}=await import('../pr/rules.js')
 const regionalTable=[['規則版本','職業','英文名稱','491 歷史代碼','完整財年 PR 統計',...regional.years.map(y=>'491 臨時 '+y),'來源']]
 for(const x of rows)for(const r of regionalRows(x,stats))regionalTable.push([ruleVersion,x.cn,x.name,r.code,grantRows(x,stats).length?'有':'未匹配',...r.values,regional.url+'#page='+r.page])
 writeFileSync(join(process.argv[2],'RewardSchool-491-history.csv'),'\ufeff'+regionalTable.map(line=>line.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'))
 const table=[['規則版本','職業','英文名稱','2013','2022','完整財年 PR 統計','起日','截止日',...['189 PR','190 PR','491 臨時'].flatMap(v=>[v+' 主申請人核簽（暫定）',v+' 原表',v+' 複核頁'])]]
 for(const x of rows){
  const partial=interimRows(x,stats)
  table.push([ruleVersion,x.cn,x.name,x.codes['2013'],x.codes['2022'],grantRows(x,stats).length?'有':'未匹配',supplemental.start,supplemental.end,...['189','190','491'].flatMap(v=>{
   const r=partial.find(a=>a.visa===v)
   return r?[r.value,supplemental.url+'#page='+r.page,r.repeat]:['未匹配','','']
  })])
 }
 writeFileSync(join(process.argv[2],'RewardSchool-interim-grants.csv'),'\ufeff'+table.map(line=>line.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n'))
}

