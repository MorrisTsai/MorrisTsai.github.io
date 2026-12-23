import {stabilise} from '../pr/structure.js'
import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate,rules} from '../pr/rules.js'
import {analyse,prepare,initialise} from '../pr/assessment-record.js'
import {buildFinder} from '../pr/search.js'
import {writeFileSync} from 'node:fs'
import {hours} from '../pr/aviation.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const search=buildFinder(all,index)
const csv=['code,date,status,sources']
const save=(file,v)=>{if(process.argv[2])writeFileSync(process.argv[2]+'/'+file,v)}
const opts={relevant:'yes',proof:'yes',caLog:'yes',caService:'yes',caRight:'yes'}
for(const [role,code,name] of [['A','231111','Aeroplane'],['H','231114','Helicopter']]){
 const x=all.find(x=>x.codes['2013']===code)
 assert.equal(x.name,name+' Pilot')
 const other=role==='A'?'H':'A'
 const study=['Academic Transcript','AVIA101 Air Law 6 credits PASS','AVIA102 '+name+' Flight Planning 6 credits PASS','AVIA103 Meteorology 6 credits FAIL','AVIA104 '+(role==='A'?'Helicopter':'Aeroplane')+' Aircraft Systems 6 credits PASS',...hours.map((t,i)=>name+' '+t+': '+(i+1)+'.25 hours')].join('\n')
 const jobs='2018-07-01 - 2023-12-31 '+name+' Pilot in Australia paid 18 hours per week\n2023-01-01 - 2025-12-31 '+name+' Pilot in Australia paid 35 hours per week'
 save('demo-casa-'+role+'-study.txt',study)
 save('demo-casa-'+role+'-jobs.txt',jobs)
 const profile=(v={})=>({authority:'CASA',pilot:'commercial',security:'yes',aviation:'4',...Object.fromEntries(Object.entries({category:role,submission:'2026-01-01',qualified:'2019-01-01',issue:'2020-01-01',card:'AVID',airport:'no',elp:'2023-01-02',medicalEnd:'2026-01-01',cardEnd:'2026-02-01',third:'no',...v}).map(([k,t])=>['gate_CASA_'+k,t]))})
 const run=(v={},a={},b={},body=jobs,doc=study,asOf='2026-06')=>analyse(x,profile(v),prepare(doc,body),{asOf,decisions:[a,b].map(d=>({...opts,caRole:role,...d}))}).flying
 const r=run()
 const doc=study+'\n'+jobs
 assert.deepEqual(search(doc,true).map(m=>m.row.name),[x.name])
 assert(search(doc+'\nFlight Attendant',true).some(m=>m.row.name==='Flight Attendant'))
 const keys=rules(x,evidence)[0].fields.map(f=>f.key)
 assert.equal(new Set(keys).size,keys.length)
 assert.deepEqual(r,run())
 assert.deepEqual(r,run())
 assert.equal(r.covered,1826)
 assert.deepEqual(r.courses.map(v=>v.candidate),[true,true,false,false])
 assert.deepEqual(r.conflicts,[])
 assert.deepEqual(r.rows.map(v=>v.paidMonths),[0,36])
 assert.deepEqual(r.inputs,Object.fromEntries(hours.map((_,i)=>['gate_CASA_h'+i,i+1.25])))
 for(let i=0;i<1826;i++){
  const date=new Date(Date.UTC(2021,0,1+i)).toISOString().slice(0,10)
  const sources=date<'2023'?[1]:date<'2024'?[1,2]:[2]
  assert.deepEqual(r.timeline[i],{date,sources,status:'有证据'})
  csv.push([code,date,'有证据',sources.join('|')].join(','))
 }

 const credentials=['CASA CPL ('+role+') issued: 2020-01-01','職業駕駛資格取得日：2019-01-01','AELP level: 4','AELP assessment date: 2023/01/02','Class 1 medical expiry: 2026-01-01'].join('\n')
 save('demo-casa-'+role+'-credentials.txt',credentials)
 const files=[study,jobs,credentials],text=files.join('\n')
 const draft=stabilise(text,files,[])
 assert.equal(draft.local,3)
 const otherText=draft.values.filter(v=>v.key==='other').map(v=>v.text).join(' · ')
 assert.equal(otherText,credentials.replaceAll('\n',' · '))
 assert.deepEqual(stabilise(text,files,[{key:'english',line:text.split('\n').length,text:'Class 1 medical expiry: 2026-01-01'}]),draft)
 const viaForm=analyse(x,{...profile(),other:otherText},prepare(study,jobs),{asOf:'2026-06'}).flying
 assert.equal(viaForm.inputs.gate_CASA_issue,'2020-01-01')
 assert.equal(Object.keys(viaForm.inputs).length,19)
 const creds=doc=>run({},{},{},jobs,doc)
 assert.deepEqual(creds(credentials).inputs,{pilot:'commercial',gate_CASA_category:role,gate_CASA_issue:'2020-01-01',gate_CASA_qualified:'2019-01-01',aviation:'4',gate_CASA_elp:'2023-01-02',gate_CASA_medicalEnd:'2026-01-01'})
 assert.equal(creds(credentials+'\nAELP level: 5').inputs.aviation,undefined)
 assert.equal(creds(credentials+'\nCASA ATPL ('+role+') issued: 2022-01-01').inputs.pilot,undefined)
 assert.equal(creds(credentials+'\nClass 1 medical expiry: 2026-02-30').inputs.gate_CASA_medicalEnd,undefined)
 const gap=run({},{endDay:'2022-12-30'})
 assert.equal(gap.missing,1)
 assert.deepEqual(gap.spans[1],{start:'2022-12-31',end:'2022-12-31',sources:[],status:'待补证',days:1})
 assert.equal(run({},{},{endDay:'2025-12-30'}).missing,1)
 assert.equal(run({qualified:'2021-01-02'}).missing,1)
 assert.equal(run({qualified:'2023-01-02'}).rows[1].paidMonths,35)
 assert.equal(run({qualified:'2023-01-01'}).rows[1].paidMonths,36)
 assert.equal(run({issue:'2025-01-01'}).covered,1826)
 assert.equal(run({issue:'2025-01-01'},{caRight:'no'},{caRight:'no'}).covered,0)
 assert.equal(run({},{},{},jobs.replace('2025-12-31','2025-12-30')).rows[1].paidMonths,35)
 assert.equal(run({},{},{region:'off'}).missing,365)
 assert.equal(run({},{caRole:other}).missing,730)
 assert.equal(run({},{},{caLog:'no'}).missing,731)
 assert.equal(run({},{},{caService:'no'}).missing,731)
 assert.equal(run({},{},{caRight:'no'}).missing,731)
 assert.equal(run({},{},{proof:'no'}).covered,1826)
 assert.equal(run({},{},{proof:'no'}).rows[1].paidMonths,0)
 assert.equal(run({},{},{},jobs.replaceAll('-01-01','-01').replaceAll('-12-31','-12').replace('-07-01','-07')).covered,0)
 assert.equal(run({},{},{},jobs,study,'2025-11').missing,31)
 assert.equal(run({},{},{},jobs,study+'\n'+name+' Day Dual: 50').inputs.gate_CASA_h0,undefined)
 assert.equal(run({submission:'2024-02-29'}).timeline[0].date,'2019-02-28')
 const check=(v={},p={},flying=r)=>evaluate(x,{...profile(v),...p},evidence,{flying})[0].issues.join('\n')
 assert.match(check({category:other}),/类别与提名/)
 assert.match(check({airport:'yes'}),/ASIC/)
 assert.match(check({elp:'2023-01-01'}),/已到复评/)
 assert.match(check({elp:'2020-01-01'},{aviation:'5'}),/已到复评/)
 assert.doesNotMatch(check({elp:'2010-01-01'},{aviation:'6'}),/已到复评/)
 assert.match(check({},{aviation:'3'}),/AELP 仅接受 4、5、6 级/)
 assert.match(check({},{aviation:'7'}),/超出输入范围 · 有效航空英语 AELP 等级（最多 6级）/)
 assert.match(check({},{aviation:'5.5'}),/有效航空英语 AELP 等级（须为整数）/)
 assert.match(check({medicalEnd:'2025-12-31'}),/Class 1 在送件日已过期/)
 assert.match(check({cardEnd:'2025-12-31'}),/背景审查 在送件日已过期/)
 assert.match(check({},{pilot:'foreign'}),/境外资格转换/)
 assert.match(check({},{},gap),/1 天尚未核实/)
 assert.match(check({third:'yes'}),/release of information/)
}
save('RewardSchool-CASA.csv','\ufeff'+csv.join('\r\n'))
console.log('CASA · 2 aircraft categories ×3, 3652 daily records, 12 hours fields, licence, AELP, logbook and proof checks passed')
