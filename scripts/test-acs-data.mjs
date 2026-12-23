import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {analyse,prepare,initialise,recommendInputs} from '../pr/assessment-record.js'
import {evaluate} from '../pr/rules.js'
import {documentBreak} from '../pr/course-ledger.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const file=k=>readFileSync(new URL('demo-acs-data'+k+'.txt',import.meta.url),'utf8')
const study=file(''),duties=file('-work')
const tests=[
 ['Bachelor','dsMajor',24,48],['Bachelor','dsMinor',60,72],['Diploma','dsMajor',60,72],
 ['Bachelor','itMajor',null,48],['Bachelor','altMajor',null,48],['Bachelor','altMinor',null,72],
 ['Diploma','altMajor',null,72],['Diploma','itMajor',null,72]]
for(const code of ['224114','224115','224999']){
 const x=rows.find(x=>x.codes[2022]===code)
 const authority=x.authorities.find(a=>a.startsWith('ACS'))
 const p={authority,degree:'Bachelor',aus:'yes',field:'related',acsPath:'post',post:'days'}
 const run=(text=study,choice,extra={})=>analyse(x,{...p,...extra},prepare(text,duties),{asOf:'2026-01',choice})
 const r=run()
 assert.deepEqual(run().dataStudy,r.dataStudy)
 assert.deepEqual(run().dataStudy,r.dataStudy)
 assert.equal(r.dataStudy.tasks.length,code==='224999'?5:code==='224115'?6:7)
 assert(!r.dataStudy.tasks.some(t=>t.work.includes(4)||t.courses.includes('ICT401')))
 if(code==='224115'){
  assert.deepEqual(r.dataStudy.tasks.find(t=>t.key==='build').courses,['ICT201'])
  assert.deepEqual(r.dataStudy.tasks.find(t=>t.key==='adjust').work,[2])
 }
 if(code==='224999')assert.equal(run(study,'',{authority:'VETASSESS'}).dataStudy,null)
 assert.equal(recommendInputs(r,p).ds,'itMajor')
 assert(!recommendInputs(r,{...p,acsPath:'rpl'}).ds)
 for(const [label,key] of [['Major Information Technology','itMajor'],['主修：資料科學','dsMajor'],['Minor in Data Science','dsMinor'],['輔修 統計學','altMinor'],['Major in Engineering','altMajor'],['Minor in IT','altMinor'],['Major: Applied Management',''],['Not a major in Data Science',''],['Major: Data Science\nMinor: Mathematics',''],['Major: Data Science\nMinor: History',''],['','']]){
  assert.equal(run(study.replace('Major: Information Technology',label)).dataStudy.ds,key,label)
 }
 const double=study+'\n'+documentBreak+'\n'+study.replace('Major: Information Technology','Major: Data Science')
 assert.equal(run(double).dataStudy.ds,'')
 assert.equal(run(double,'2').dataStudy.ds,'dsMajor')
 assert.equal(run(double,'1').dataStudy.ds,'itMajor')
 const check=(extra,ledger)=>evaluate(x,{...p,...extra},evidence,ledger)[0].issues.join(' ')
 for(const ds of ['dsMajor','itMajor'])assert.doesNotMatch(check({ds}),/核对澳洲本科以上/)
 for(const ds of ['altMajor','dsMinor','altMinor'])assert.match(check({ds}),/核对澳洲本科以上/)
 assert.match(check({ds:'dsMajor'},r),/主辅修声明不符/)
 for(const [degree,ds,ten,total] of tests){
  const c={degree,ds,acsPath:'general'}
  assert.match(check({...c,total:total-1,ten:ten?ten-1:40}),/数据方向相关工作/)
  assert.doesNotMatch(check({...c,total,ten:1}),/数据方向相关工作/)
  if(ten)assert.doesNotMatch(check({...c,total:ten,ten}),/数据方向相关工作/)
  const offsets=run(study.replace('Major: Information Technology',''),'',c).offsets.filter(v=>v.label.startsWith('ACS'))
  assert.equal(offsets.length,ten?2:1)
 }
 assert.match(check({acsPath:'general',ten:121,ds:'dsMajor'}),/数据方向相关工作/)
 assert.match(check({acsPath:'general',total:100,ds:'fakeMajor'}),/学历及课程适用性/)
 assert.match(check({acsPath:'general',degree:'Diploma',ds:'dsMinor'}),/学历及课程适用性/)
}
console.log('ACS data · three codes ×3, 18 task descriptors, Australian study and 24 general combinations, multi-document and conflicting declarations passed')
