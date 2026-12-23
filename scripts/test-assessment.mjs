import {specialRoutes,specialLabel} from '../pr/special-routes.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {rules,evaluate,ruleVersion,quantifiedMigration} from '../pr/rules.js'
import {points,scenario} from '../pr/points.js'
import {buildFinder} from '../pr/search.js'
import {enrich,grantRows} from '../pr/discover.js'
import {verifyCatalog,vetChecks} from '../pr/engine.js'
import {list} from '../pr/sources.js'
const read=f=>JSON.parse(fs.readFileSync(new URL('../pr/'+f+'.json',import.meta.url)))
const catalog=read('catalog'),e=read('evidence'),l=read('labels'),stats=read('grants'),inv=read('invitations')
assert(await verifyCatalog(catalog))
assert.equal(catalog.date,e.snapshot)
const rows=catalog.occupations.map((x,i)=>enrich(x,l[i],i))
import {stateLookup,stateChecks} from '../pr/nominations.js'
const states=read('states')
for(const [key,n] of Object.entries({sa:353,act2:279,qld:209,qldoff:97,nt4:139,nsw:78}))assert.equal(Object.keys(states[key]).length,n)
const stateSample=code=>({codes:{2013:code},visas:['190']})
for(const code of ['234914','242211'])assert.equal(stateLookup(states,'SA',stateSample(code)).length,2)
assert.equal(stateLookup(states,'QLD',stateSample('261313')).length,2)
assert.equal(stateLookup(states,'ACT',{codes:{2022:'261313'}}).length,0)
assert.match(stateChecks({state:'NSW',nswLocation:'nsw',nswMonths:'5'},stateSample('261313'))[0],/尚差 1/)
assert.match(stateChecks({state:'TAS',tasBranch:'regular',tasMonths:'9'},stateSample('261313'))[0],/达到/)
const score=p=>points(p).total
for(const [age,expected] of [[17,0],[18,25],[24,25],[25,30],[32,30],[33,25],[39,25],[40,15],[44,15],[45,0]])assert.equal(score({age}),expected)
for(const [domestic,overseas,expected] of [[0,35,0],[12,36,10],[36,60,20],[60,60,20],[96,0,20],[0,96,15],[96,36,0]])assert.equal(score({domestic,overseas}),expected)
const base=points({age:'30',language:'proficient',education:'bachelor',partner:'single'})
assert.equal(base.total,65)
assert.equal(scenario(base,'190').total,70)
assert.equal(scenario(base,'491F').total,80)
assert.equal(scenario(base,'186'),null)
assert.equal(score({regionStudy:'yes'}),0)
assert.equal(score({studyPoints:'yes',regionStudy:'yes',specialist:'yes',py:'yes',community:'yes'}),30)
const sample=(name,p={})=>evaluate(rows.find(x=>x.name===name),p,e)
const gap=(name,p,word)=>sample(name,p).some(x=>x.issues.some(s=>s.includes(word)))
assert(gap('Secondary School Teacher',{higher:'47',practice:'44'},'尚差 1天'))
assert(gap('Secondary School Teacher',{teachEnglish:'ielts',ieltsS:'7.5'},'0.5分'))
assert(gap('Electrician (General)',{traPath:'os1',osType:'ln',fte:'71'},'尚差 1个月'))
assert(gap('Chef',{traPath:'os1',osType:'ln',fte:'71'},'选项无效 · Pathway 1 · 执照与培训'))
assert(!gap('Chef',{traPath:'os1',osType:'ln',fte:'71'},'尚差 1个月'))
assert(gap('Chef',{traPath:'os1',osType:'nn',fte:'59'},'尚差 1个月'))
assert(gap('Chef',{traPath:'os1',osType:'nf',fte:'35'},'尚差 1个月'))
assert(!gap('Chef',{traPath:'msa'},'实操'))
assert(gap('Data Analyst',{acsPath:'general',ds:'dsMajor',degree:'Bachelor',ten:'23'},'数据方向相关工作'))
assert(!gap('Data Analyst',{acsPath:'general',ds:'dsMajor',degree:'Bachelor',ten:'24'},'数据方向相关工作'))
assert(gap('Developer Programmer',{acsPath:'rpl',total:'71'},'尚差 1个月'))
assert(gap('Advertising Manager',{imlDegree:'no',imlWork:'59'},'尚差 1个月'))
assert(gap('Registered Nurse (Aged Care)',{nurse:'local',rnHours:'259'},'尚差 1小时'))
assert(!gap('Registered Nurses nec',{nurse:'local'},'对应带薪'))
assert(gap('Taxation Accountant',{authority:'CAANZ'},'澳洲税法'))
assert.equal(sample('Accountant (General)',{authority:'IPA'}).length,1)
assert(gap('Social Worker',{socialRoute:'overseas',placementHours:'999'},'尚差 1小时'))
assert(gap('Youth Worker',{cwaType:'non',cwaWork:'23'},'尚差 1个月'))
assert(gap('Child Care Worker (group leaders only)',{leaderWork:'11'},'尚差 1个月'))
assert(gap('Civil Engineer',{eaRoute:'cdr',episodes:'2'},'尚差 1篇'))
assert.equal(sample('Diver',{specialAward:'yes',recent:'23',vet_card:'2024-01-01',vet_expires:'2026-01-01',vet_asAt:'2025-01-01'})[0].branches.find(x=>x.title==='Pathway 5').issues.length,1)
assert(sample('Marketing Specialist',{total:'72',recent:'12',degree:'Bachelor'})[0].branches.at(-1).issues.some(t=>t.includes('先后')))
const search=buildFinder(rows,read('search-index'))
assert.equal(search('',true).length,0)
assert.equal(search('履歷 '.repeat(500)+'幫公司做網站 串接 API 維護後台',true)[0].row.name,'Developer Programmer')
const results=[['職業','英文名稱','2013','2022','對照方式','機構','分支及規則（各途徑分別適用）','需確認的證據與選項','來源','邀請輪數','核簽統計','規則版本','獨立註冊及准入試算']]
for(const x of rows){
 const groups=rules(x,e),empty=evaluate(x,{},e)
 assert.equal(groups.length,x.authorities.length)
 assert(empty.every(y=>y.issues.length>0))
 assert.deepEqual(empty,evaluate(x,{},e))
 const keys=groups.flatMap(g=>g.fields.map(f=>f.key))
 assert.equal(keys.length,new Set(keys).size,x.name)
 const numeric=groups.some(quantifiedMigration)
 for(const g of groups){
  assert(g.fields.length>0&&g.links.every(url=>new URL(url).protocol==='https:'))
  const profile={degree:'Bachelor',field:'related',authority:g.name,...Object.fromEntries(g.fields.map(f=>[f.key,f.unit?String(f.min||12):f.values?Object.keys(f.values)[0]:'yes']))}
  const selected=evaluate(x,profile,e)
  assert.deepEqual(selected.map(v=>v.name),[g.name],x.name)
  assert.deepEqual(selected,evaluate(x,profile,e))
  for(const f of g.fields.filter(f=>f.values))for(const choice of Object.keys(f.values)){
   const p={...profile,[f.key]:choice}
   assert.deepEqual(evaluate(x,p,e),evaluate(x,p,e))
  }
  if(g.a==='IML')assert(g.links.length>=2)
 }
 for(const page of x.pages){
  assert.equal(e.pages[page.slug].hash,page.hash)
  assert(page.paths.length>0&&!page.partial)
  for(const path of page.paths.filter(r=>r.manual)){
   const key=['Diver','Apiarist'].includes(x.name)?'recent':'work'
   const months=key==='recent'?24:12
   const p={degree:x.name==='Apiarist'?'Certificate III':'Bachelor',field:/Counsellor|Psychotherapist/.test(x.name)?'other':'related',specialAward:'yes',[key]:String(months),vet_major:'psychology',vet_grad:'therapy',vet_award:'gd',vet_origin:'uk',vet_dental:'yes',vet_equivalence:'yes',vet_card:'2024-01-01',vet_expires:'2026-01-01',vet_asAt:'2025-01-01'}
   const issues=answers=>evaluate(x,answers,e).find(g=>g.name.startsWith('VETASSESS')).branches.find(b=>b.title==='Pathway '+path.id).issues
   assert.deepEqual(issues(p),[],x.name)
   assert(issues({...p,specialAward:'no'}).length)
   assert(issues({...p,[key]:String(months-1)}).length)
  }
  for(const path of page.paths.filter(r=>!r.manual)){
   const p={degree:path.degree,extra:path.extra,field:path.field,total:String(path.years*12),ten:String(path.years*12),recent:'12',work:String(path.years*12),preOrder:'yes',vet_tesol:'aqf',vet_methods:'yes'}
   if(page.slug==='university-lecturer')Object.assign(p,{vet_role:'dual',vet_higher:'course',vet_pay:'full',vet_published:'published',vet_pubType:'book',vet_pubDate:'2024-02-29',vet_pubProof:'yes',vet_submission:'2025-01-01'})
   if(page.slug==='vocational-education-teacher-non-trades')p.vet_voc='same'
   const test=input=>evaluate(x,input,e).find(r=>r.name.startsWith('VETASSESS')).branches.find(r=>r.title==='Pathway '+path.id)
   assert.deepEqual(test(p).issues,[],x.name)
   assert(test({...p,[path.pre?'total':'work']:String(path.years*12-1)}).issues.length>0)
  }
 }
 const type=!groups.length?specialLabel(x):x.pages.length?'VETASSESS 分支初篩':numeric?'部分量化初篩':'資格及證據核對'
 const additional=x.authorities.some(a=>a.startsWith('Legal'))?'准入證明及法律課程預審':x.authorities.some(a=>['CMBA','PodBA'].includes(a))?'海外學歷、課程能力、監管考試、復核及近期實務獨立核對':x.authorities.includes('AOAC')?'CAP、SPA、紐西蘭互認、督導及近期實務獨立核對':x.authorities.some(a=>['CMBA','PodBA','AOAC','CCEA','OCANZ'].includes(a))?'註冊及近期實務分途核對':''
 const details=groups.length?groups.flatMap(g=>[g.name,...g.notes,...g.fields.filter(f=>f.min).map(f=>(f.when?'按所选分支 · ':'')+f.label+' ≥ '+f.min+f.unit)]):[specialLabel(x)]
 const refs=[list,...groups.flatMap(g=>g.links)]
 const extra=specialRoutes(x)
 for(const g of extra){refs.push(...g.links);details.push(g.name,...g.notes)}
 if(x.sourceNote)details.push('職業頁代碼年份與內政部標籤不一致，申請前需再核對。')
 results.push([x.cn,x.name,x.codes['2013'],x.codes['2022'],type,x.authorities.join(' / '),[...x.pages.flatMap(p=>vetChecks(p,{}).map(t=>t.title+' '+t.requirement)),...details].join('\n'),[...groups,...extra].flatMap(g=>g.fields.map(f=>g.name+' · '+f.label+(f.values?'（'+Object.values(f.values).join(' ／ ')+'）':''))).join('\n'),[...new Set(refs)].join('\n'),Object.values(inv).filter(d=>d[x.name]).length,grantRows(x,stats).length?'有':'未匹配',ruleVersion,additional])
}
assert.equal(rows.length,714)
for(const table of Object.values(inv))for(const [name,v] of Object.entries(table)){
 assert(rows.some(x=>x.name===name))
 for(const [k,n] of Object.entries(v))assert(['189','491F'].includes(k)&&n>=65&&n<=150)
}
if(process.argv[2])fs.writeFileSync(process.argv[2],'\uFEFF'+results.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(ruleVersion,rows.length,'records',Object.entries(Object.groupBy(results.slice(1),r=>r[4])).map(([k,v])=>[k,v.length]))
