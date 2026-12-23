import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse,allResults} from '../pr/assessment-record.js'
import {differences} from '../pr/report-audit.js'
import {pageText} from '../pr/pdf-lines.js'
const col=(str,x,y)=>({str,transform:[10,0,0,10,x,y],height:10,hasEOL:true})
const items=[col('Software Engineer',150,400),col('Analyst',150,300),col('2020-01 - 2021-02',10,400),col('March 2022 - Present',10,300)]
assert.equal(pageText(items).trim(),'2020-01 - 2021-02 Software Engineer\nMarch 2022 - Present Analyst')
assert(pageText([...items,col('ambiguous',190,400)]).startsWith('Software Engineer'))
const rail=[...items.slice(0,2),col('Programmer',150,200),...items.slice(2),col('Jan 2018 - Nov 2019',10,200)]
assert.equal(prepare('',pageText(rail)).employment.jobs.every(r=>!r.detached),true)
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const job=rows.find(x=>x.name==='Developer Programmer')
const study=`Bachelor of Computing
Subject Credits Grade
CS101 Software development 12 HD
CS101 Software development 12 HD
CS102 Database 6 P
FN302 Accounting 6 C
CS105 Machine learning 6 N
Awarded March 2021`
const duties=`2020-01 - 2021-12 Developer Programmer paid 20 hours per week
July 2021 to June 2022 Developer Programmer paid 30 hours per week
2023年1月至2023年12月 Developer Programmer paid 19 hours per week`
const asOf='2025-12'
import {stabilise} from '../pr/structure.js'
const joined=study+'\n'+duties
const structured=stabilise(joined,[study,duties],[])
assert.equal(structured.local,2)
assert.deepEqual(stabilise(joined,[study,duties],[{key:'duties',line:2,text:'changed'}]),structured)
assert.equal(stabilise(joined+' edited',[study,duties],[]).local,0)
const parsed=prepare(study,duties)
const run=(p=parsed,o={})=>analyse(job,{authority:'ACS',degree:'Bachelor',acsPath:'general',ict:'major',field:'related'},p,{asOf,qualification:p.completion,...o})
const r=run()
assert.equal(run(prepare('','2020-01 - 2020-12 Implemented game logic')).periods.related,12)
assert.equal(run(prepare('','2020-01 - 2020-12 Implemented game logic')).periods.total,0)
assert.equal(run(prepare('','2020-01 - 2020-12 Never worked as a Developer Programmer paid 30 hrs/week')).periods.total,0)
assert.equal(parsed.completion,'2021-03')
assert.equal(r.education.rows.length,4)
assert.equal(r.education.summaries[0].ratio,75)
assert.equal(r.periods.calendar,42)
assert.equal(r.periods.total,30)
assert.equal(r.periods.post,15)
assert.equal(r.offsets.find(o=>o.need===24).date,'2021-12')
assert.equal(r.periods.checked,0)
assert.equal(run(parsed,{decisions:[{proof:'yes',relevant:'yes',eligibility:'yes'}]}).periods.checked,24)
assert.equal(run(prepare('','2023-01-02 - 2023-12-15 Developer Programmer paid 20 h/week')).periods.total,10)
assert.equal(run(prepare('','2023-01 - 2023-12 Developer Programmer unpaid 30 h/week')).periods.total,0)
assert.equal(run(prepare('','2023-01 - 2023-12 Developer Programmer paid 20 h/week\n2024-01 - 2024-12 Developer Programmer paid 30 h/week')).periods.total,24)
assert.equal(run(prepare('','2023-02 - 2023-01 Developer Programmer paid 20 h/week')).periods.total,0)
assert.equal(run(prepare('','2023-01 - 2023-12\n2024-01 - 2024-09')).entries.every(j=>j.detached),true)
assert.equal(run(prepare('Unit Credit Points Mark Grade\nCS1234\nSoftware Engineering\n6\n81\nHD')).education.summaries[0].ratio,100)
assert.equal(run(prepare('CS101 Database 6 75 D')).education.rows[0].credit,null)
assert.deepEqual(differences({a:'1',b:'1'},{a:'2',c:'1'}).map(x=>x.state),['变化','缺失','新增'])
const batch=[...allResults(parsed,asOf)]
assert.equal(new Map(batch).size,714)
assert.deepEqual(batch,[...allResults(prepare(study,duties),asOf)])
const csv=['index,occupation,authority_count,synthetic_sha256']
for(const [i,x] of rows.entries()){
 const [key,[common,branches]]=batch[i]
 assert.equal(common[0],x.name)
 assert.equal(branches.length,x.authorities.length||1)
 const title=prepare('Subject Credits Grade\nAA123 '+x.name+' 6 HD','2020-01 - 2021-12 '+x.name+' paid 20 h/week')
 const check=analyse(x,{},title,{asOf,fullTime:40})
 assert(['direct','conflict'].includes(check.dutyLines[0].related),x.name)
 assert.equal(check.periods.calendar,24)
 if(!x.authorities.length)assert.equal(check.periods.total,0)
 csv.push([key,JSON.stringify(x.name),x.authorities.length,createHash('sha256').update(JSON.stringify(batch[i])).digest('hex')].join(','))
}
if(process.argv[2])writeFileSync(process.argv[2],csv.join('\n')+'\n')
console.log('714 occupations, all branches replayed, individual rows verified')
