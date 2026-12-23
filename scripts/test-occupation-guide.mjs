import {buildFinder} from '../pr/search.js'
import {submittedRank,supportLines} from '../pr/submitted.js'
import {enrich} from '../pr/discover.js'
import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import assert from 'node:assert/strict'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
import {initialise} from '../pr/assessment-record.js'
initialise(rows,index,evidence)
import {guide,popular} from '../pr/occupation-guide.js'
import {rules} from '../pr/rules.js'
import {submittedEvidence} from '../pr/submitted.js'
const make=(parent,tag,textContent='',cls='')=>{
 const e={tag,textContent,cls,children:[],setAttribute(k,v){this[k]=v},replaceChildren(){this.children=[]}}
 parent.children.push(e);return e
}
const walk=e=>[e,...e.children.flatMap(walk)]
for(const code of '254499 254412 241111 241411 233211 233512 312211 351311 331212 261313 261312 261111 253111 253999 221111 272511 133111 242111 232111 252511'.split(' ')){
 const x=rows.find(x=>x.code===code)
 assert.ok(popular(x)&&!x.conflict)
 const groups=rules(x,evidence)
 const p={children:[]}
 const preview=submittedEvidence([x],{study:'',work:[],outlines:[]},'2026-01')[0]
 guide(p,x,groups,preview,make)
 const read=()=>walk(p).map(e=>e.textContent).join(' ')
 assert.ok(walk(p).filter(e=>e.cls==='guide-row').length>=3,code)
 assert.doesNotMatch(read(),/对应分支|邀请日|签发日|undefined/)
 if(code==='221111'){
  const buttons=walk(p).filter(e=>e.tag==='button')
  assert.equal(buttons.length,3)
  for(const [i,re] of [/会计系统与流程、财务会计与报告、管理会计、金融、/,/金融及财务管理/,/成本与管理会计/].entries()){
   buttons[i].onclick();assert.match(read(),re);assert.equal(buttons.filter(e=>e['aria-pressed']==='true').length,1)
  }
 }
}
import {courses} from '../pr/course-ledger.js'
const sample='Academic record\nUnit code Unit title Grade Credit Score\nACC101 Business Law HD 6 87\nAcademic record\nStudent reference\nRecord Continued from page one\nUnit code Unit title Grade Credit Score\nACC222 Financial Accounting D 6 73'
assert.deepEqual(courses(sample).rows.map(x=>x.program),[1,1])
assert.deepEqual(courses(sample.replace('Continued from page one','Second qualification')).rows.map(x=>x.program),[1,2])
console.log('20 guides and 3 accountant selectors passed')
const multi=rows.filter(x=>x.authorities.length>1)
assert.equal(multi.length,12)
for(const x of multi){
 const p={children:[]}
 guide(p,x,rules(x,evidence),null,make,(body,r)=>make(body,'sources',r.name))
 const buttons=walk(p).filter(e=>e.tag==='button')
 assert.equal(buttons.length,x.authorities.length)
 for(const [i,b] of buttons.entries()){
  b.onclick()
  const labels=walk(p).filter(e=>e.tag==='strong').map(e=>e.textContent)
  assert.ok(labels.includes('适用方向')||labels.includes('课程要求'),x.code)
  assert.ok(labels.some(t=>t.includes('材料')),x.code)
  assert.doesNotMatch(walk(p).map(e=>e.textContent).join(' '),/对应分支|邀请日|签发日|undefined/)
  assert.deepEqual(walk(p).filter(e=>e.tag==='sources').map(e=>e.textContent),[x.authorities[i]])
 }
}
console.log('All 12 multi-authority guides isolated')
