import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const hashes={
 "ACECQA-employee.pdf": "76CF2FDFAB1B192AFDA55DA4A985E7852076FB6DF38A58923F7F1F0836FD229C",
 "ACECQA-employer.pdf": "599C2C6464A0372BC061BF4C94A9AA9A85A755F4BC744E9B714C223459D635F2",
 "ACECQA-equivalent.pdf": "3B8CACDD367254932BC5241BD10472DC5C9D19DC053E5A85F18DA57745AB2CBE",
 "ACECQA-guidelines.pdf": "512ED981AA958B0699CAA441FA7167658F514AAA315BF8A2E5BBCA17B7B432F8",
 "ACECQA-list.csv": "E197587C67AA91D19C592460194FF5B1FF25A77B8A6F4E2325B3C7FCA5BE4CF8",
 "ACECQA-manager.pdf": "66E3F09AC6AEE3AC149122AE3F5127F90BBB3FBD3126B90FEA5361C3EA469C99",
 "ACECQA-osh.pdf": "68020294786CC3CCC1A8591EC62FCE2C43EBAC77CC58926C97EEBF350E4145D5",
 "ACECQA-teacher.pdf": "193D032F204DBB36BB8788D2EA31C7AAF35BE61034D77C63625F0AB2A6C88691"
}
const source=name=>readFileSync(join(process.argv[2],'org',name))
for(const [file,hash] of Object.entries(hashes)){
 const data=source(file)
 assert.equal(createHash('sha256').update(data).digest('hex').toUpperCase(),hash,file)
 if(file.endsWith('.pdf'))assert.equal(data.subarray(0,5).toString(),'%PDF-')
}
const csv=source('ACECQA-list.csv').toString().replace(/^\uFEFF/,'').trimEnd()+'\n'
const records=[]
let value='',quote=false,row=[]
for(let i=0;i<csv.length;i++){
 const ch=csv[i]
 if(ch==='"'){
  if(quote&&csv[i+1]==='"'){value+='"';i++}
  else quote=!quote
 }else if(!quote&&[',','\n'].includes(ch)){
  row.push(value.trim());value=''
  if(ch==='\n'){assert.equal(row.length,8);records.push(row);row=[]}
 }else value+=ch
}
assert(!quote)
assert.equal(records.shift()[4],'Date_Awarded')
assert.equal(records.length,1355)
// Only classify complete notes from the pinned export. Mixed notes stay under review.
import {reviewedNote} from './nqf-notes.mjs'
function metadata(r,id){
 const note=r[7].replace(/\s+/g,' ').trim()
 const approval=note.match(/^ACECQA (?:re)?assessed and (?:re)?approved this (?:program|qualification) (?:on )?(\d{1,2} [A-Za-z]+ \d{4})\.?$/)
 if(approval){
  const date=new Date(approval[1]+' UTC')
  assert(Number.isFinite(date.getTime()))
  return [{kind:'approval',date:date.toISOString().slice(0,10)}]
 }
 const alias=note.match(/^([^.:]+) was formerly known by a different name: ([^.:]+)\.?$/)
 if(alias&&alias[1]===r[1]&&!/must|require|transcript|only|approval|specialis|before|after|if |complete/i.test(alias[2]))
  return [{kind:'alias',aliases:alias[2].split(' OR ')}]
 if(r[5]==='Queensland'&&[records[0][7],records[9][7]].includes(r[7]))return [{kind:'queensland'}]
 if([363,369].includes(id)){
  assert(note.endsWith('E330CR, E330 DA, E30RO, E330WE, E330T.'))
  return [{kind:'codes',codes:['E330CR','E330 DA','E30RO','E330WE','E330T']}]
 }
 return reviewedNote(id,note)
}
const items=records.flatMap((r,i)=>['ECT','Diploma','Certificate III'].includes(r[0])?[[i,...r.slice(0,7),!!r[7],...metadata(r,i)]]:[])
assert.equal(items.length,1304)
assert.equal(items.filter(r=>r[6]==='National').length,950)
const file=new URL('../pr/nqf-programs.js',import.meta.url)
if(process.argv.includes('--generate'))writeFileSync(file,'// ACECQA NQF export. Zero-based source row, level, institution, title, code, date rule, jurisdiction, country, additional note flag, optional structured note.\nexport const programs=[\n'+items.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n')
const {programs}=await import(file)
assert.deepEqual(programs,items)
const {nqf}=await import('../pr/childcare.js')
const {rules,ruleVersion}=await import('../pr/rules.js')
const data=JSON.parse(readFileSync(new URL('../pr/catalog.json',import.meta.url),'utf8'))
const evidence=JSON.parse(readFileSync(new URL('../pr/evidence.json',import.meta.url),'utf8'))
const occupation=data.occupations.find(x=>x.name==='Early Childhood (Pre-primary School) Teacher')
const fields=rules(occupation,evidence).find(g=>g.a==='ACECQA').fields
const base={gate_ACECQA_path:'list'}
const report=[['來源列號','表單選項','機構','課程','代碼','適用地區','日期原文','判定項目','不含截止日','附註種類','補充提示','專項條件','須核對附註','來源','規則版本','資格附加核對方式','資格附加問題（不含常規日期與通用材料）']]
for(const item of nqf){
 const {id,rule,condition,extra,info,cut,review}=item
 assert.equal(rule,records[id][4])
 assert(!cut?.unknown)
 assert.equal(!!extra,!!records[id][7])
 if(info?.kind==='approval')assert.equal(Date.parse(info.date),Date.parse(records[id][7].replace(/^[^0-9]+/,'').replace(/\.$/,'')+' UTC'))
 if(info?.aliases)for(const name of info.aliases)assert(records[id][7].replace(/\s+/g,' ').includes(name))
 if(info?.codes)for(const code of info.codes)assert(records[id][7].replace(/-\s+/g,'-').includes(code))
 if(info?.chain)for(const code of info.chain)assert(records[id][7].includes(code))
 if(info?.titles)for(const title of info.titles)assert(records[id][7].replace(/\s+/g,' ').includes(title),id+' '+title)
 if(info?.kind==='queensland')assert.equal(item.where,'Queensland')
 const profile={...base,gate_ACECQA_item:item.key}
 const more=fields.filter(f=>f.when&&!f.when(base)&&f.when(profile)&&f.key!=='gate_ACECQA_enrol')
 assert.equal(more.some(f=>f.key==='gate_ACECQA_condition'),review)
 const how=review?'本人核對附註及材料':more.length?'專項選擇':'無額外問題'
 report.push([id+1,item.key,item.school,item.name,item.code,item.where,rule,cut?.key||'',cut?.date||'',info?.kind||(item.note?'review':''),extra,condition||'',review?'是':'否','https://www.acecqa.gov.au/qualifications/nqf-approved',ruleVersion,how,more.map(f=>f.label).join(' ｜ ')])
}
for(const [id,period] of [[320,'November 2007'],[321,'May 2014'],[322,'September 2000 to October 2010']])
 assert(records[id][7].startsWith('Qualifications issued from '+period+'.'))
if(process.argv[2])writeFileSync(join(process.argv[2],'RewardSchool-NQF-notes.csv'),'\ufeff'+report.map(row=>row.map(cell=>'"'+String(cell).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log('ACECQA · 7 official PDFs and CSV · 1355 entries checked, 950 national, 354 Queensland, 51 ancillary excluded')

