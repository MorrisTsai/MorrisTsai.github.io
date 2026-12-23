import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {profiles,relevance} from '../pr/relevance.js'
import {medicine} from '../pr/medical.js'
import {writeFileSync} from 'node:fs'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
const pool=profiles(all,index,evidence),authority='MedBA'
const rows=all.filter(x=>x.authorities.includes(authority))
assert.equal(rows.length,34)
const run=(x,g,reg='other')=>evaluate(x,{authority,reg,...Object.fromEntries(Object.entries(g).map(([k,v])=>['gate_MedBA_'+k,String(v)]))},evidence)[0].issues.join('\n')
const report=[['版本','代码','职业','课程线索','跨职称排除','特殊范围需复核']]
const fails=[]
for(const x of rows){
 const c=x.codes['2013'],prof=pool.get(x.name),area=medicine[c].split('|')[0]
 assert.equal(relevance(x.name,prof).related,'direct',x.name)
 assert.equal(relevance(area,prof,'course').related,'direct',area)
 for(const y of rows)if(x!==y&&relevance(y.name,prof).related==='direct')fails.push([x.name,y.name,relevance(y.name,prof).hits])
 const review=['253112','253399','253999'].includes(c)
 if(review)assert.match(run(x,{},'special'),/没有唯一/)
 else{
  assert.match(run(x,{specialty:'other'},'special'),/未直接对应/)
  assert.doesNotMatch(run(x,{specialty:c},'special'),/未直接对应/)
 }
 assert.doesNotMatch(run(x,{entry:'standard',supervision:0},'general'),/AMC|监督执业全职/)
 assert.match(run(x,{entry:'standard',supervision:46} ),/尚差 1周/)
 assert.match(run(x,{entry:'competent',supervision:46}),/尚差 1周/)
 report.push([ruleVersion,c,x.name,area,33,review?'是':'按分科核对'])
}
assert.deepEqual(fails,[])
for(const s of ['Cardiology nurse','Cardiology department','Cardiologist assistant','Cardiology student'])assert.notEqual(relevance(s,pool.get('Cardiologist')).related,'direct',s)
assert.equal(relevance('Consultant in cardiology',pool.get('Cardiologist')).related,'direct')
const test=g=>run(rows[0],{entry:'competent',...g})
for(const [category,year] of [['A',1975],['C',1992],['D',1992],['G',2005]]){
 assert.match(test({category,us:'usmle',examYear:year-1}),/不得早于/)
 assert.doesNotMatch(test({category,us:'usmle',examYear:year}),/不得早于/)
}
assert.match(test({category:'D',us:'nbme',examYear:1992}),/1992 年前/)
assert.match(test({category:'A',experience:'A',uk:'gmc'}),/仅 B 类/)
assert.doesNotMatch(test({category:'B',experience:'A',uk:'gmc'}),/仅 B 类/)
for(const [experience,k,n] of [['A','monthsUK',12],['C','monthsCA',12],['D','monthsUS',24],['G','monthsUS',24],['E','runs',4]]){
 assert.match(test({experience,uk:'months',[k]:n-1}),/尚差 1/)
 assert.doesNotMatch(test({experience,uk:'months',[k]:n}),/尚差 1/)
}
assert.match(test({experience:'F'}),/Certificate of Experience/)
assert.match(test({experience:'au'}),/澳洲临床经历/)
assert.match(test({start:'2024-02-29',end:'2025-02-27',supervision:47}),/还差 1 天/)
assert.doesNotMatch(test({start:'2024-02-29',end:'2025-02-28',supervision:47}),/跨度不足/)
assert.match(test({start:'2025-01-01',end:'2025-12-31',supervision:53}),/超过日历/)
assert.doesNotMatch(test({entry:'standard',experience:'F',category:'G',examYear:1999}),/不得早于|Certificate of Experience/)
if(process.argv[2])writeFileSync(process.argv[2],'\ufeff'+report.map(row=>row.map(v=>'"'+v+'"').join(',')).join('\r\n')+'\r\n')
console.log('MedBA · 34 roles, 1122 cross-role titles, standard and A–G qualifications, experience, registration and dates passed')
