import assert from 'node:assert/strict'
import {courses,documentBreak} from '../pr/course-ledger.js'
import {attachOutlines} from '../pr/outlines.js'
import {localDraft} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse,recommendInputs,allResults} from '../pr/assessment-record.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const split='CS101 Software development 6 credits\nGrade: FAIL'
const passed='CS101 Software development 6 credits\nMark: 85\nGrade: HD'
const other='BUS102 Business Law 6 學分\n成績：通過'
const title='CS101 Software development '
assert.equal(courses('Subject Credits Grade\nCS101 Programming 6 Credit').rows[0].status,'passed')
assert.equal(courses('CS101 Programming 6 Credit').rows[0].status,'check')
for(const suffix of ['6 credits\nGrade: 45\nResult: Fail','6 credits\nN','6 credits\nNot Passed','6 credits\n未通過','6 學分\n成績：不及格','Grade: FAIL\n6 credits','6 credits\nResult: Withdrawn','6 credits\n退選','6 credits\nWN']){
 const [r]=courses(title+suffix).rows
 assert.equal(r.status,'excluded',suffix)
 assert.equal(r.title,'Software development',suffix)
}
for(const suffix of ['6 credits HD\nGrade: F','6 credits HD\nCredits: 12','6 credits HD\nGrade: C']){
 assert.equal(courses(title+suffix).rows[0].status,'conflict',suffix)
}
for(const [header,s,expected] of [
 ['Subject Credits Grade','Programming C 6 HD','Programming C'],
 ['Subject Credits Grade','Algorithms 2 6 HD','Algorithms 2'],
 ['Subject Credits Mark Grade','Algorithms 2 6 85 HD','Algorithms 2'],
 ['Subject Mark Credits Grade','Algorithms 2 85 6 HD','Algorithms 2'],
 ['Subject Credits Grade','Programming C\n6\nHD','Programming C']
]){
 const r=courses(header+'\nCS101 '+s).rows[0]
 assert.deepEqual([r.title,r.credit,r.status],[expected,6,'passed'])
}
const sample=[split,split,passed,other].join('\n')
const draft=()=>localDraft({normal:[mask(sample)],categories:['study'],local:[]},false).fields.study
const first=prepare(draft())
assert.deepEqual(first.edu.rows.map(v=>[v.code,v.credit,v.grade,v.status,v.source]),[
 ['CS101',6,'FAIL','excluded',[1,2]],['CS101',6,'HD','passed',[5,7]],['BUS102',6,'通過','passed',[8,9]]
])
assert.equal(first.edu.rows[1].mark,'85')
assert.deepEqual(first.edu.rows[0].duplicates,[[3,4]])
const outline='Unit code: CS101\nSoftware development and programming'
for(const boundary of [documentBreak,'Bachelor of Computing','Academic Transcript']){
 const joined=attachOutlines(courses(passed+'\n'+boundary+'\nCS101 Tax Law 12 credits P'),outline)
 assert.deepEqual(joined.rows.map(v=>[v.program,!!v.outline]),[[1,false],[2,false]])
}
const p={authority:'ACS',degree:'Bachelor',acsPath:'general',field:'related',ict:'major',gate_ACS_study:'b3',gate_ACS_research:'none'}
const x=rows.find(r=>r.name==='Developer Programmer')
const run=s=>analyse(x,p,prepare(s),{asOf:'2026-05',courses:{1:{ict:'likely',related:'direct'},2:{ict:'unlikely',related:'no'}}})
const good=run(draft())
assert.equal(good.acsSummary.total,12)
assert.equal(good.acsSummary.ratio,50)
assert.equal(+recommendInputs(good,p).gate_ACS_ratio,50)
for(const suffix of ['\nCS103 Web Design 6 credits','\nCS103 Web Design HD','\nCS101 Software development 12 credits P','\nPartial transcript']){
 const r=run(sample+suffix)
 assert.equal(r.acsSummary.provisional,true,suffix)
 assert(!('gate_ACS_ratio' in recommendInputs(r,p)),suffix)
}
const replay=()=>new Map(allResults(prepare(draft()),'2026-05'))
const baseline=replay()
assert.equal(baseline.size,714)
for(const [code,[common,branches]] of baseline){
 for(const totals of [common[1],...branches.map(r=>r.education)])assert.deepEqual(totals.map(v=>[v.units,v.total,v.unresolved]),[[2,12,0]],code)
}
for(let i=1;i<3;i++)assert.deepEqual(replay(),baseline)
console.log('Split transcript, failed retake, duplicate provenance, conflicting grades, program isolation, ICT ratio, 714 full branch results ×3 passed')


const degreeA='Bachelor of Computing\nCS101 Special Topics 6 credits HD'
const degreeB='Bachelor of Commerce\nCS101 Professional Practice 12 credits P'
const code='Unit code: CS101\n'
const syllabusA=code+'Unit title: Special Topics\nLearning outcomes: software development and programming'
const syllabusB=code+'課程名稱：Professional Practice\nLearning outcomes: financial accounting'
const merge=(a,b)=>[a,b].join('\n===\n')
const bound=(a,b,syllabus)=>prepare([a,documentBreak,b].join('\n'),'',syllabus).edu
for(const [d1,d2] of [[degreeA,degreeB],[degreeB,degreeA]])for(const [s1,s2] of [[syllabusA,syllabusB],[syllabusB,syllabusA]]){
 const r=bound(d1,d2,merge(s1,s2))
 for(const row of r.rows){
  assert.equal(row.outline.title,row.title)
  assert.equal(row.credit,row.title==='Special Topics'?6:12)
  assert.equal(row.outline.content,row.title==='Special Topics'?'Learning outcomes: software development and programming':'Learning outcomes: financial accounting')
 }
}
const linked=bound(degreeA,degreeB,syllabusA.replace('Special Topics','SPECIAL   topics'))
assert(linked.rows[0].outline)
assert(!linked.rows[1].outline)
const same=bound(degreeA,degreeA,syllabusA)
assert(!same.rows.some(r=>r.outline))
for(const s of [syllabusB,syllabusA.replace('Special Topics','Special'),syllabusA.replace('Special Topics','Special Topics\nSubject name: Other'),merge(syllabusA,syllabusA+' and networks'),code+'Unit title: Special Topics',code+'Prerequisites: database design\nprogramming']){
 assert(!prepare(degreeA,'',s).edu.rows[0].outline,s)
}
const long=syllabusA+'\n'+'x'.repeat(2600)
assert(!prepare(degreeA,'',merge(long,long+'a')).edu.rows[0].outline)
const pair=merge(syllabusA,syllabusB)
const prep=prepare(degreeA+'\n'+documentBreak+'\n'+degreeB,'',pair)
const review=analyse(x,p,prep,{asOf:'2026-05',choice:'1'})
assert.equal(review.acsSummary.computing,6)
assert.equal(review.education.summaries[1].computing,0)
assert.equal(analyse(x,p,prep,{asOf:'2026-05',choice:'1',courses:{0:{outline:'ignore'}}}).acsSummary.computing,0)
console.log('Cross-program title binding, swapped sources, duplicate versions, truncation and manual exclusion passed')


const reversed='Unit name: Professional Practice\n'+code+'Learning outcomes: accounting'
assert(!prepare(degreeA,'',reversed).edu.rows[0].outline)
assert.deepEqual(bound(degreeA,degreeB,syllabusA+'\n'+reversed).rows.map(r=>r.outline?.title),['Special Topics','Professional Practice'])

import {readFileSync} from 'node:fs'
import {outlines} from '../pr/outlines.js'
const demo=id=>mask(readFileSync(new URL('demo-same-code-'+id+'.txt',import.meta.url),'utf8'))
function* fullReplay(order){
 const docs=order.map(demo)
 const normal=docs.filter(text=>!outlines(text).length)
 const local=docs.filter(text=>outlines(text).length)
 assert.equal(normal.length,2)
 assert.equal(local.length,2)
 const draft=localDraft({normal,categories:['study','study'],local},false)
 const result=prepare(draft.fields.study,'',draft.fields.outlines)
 assert.deepEqual(result.edu.rows.map(row=>[row.title,row.credit,row.outline.title,row.outline.content]),[
  ['Special Topics',6,'Special Topics','Learning outcomes: software development and programming'],
  ['Professional Practice',12,'Professional Practice','Learning outcomes: financial accounting']
 ])
 yield* allResults(result,'2026-05')
}
const order=['degreeA','outlineB','degreeB','outlineA']
const reference=new Map(fullReplay(order))
assert.equal(reference.size,714)
for(let trial=1;trial<3;trial++){
 const observed=new Set()
 for(const [id,output] of fullReplay(order)){
  assert.deepEqual(output,reference.get(id),id)
  observed.add(id)
 }
 assert.equal(observed.size,714)
}
console.log('Interleaved degree and outline files verified by field across all 714 occupations and branches ×3')


const datedHeader='Year Semester Unit code Unit title Credit Points Mark Grade'
const dated=[
 datedHeader,
 '2023 S1 COMP10001 Software development 12.5 85 H1',
 '2023 S2 LAW10002 Business law 12.5 76 H2A',
 '2024 Semester 1 COMP10003 Web development 12.5 49 NH',
 '2024 Semester 2 COMP10004 Machine learning 12.5 - WDN',
 'Total earned credits: 25'
].join('\n')
assert.equal(readFileSync(new URL('./demo-year-semester-transcript.txt',import.meta.url),'utf8').trim().replace(/\r\n/g,'\n'),dated)
const loadDated=()=>localDraft({normal:[mask(dated)],categories:['study'],local:[]},false).fields.study
const parsedDated=courses(loadDated())
assert.deepEqual(parsedDated.rows.map(r=>[r.code,r.title,r.credit,r.mark,r.grade,r.status,r.source]),[
 ['COMP10001','Software development',12.5,'85','H1','passed',[2,2]],
 ['LAW10002','Business law',12.5,'76','H2A','passed',[3,3]],
 ['COMP10003','Web development',12.5,'49','NH','excluded',[4,4]],
 ['COMP10004','Machine learning',12.5,'','WDN','excluded',[5,5]]
])
const reviewed=analyse(x,p,prepare(loadDated()),{asOf:'2026-05'})
assert.deepEqual(reviewed.education.rows.map(r=>r.ict),['likely','unlikely','likely','likely'])
assert.equal(+recommendInputs(reviewed,p).gate_ACS_related,100)
assert.equal(reviewed.acsSummary.total,25)
assert.equal(+recommendInputs(reviewed,p).gate_ACS_ratio,50)
for(const [mark,grade,status] of [
 ['80','H1','passed'],['79','H2A','passed'],['70','H2B','passed'],['69','H3','passed'],
 ['-','CMP','passed'],['–','PGO','passed'],['45','NH','excluded'],['-','FL','excluded'],
 ['-','NGO','excluded'],['-','CTF','excluded'],['-','WDN','excluded'],
 ['49','H1','conflict'],['90','H2A','conflict'],['101','H1','conflict'],
 ...['WH','NS','DEF','CNT','RD'].map(g=>['-',g,'check'])
]){
 const text=datedHeader+'\n2024 | 1 | FIT1001 | Programming | 6 | '+mark+' | '+grade
 const r=courses(text).rows[0]
 assert.deepEqual([r.title,r.credit,r.status,r.grade],['Programming',6,status,grade],text)
 if(['conflict','check'].includes(status))assert(!('gate_ACS_ratio' in recommendInputs(run(text),p)))
}
for(const sample of [
 '學年 學期 課號 課名 學分 分數 等級\n2023 1 FIT1001 Programming 6 85 HD',
 'Year Unit Code Subject Name Grade Marks Credits\n2021 FIT1001 Programming HD 85 6',
 'Semester Unit Code Name Mark Grade Credits\nS1 FIT1001 Programming 85 HD 6',
 'Year Semester Unit Code Name Credit Points Mark Grade\n2022 | 1 | FIT1001 | Programming | 6 | 85 | HD'
]){
 const r=courses(sample).rows[0]
 assert.deepEqual([r.code,r.title,r.credit,r.mark,r.grade,r.status],['FIT1001','Programming',6,'85','HD','passed'])
}
assert.equal(courses('2023 worked on FIT1001 Programming 6 credits HD').rows.length,0)
assert.equal(courses('2024 Student ID 1234567').rows.length,0)
assert.equal(courses('Subject Credit Points Mark Grade\nCOMP10001 Programming 12.5 85 H1\nGrade: NH').rows[0].status,'conflict')
const datedReplay=()=>new Map(allResults(prepare(loadDated()),'2026-05'))
const completeDated=datedReplay()
assert.equal(completeDated.size,714)
for(const [id,[common,branches]] of completeDated){
 for(const totals of [common[1],...branches.map(r=>r.education)])assert.deepEqual(totals.map(v=>[v.units,v.total,v.unresolved]),[[2,25,0]],id)
}
for(let i=1;i<3;i++)assert.deepEqual(datedReplay(),completeDated)
console.log('Year and semester prefixes, honours bands, unmarked passes, holds and exclusions ×714 ×3 verified')
