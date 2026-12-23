import {specialRoutes} from '../pr/special-routes.js'
import {materialField,assumed,confirmed} from '../pr/materials.js'
// Inventory of assessment form controls, including alternate routes. Not a count of remaining rules.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {rules,ruleVersion} from '../pr/rules.js'
import {enrich} from '../pr/discover.js'
import catalog from '../pr/catalog.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
const dir=process.argv[2]
const all=[],materials=[],summary=[],types=['證據核對','其他是非','日期','數值','選單','文字']
const kind=f=>/^confirm\d+_\d+$/.test(f.key)?0:f.multiline?5:f.date?2:f.unit?3:f.values?4:1
const totals=types.map(()=>0),unique=new Set()
for(const [i,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[i],i),groups=[...rules(x,evidence),...specialRoutes(x).filter(g=>g.fields.length).map(g=>({...g,special:true}))]
 const id=[ruleVersion,i+1,x.codes['2013'],x.codes['2022'],x.name]
 const counts=types.map(()=>0)
 for(const g of groups)for(const f of g.fields){
  const j=kind(f)
  if(materialField(f))materials.push([...id,g.name,f.key,f.label,f.when?'依條件顯示':'',assumed,confirmed,g.links[0],g.special?'專項':'一般評估'])
  counts[j]++; totals[j]++
  if(j<2)unique.add((g.a||g.name)+'|'+f.label)
  all.push([...id,g.name,types[j],f.key,f.label,f.when?'有':'',f.branchOnly||['preOrder','specialAward'].includes(f.key)?'分支':f.optional?'選填':'',f.unit,g.links[0],g.special?'專項':'一般評估'])
 }
 summary.push([...id,groups.map(g=>g.name).join(' / ')||'專項或歷史，另查清冊',...counts])
}
assert.equal(summary.length,714)
assert.equal(totals.reduce((a,b)=>a+b),all.length)
const base=['版本','清冊序號','2013','2022','英文名稱','機構']
function save(name,columns,rows){
 const table=[columns,...rows].map(row=>{
  assert.equal(row.length,columns.length)
  return row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')
 })
 if(dir)fs.writeFileSync(path.join(dir,'RewardSchool-'+name+'.csv'),'\ufeff'+table.join('\r\n')+'\r\n')
}
save('materials',[...base,'欄位','材料核對項目','條件','預設顯示（尚未核實）','本人勾選後','機構來源','適用範圍'],materials)
save('field-summary',[...base,...types],summary)
save('fields',[...base,'類型','欄位','核對內容','有顯示條件','適用性標記','單位','機構來源','適用範圍'],all)
console.log(ruleVersion,summary.length,all.length,Object.fromEntries(types.map((t,i)=>[t,totals[i]])),unique.size,'unique authority + binary labels')


import {vet} from '../pr/sources.js'
import reviewed from './vet-study-fields.json' with {type:'json'}
const study=[]
for(const [i,x] of catalog.occupations.entries())for(const page of x.pages){
 const data=evidence.pages[page.slug]
 assert.equal(page.hash,data.hash)
 study.push([ruleVersion,i+1,x.codes['2013'],x.codes['2022'],x.name,'VETASSESS',data.majors.length?(data.sheets?'PDF 及專頁補錄':reviewed[page.slug]?'逐項補錄':'原清單摘錄'):data.specialties?'按專科對照':data.alignment?'職責與學習內容對照，無固定主修示例':'未列固定示例，另核原文',data.majors.length,data.majors.join(' ｜ '),Object.entries(data.specialties||{}).map(([k,v])=>k+' · '+v.join('、')).join(' ｜ '),(data.negative||[]).join(' ｜ '),(data.topics||[]).join(' ｜ '),data.excluded.length,data.excluded.join(' ｜ '),vet+page.slug,page.hash,data.note,(data.sheets||[]).map(r=>r.url).join(' ｜ '),(data.sheets||[]).map(r=>r.sha256).join(' ｜ ')])
}
assert.equal(study.length,362)
save('vet-study',[...base,'專業名稱來源','名稱數','專業線索（非獨立通過條件）','分專科示例','專業排除示例','課程內容核對','排除項數','排除職位摘錄','官方專頁','頁面快照 SHA256','專項核對','官方資料表','資料表 SHA256'],study)

