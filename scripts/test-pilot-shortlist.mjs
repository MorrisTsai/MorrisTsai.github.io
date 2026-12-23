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
const search=buildFinder(rows,index,evidence)
const rank=(study,...work)=>submittedRank(rows,search,evidence,{study,work},'2025-12')

import {interimRows} from '../pr/discover.js'
import {rules,quantifiedMigration,ruleVersion} from '../pr/rules.js'
import stats from '../pr/grants.json' with {type:'json'}
import {writeFileSync} from 'node:fs'
const partial=rows.filter(x=>!x.pages.length&&rules(x,evidence).some(quantifiedMigration))
assert.equal(partial.length,322)
const top=rows.map(x=>({x,n:interimRows(x,stats).filter(r=>['189','190'].includes(String(r.visa))&&/^\d+$/.test(r.value)).reduce((a,r)=>a+Number(r.value),0)})).sort((a,b)=>b.n-a.n).slice(0,20)
const tests=[['版本','職業','英文名','評估機構','部分量化','站內189及190可見數值合計（2025-07至2026-05暫定）','輸入語言','合成任職內容','正確職業排名','前四名','第一名']]
const sample=process.argv.includes('--all')?Array.from(new Set([...top.map(t=>t.x),...partial])):top.map(t=>t.x)
for(const x of sample){
 for(const [lang,title] of [['EN',x.name],['中文',x.cn]]){
  const work='2023-01 - 2024-12 '+title+' paid 38 hours per week in Australia'
  const matches=rank('',work).filter(m=>!m.requestedOnly&&(!m.support?.gap||m.career))
  const pos=matches.findIndex(m=>m.row===x)+1
  tests.push([ruleVersion,x.cn,x.name,x.authorities.join('/'),partial.includes(x)?'是':'否',top.find(t=>t.x===x)?.n||'',lang,work,pos||'未列',pos>0&&pos<=4?'是':'否',matches[0]?.row.name||''])
 }
}
for(const [label,subset] of [['熱門',tests.slice(1,41)],['部分量化',tests.slice(1).filter(r=>r[4]==='是')]]){
 console.log(label,subset.length,subset.filter(r=>r[8]===1).length,subset.filter(r=>r[9]==='是').length)
 console.log(subset.filter(r=>r[9]==='否').slice(0,8).map(r=>[r[2],r[6],r[10]]))
}
writeFileSync('../Migration/validation/RewardSchool-pilot'+(process.argv.includes('--all')?'-all':'')+'.csv','\ufeff'+tests.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))


const informal={
 '254499':'Registered nurse working across several units, assessing patients and administering medications',
 '241111':'Kindergarten teacher planning play based learning for children aged 3 to 5',
 '233211':'Roads and drainage design engineer responsible for civil infrastructure design',
 '351311':'Head chef preparing menus, ordering ingredients and supervising kitchen staff',
 '331212':'Residential framing carpenter building timber floors and roof frames',
 '261313':'Backend engineer building APIs and designing distributed software systems',
 '261111':'Business systems analyst gathering requirements and modelling business processes',
 '241411':'High school maths teacher developing lesson plans for years 7 to 12',
 '253111':'Family doctor providing primary care and managing chronic diseases',
 '221111':'Financial accountant preparing financial statements and monthly reconciliations',
 '312211':'Civil CAD drafter producing road plans and drainage drawings',
 '272511':'Hospital social worker undertaking psychosocial assessments and case management',
 '133111':'Building project manager coordinating construction schedules and subcontractors',
 '233512':'Mechanical design engineer designing machinery and testing prototypes',
 '242111':'Lecturer in economics teaching undergraduate courses at a university and publishing research',
 '232111':'Registered architect preparing building plans and architectural designs',
 '261312':'Application developer writing code and maintaining web applications',
 '252511':'Physical therapist assessing movement and delivering rehabilitation',
 '253999':'Medical doctor performing clinical examinations and managing patient care',
 '254412':'Registered nurse working in residential aged care, administering medication to elderly residents'
}
const cases=[tests[0]]
for(const {x,n} of top){
 const text=informal[x.codes['2013']]
 assert(text,x.name)
 const work='2023-01 - 2024-12 '+text+' paid 38 hours per week in Australia'
 const matches=rank('',work).filter(m=>!m.requestedOnly&&(!m.support?.gap||m.career))
 const pos=matches.findIndex(m=>m.row===x)+1
 cases.push([ruleVersion,x.cn,x.name,x.authorities.join('/'),partial.includes(x)?'是':'否',n,'EN',work,pos||'未列',pos>0&&pos<=4?'是':'否',matches[0]?.row.name||''])
}
console.log('informal',cases.slice(1).filter(r=>r[8]===1).length,cases.slice(1).filter(r=>r[9]==='是').length)
console.log(cases.slice(1).filter(r=>r[9]==='否').map(r=>r[2]))
writeFileSync('../Migration/validation/RewardSchool-pilot-informal.csv','\ufeff'+cases.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))


const variants={
 '254499':'Registered nurse covering multiple wards and monitoring patient vital signs',
 '241111':'Preschool educator teaching young children through structured play',
 '233211':'Infrastructure engineer designing bridges and stormwater drainage',
 '351311':'Sous chef planning seasonal menus for a restaurant kitchen',
 '331212':'木作師傅 負責木結構與屋頂框架施工',
 '261313':'後端工程師 負責設計微服務和開發 API',
 '261111':'IT business analyst analysing user requirements and documenting processes',
 '241411':'高中數學老師 編寫教案及批改作業',
 '253111':'家庭醫師 在診所提供基層醫療及慢性病照護',
 '221111':'財務會計 編製財務報表及處理銀行對帳',
 '312211':'Civil drafter producing drawings of roads and bridges in AutoCAD',
 '272511':'社工師 進行家庭訪視與個案管理',
 '133111':'營建專案經理 統籌工地施工及分包商進度',
 '233512':'Mechanical design specialist producing machine designs and prototypes',
 '242111':'University teaching fellow delivering lectures and conducting research',
 '232111':'建築設計師 繪製建築圖及規劃建築空間',
 '261312':'應用程式開發人員 撰寫程式碼並維護網站',
 '252511':'物理治療師 為病患提供運動復健',
 '253999':'Clinician providing general medical examinations in hospital',
 '254412':'Aged care RN providing nursing care for elderly residents'
}
const variation=[tests[0]]
for(const {x,n} of top){
 const text=variants[x.codes['2013']]
 assert(text)
 const work='2022-03 - 2024-06 '+text+' paid 32 hours per week'
 const matches=rank('',work).filter(m=>!m.requestedOnly&&(!m.support?.gap||m.career))
 const pos=matches.findIndex(m=>m.row===x)+1
 variation.push([ruleVersion,x.cn,x.name,x.authorities.join('/'),partial.includes(x)?'是':'否',n,/[一-龥]/.test(text)?'中文':'EN',work,pos||'未列',pos>0&&pos<=4?'是':'否',matches[0]?.row.name||''])
}
console.log('variants',variation.slice(1).filter(r=>r[8]===1).length,variation.slice(1).filter(r=>r[9]==='是').length)
console.log(variation.slice(1).filter(r=>r[9]==='否').map(r=>r[2]))
writeFileSync('../Migration/validation/RewardSchool-pilot-variants.csv','\ufeff'+variation.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))

import {specialtyQuestions} from '../pr/role-cues.js'
for(const suite of [cases,variation]){
 assert(suite.slice(1).filter(r=>r[9]==='是').length>=18)
 for(const r of suite.slice(1)){
  const result=rank('',r[7])
  assert.deepEqual(result,rank('',r[7]))
  if(r[9]==='否'){
   const hints=specialtyQuestions([r[7]],result.slice(0,4).map(m=>m.row))
   assert(hints.some(h=>search(h.query).some(m=>m.row.name===r[2])),r[2])
  }
 }
}
for(const line of ['assistant to a backend engineer building APIs','backend engineer reporting to a developer building APIs','never worked as a backend engineer building APIs','intern backend engineer writing APIs','backend engineer teaching literature','recruiting a backend engineer to design APIs','I supervised a backend engineer building APIs','assistant to family doctor providing primary care','backend engineer working with another team designing APIs']){
 const work='2023-01 - 2024-12 '+line+' paid 38 hours per week'
 assert(!rank('',work).some(m=>m.roleCue),line)
}
assert(!rank('','2023-01 - 2023-12 Backend engineer paid 38 hours per week','2024-01 - 2024-12 Analyst testing APIs paid 38 hours per week').some(m=>m.roleCue))
assert(!rank('Bachelor of Arts\nABC123 Backend engineer designing APIs 6 credits HD').some(m=>m.roleCue))
console.log('Specialty navigation, repeated ranking, negation, supervision, separate jobs and study isolation passed')

const tasksOnly=[
 ['254499','Rotate across wards, administer medication and document patient observations'],
 ['241111','Teach children aged 3 to 5 through play and document learning against the EYLF'],
 ['233211','Design road layouts, size stormwater pipes and prepare drainage calculations'],
 ['351311','Develop menus, supervise food preparation and manage kitchen stock'],
 ['331212','Cut timber and install wooden frames for walls and roofs'],
 ['261313','Design software architecture, implement scalable backend services and review code'],
 ['261111','Elicit user requirements, model business processes and write functional specifications'],
 ['241411','Teach mathematics to Years 9 and 10 and assess student progress'],
 ['253111','Provide primary care in a family practice and manage chronic conditions'],
 ['221111','Prepare financial statements, maintain the general ledger and reconcile bank accounts'],
 ['312211','Produce civil engineering drawings in AutoCAD for road and drainage projects'],
 ['272511','Provide psychosocial assessments, counselling and case management to vulnerable families'],
 ['133111','Manage budgets and subcontractors for commercial building projects from tender to handover'],
 ['233512','Design mechanical components and perform thermal analysis for industrial machinery'],
 ['242111','Deliver undergraduate lectures, supervise postgraduate students and publish academic research'],
 ['232111','Develop building designs and architectural drawings and prepare planning applications'],
 ['261312','Write code, debug programs and maintain web applications'],
 ['252511','Assess movement and prescribe exercise rehabilitation for musculoskeletal injuries'],
 ['253999','Examine patients, order diagnostic tests and prescribe treatment in a hospital'],
 ['254412','Provide nursing care to aged care residents and manage medications and wound care']
]
const taskReport=[tests[0]]
for(const [code,text] of tasksOnly){
 const {x,n}=top.find(t=>t.x.codes['2013']===code)
 const work='2023-01 - 2024-12 Paid 38 hours per week\n'+text
 const matches=rank('',work).filter(m=>!m.requestedOnly&&(!m.support?.gap||m.career))
 const pos=matches.findIndex(m=>m.row===x)+1
 taskReport.push([ruleVersion,x.cn,x.name,x.authorities.join('/'),partial.includes(x)?'是':'否',n,'EN',work,pos||'未列',pos>0&&pos<=4?'是':'否',matches[0]?.row.name||''])
}
console.log('Duties alone',taskReport.slice(1).filter(r=>r[8]===1).length,taskReport.slice(1).filter(r=>r[9]==='是').length)
writeFileSync('../Migration/validation/RewardSchool-pilot-duties.csv','\ufeff'+taskReport.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))

import {submittedEvidence} from '../pr/submitted.js'
const discoveryCases={
 241111:'Develop learning activities for preschool groups',241411:'Plan lessons in a secondary school and teach chemistry',
 242111:'Deliver lectures to postgraduate cohorts',233211:'設計道路，負責排水',312211:'Prepare drainage drawings in Civil 3D',
 233512:'Check mechanical assemblies with finite element models',133111:'管理分包商和建筑项目',232111:'Prepare architectural plans and building permits',
 351311:'制定菜單並管理廚房庫存',331212:'Cut lumber for floor joists',261313:'负责软件架构和代码审查',261312:'撰寫程式碼及除錯',
 261111:'Translate business requirements into user stories',221111:'負責財務報表與銀行對帳',272511:'Handle family violence cases and community referrals',
 252511:'Perform movement assessment and prescribe therapeutic exercises',253111:'Prescribe medication in a primary care clinic',
 254412:'Manage aged care residents and provide nursing care',225113:'Compare consumer behaviour and campaign performance for marketing campaigns',
 261314:'Maintain test automation and run regression testing',262112:'Investigate security incidents and develop incident response procedures',
 261211:'Produce animations for interactive multimedia',233311:'Check protection relays for power distribution',
 233214:'Perform load calculations for steel structures',233212:'Evaluate slope stability following soil investigation',
 351111:'Manage sourdough fermentation',351112:'Prepare pastry cream for cakes'
}
const cues=(...parts)=>rank('',...parts).filter(m=>m.dutyCue)
for(const [code,text] of Object.entries(discoveryCases)){
 const expected=cues(text).find(m=>m.row.code===code)
 assert(expected,text)
 assert.equal(expected.dutyCue.job,null)
 assert(supportLines(expected).some(s=>s.includes('日期待核')))
 const preview=submittedEvidence([expected.row],{work:[text]},'2025-12')[0]
 for(const b of preview.branches){assert.equal(b.checked,0);assert.equal(b.months,0)}
 assert(!cues('Never responsible for '+text).length)
 assert(!cues('Not my job: '+text).length)
 assert(!cues('Job advertisement: '+text).length)
 assert(!cues('未負責'+text).length)
 assert(!rank(text).some(m=>m.dutyCue))
}
for(const lines of [
 ['Develop menus','Manage food preparation'],
 ['Develop menus\nManage food preparation'],
 ['2023-01 - 2023-12 Develop menus paid 38 hours per week','2024-01 - 2024-12 Manage food preparation paid 38 hours per week'],
 ['2023-01 - 2024-12 Unpaid role developing menus and managing food preparation'],
 ['I worked with someone who developed menus and supervised food preparation'],
 ['Collaborated with colleagues who planned menus and handled food preparation']
])assert.equal(cues(...lines).length,0,lines.join(' '))
assert(taskReport.slice(1).filter(r=>r[9]==='是').length>=18)
console.log('27 contextual duty pairs · no dates, negation, no service, section and document isolation passed')

const unseen=[
 ['254499','I give prescribed medicines, chart vital signs and hand patients over on the ward.'],
 ['241111','I plan learning experiences for four year olds and document their progress in preschool.'],
 ['233211','I calculate runoff and design culverts and pavement for new highways.'],
 ['351311','I cost our weekly menu, train cooks and oversee food safety in a busy restaurant.'],
 ['331212','I cut timber, install floor joists and put up wall frames on site.'],
 ['261313','I build microservices, maintain REST APIs and review code for the team.'],
 ['261111','I run workshops to capture business requirements and turn these into functional specifications.'],
 ['241411','I teach science at high school and mark exams.'],
 ['253111','I see patients at a primary care clinic and manage chronic diseases.'],
 ['221111','I post month-end journal entries and prepare the balance sheet.'],
 ['312211','I use AutoCAD to update road plans and sections for the design team.'],
 ['272511','I coordinate referrals for families in crisis and conduct home visits.'],
 ['133111','I oversee the programme and budget of a new apartment block and schedule contractors.'],
 ['233512','I carry out stress analysis of mechanical components and test prototypes.'],
 ['242111','I deliver lectures to undergraduates and lead research seminars.'],
 ['232111','I develop concepts for new houses and assemble drawings for council approval.'],
 ['261312','I write code and fix bugs for our internal web applications.'],
 ['252511','I help patients regain mobility after surgery through individual exercise programmes.'],
 ['253999','I review blood tests and examine hospital patients before rounds.'],
 ['254412','I maintain nursing plans and monitor elderly patients in long term care.']
]
const newReport=[tests[0]]
for(const [code,text] of unseen){
 const {x,n}=top.find(t=>t.x.codes['2013']===code)
 const matches=rank('',text).filter(m=>!m.requestedOnly&&(!m.support?.gap||m.career))
 const pos=matches.findIndex(m=>m.row===x)+1
 newReport.push([ruleVersion,x.cn,x.name,x.authorities.join('/'),partial.includes(x)?'是':'否',n,'EN',text,pos||'未列',pos>0&&pos<=4?'是':'否',matches[0]?.row.name||''])
}
console.log('New paraphrases without dates or job titles',newReport.slice(1).filter(r=>r[8]===1).length,newReport.slice(1).filter(r=>r[9]==='是').length)
writeFileSync('../Migration/validation/RewardSchool-pilot-paraphrases.csv','\ufeff'+newReport.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))

