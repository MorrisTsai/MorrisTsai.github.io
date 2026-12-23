import index from '../pr/search-index.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
import {analyse,prepare,initialise} from '../pr/assessment-record.js'
initialise(all,index,evidence)
import {allResults,recommendInputs} from '../pr/assessment-record.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const root=process.argv[2]
const psa=process.argv[3]==='psa'
const acs=process.argv[3]==='acs'
const vet=process.argv[3]==='vet'
const practice=process.argv[3]==='practice'
const law=process.argv[3]==='law'
const trade=process.argv[3]==='trade'
const medical=process.argv[3]==='medical'
const nursing=process.argv[3]==='nursing'
const ea=process.argv[3]==='ea'
const accounting=process.argv[3]==='accounting'
const teacher=process.argv[3]==='teacher'
const iml=process.argv[3]==='iml'
const cwa=process.argv[3]==='cwa'
const credit=process.argv[3]==='credit'
const program=process.argv[3]==='program'
const award=process.argv[3]==='award'
const leave=process.argv[3]==='leave'
const mixed=leave||process.argv[3]==='mixed'
const vetSplit=process.argv[3]==='vetSplit'
const vetRegion=vetSplit||process.argv[3]==='vetRegion'
const vetEvidence=vetRegion||process.argv[3]==='vetEvidence'
const importLeave=vetEvidence||process.argv[3]==='importLeave'
const vetLeave=importLeave||process.argv[3]==='vetLeave'
const traLeave=process.argv[3]==='traLeave'
const jrpLeave=process.argv[3]==='jrpLeave'
const medLeave=process.argv[3]==='medLeave'
const podPlacement=process.argv[3]==='podPlacement'
const registration=process.argv[3]==='registration'
const lawNSW=process.argv[3]==='lawNSW'
const lawCertificate=lawNSW||process.argv[3]==='lawCertificate'
const name=lawNSW?'lawNSW':lawCertificate?'lawCertificate':registration?'registration':podPlacement?'podPlacement':medLeave?'medLeave':jrpLeave?'jrpLeave':traLeave?'traLeave':vetSplit?'vetSplit':vetRegion?'vetRegion':vetEvidence?'vetEvidence':importLeave?'importLeave':vetLeave?'vetLeave':leave?'leave':mixed?'mixed':award?'award':program?'program':credit?'ACS-credit':cwa?'CWA':iml?'IML':teacher?'AITSL':accounting?'Accounting':ea?'EA':nursing?'ANMAC':medical?'MedBA':trade?'TRA':law?'law':practice?'practice':vet?'VET':acs?'ACS':psa?'PSA':'ocr'
const runs=JSON.parse(readFileSync(join(root,'RewardSchool-'+name+'-chain-'+ruleVersion.split('-').at(-1)+'.json'),'utf8'))
assert.deepEqual(runs.map(v=>v.kind),lawCertificate||registration||podPlacement||medLeave||jrpLeave||traLeave||vetLeave||mixed||award||program||credit||cwa||iml||teacher||accounting||ea||nursing||medical||acs||vet||practice||law||trade?['txt','docx','pdf','txt','docx','pdf','txt']:psa?['txt','txt','txt','hybrid','pdf','png','jpg']:['hybrid','pdf','png','jpg','txt','hybrid','hybrid'])
const fallback=practice&&runs.some(v=>Object.hasOwn(v,'status'))
if(fallback){
 assert.deepEqual(runs.map(v=>v.status),[200,502,429,503,200,500,200])
 assert(runs[0].raw.length>0)
}
const interrupted=trade&&runs[0].fields.duties.includes('2023-02-01')
const fields=['labels','fields','cards','ledger','report']
if(acs){
 const repeats=JSON.parse(readFileSync(join(root,'RewardSchool-ACS-replay-'+ruleVersion.split('-').at(-1)+'.json'),'utf8'))
 assert.equal(repeats.length,runs.length)
 assert(new Set(repeats.map(v=>JSON.stringify(v.raw))).size>1)
 const summary=[['流程','序號','格式','原始摘錄與首次相同','填表','建議清單','逐項明細','報告','報告字元']]
 for(const [name,batch] of [['線上',runs],['舊回覆重播',repeats]]){
  for(const [i,v] of batch.entries()){
   for(const k of fields)assert.deepEqual(v[k],runs[0][k],k+' '+i)
   assert.equal(v.fields.visa,'Graduate in Melbourne')
   assert(!v.fields.study.includes('Melbourne'))
   assert(v.report.includes('最早试算日 2016-01-31')&&v.report.includes('731 天'))
   summary.push([name,i+1,v.kind,JSON.stringify(v.raw)===JSON.stringify(runs[0].raw)?'是':'否','一致','一致','一致','一致',v.report.length])
  }
 }
 writeFileSync(join(root,'RewardSchool-ACS-consistency.csv'),'\ufeff'+summary.map(v=>v.join(',')).join('\r\n')+'\r\n')
}
const asOf='2026-11'
let reference
const records=[['規則版本','清冊序號','英文名稱','機構','紀錄類型','7次完整物件比對','比對欄位數（含巢狀）']]
const count=value=>value!==null&&typeof value==='object'?Object.values(value).reduce((n,v)=>n+count(v),0):1
for(const [i,run] of runs.entries()){
 assert(run.report.includes(ruleVersion))
 if(award){
  assert(run.report.includes('第 2 组采用第 1 组完成日 2021-07-01'))
  assert(run.report.includes('缺少逐科明细'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(!run.fields.study.includes('Melbourne'))
 }
 if(program){
  assert(run.report.includes('已选 · 第 1 组'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(!run.fields.study.includes('Melbourne'))
 }
 if(credit){
  assert(run.report.includes('ICT 线索 · 18 / 24 学分 · 75%'))
  assert(run.fields.study.includes('6 TR')&&run.fields.study.includes('Total credit points: 24'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(!run.fields.study.includes('Melbourne'))
 }
 if(cwa){
  assert(run.report.includes('365 天')&&run.ledger.includes('400 / 400 小时'))
  assert(run.fields.duties.includes('2024-03-15')&&run.fields.study.includes('Youth work placement 2'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(!run.fields.study.includes('Melbourne'))
 }
 if(iml){
  assert(run.report.includes('目标管理岗 · 参考达到日 2025-03-14')&&run.ledger.includes('2557 天'))
  assert(run.fields.duties.includes('2023-03-14')&&run.fields.duties.includes('2023-03-15'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(!run.fields.study.includes('Melbourne'))
 }
 if(teacher){
  assert(run.report.includes('参考达到日 2020-03-14')&&run.ledger.includes('45 / 45 天'))
  assert(run.fields.duties.includes('Present')&&!JSON.stringify(run).includes('Park'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(!run.fields.study.includes('Melbourne'))
 }
 if(accounting){
  assert(run.report.includes('满一年参考日 2024-03-14'))
  assert(!run.ledger.includes('已排除首尾不足整月'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(run.fields.study.includes('2017-06-15')&&!run.fields.study.includes('Melbourne'))
 }
 if(ea){
  assert(run.report.includes('满五年参考日 2022-06-15')&&run.report.includes('满两年参考日 2024-06-15'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(!run.fields.study.includes('Melbourne')&&run.fields.study.includes('2017-06-15'))
 }
 if(nursing){
  assert(run.report.includes('3 / 3 个月 · 260 / 260 小时')&&run.report.includes('2026-01-16 至 2026-04-15 · 第 1、2 段 · 3 个月，余 0 天'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert.equal(run.fields.study,'[个人信息]\n[学校]\nBachelor of Nursing\nCompletion date: 2021-01-14')
 }
 if(medical){
  assert(run.report.includes('152 / 152 小时')&&run.report.includes('152 / 456 小时')&&run.report.includes('超出周上限 2 小时'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert.equal(run.fields.study,'[个人信息]\n[学校]\nBachelor of Medicine and Bachelor of Surgery\nCompletion date: 2021-01-14')
 }
 if(trade){
  assert(run.report.includes('年资达到日试算 2026-01-15'))
  assert(run.report.includes('年资达到日试算 '+(interrupted?'2024-01-30':'2024-01-15')))
  if(interrupted)assert(run.report.includes('累计年资须确认不足月折算'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(!run.fields.study.includes('Melbourne'))
 }
 if(law){
  assert(run.report.includes('达到所选训练途径的参考条件')&&run.report.includes('105 / 105 小时'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(!run.fields.study.includes('Melbourne'))
 }
 if(practice){
  assert(run.report.includes('150 / 150 小时')&&run.report.includes('450 / 450 小时'))
  assert(run.report.includes('100 小时 · 不在三年范围内'))
  assert.deepEqual(run.raw,fallback&&run.status!==200?[]:runs[0].raw)
 }
 if(vet){
  assert(run.report.includes('技能认定日试算 2022-01-14'))
  assert(run.report.includes('每周 20 小时 · 合并计入'))
  assert.equal(run.fields.visa,'Graduate in Melbourne')
  assert(!run.fields.study.includes('Melbourne'))
 }
 if(psa){
  assert(run.report.includes('SITHCCC030 的结果列标记为 RPL'))
  assert(run.report.includes('行有转学分线索'))
  assert(run.fields.study.includes('SITHCCC027 CT'))
  assert(run.fields.study.includes('SITHCCC030 RPL'))
 }
 for(const key of fields)assert.deepEqual(run[key],runs[0][key],key+' '+i)
 assert(!/Sample Example|Example University/i.test(JSON.stringify(run)))
 const {study,duties}=run.fields
 const parsed=prepare(study,duties)
 if(importLeave){
  assert.deepEqual(parsed.employment.jobs.map(j=>[j.source,j.paid,j.hours]),[[1,'yes','12'],[4,'yes','8']])
  assert.deepEqual(parsed.employment.jobs[0].leaveRows.map(r=>r.source),[2,3])
  assert(!parsed.employment.jobs[1].leaveRows)
 }
 const batch=new Map(allResults(parsed,asOf,run.fields))
 assert.equal(batch.size,714)
 const snapshot=all.map((x,n)=>{
  const details=x.authorities.map(authority=>{
   const form={...run.fields,authority,...(psa&&authority.startsWith('TRA')?{traPath:'psa',gate_TRA_psaCredit:'none'}:{})}
   const opts={asOf}
   if(lawCertificate&&authority.startsWith('Legal'))Object.assign(form,{gate_Legal_window:'yes',gate_Legal_timing:'yes',gate_Legal_asAt:'2025-06-10',gate_Legal_inviteDate:'2024-04-12',gate_Legal_renewalProof:'yes'})
   if(registration&&authority==='CMBA')Object.assign(form,{gate_CMBA_window:'yes',gate_CMBA_timing:'yes',gate_CMBA_asAt:'2025-06-10',gate_CMBA_inviteDate:'2024-04-12',gate_CMBA_renewalProof:'yes'})
   if(podPlacement&&authority==='PodBA')form.gate_PodBA_plan='portfolio'
   if(medLeave&&authority==='MedBA'){
    Object.assign(form,{reg:'other',gate_MedBA_entry:'standard',gate_MedBA_mix:'core'})
    if(x.name==='General Practitioner')opts.decisions=['medicine','surgery','emergency','other'].map(mbKind=>({mbKind,mbPercent:'100',mbProof:'yes'}))
   }
   if(jrpLeave&&authority.startsWith('TRA')){
    Object.assign(form,{traPath:'jrp',gate_TRA_psaDate:'2024-01-01',gate_TRA_jreDate:'2025-01-01',gate_TRA_jrpStart:'2025-01-01',gate_TRA_jrpAt:'2025-12-31',gate_TRA_leave:'5',gate_TRA_leaveReview:'yes',gate_TRA_prior:'0'})
    if(x.name==='Chef')opts.decisions=[{jrId:'1',jrKind:'employee',jrRegistered:'2025-01-01',jrApproved:'yes',jrWeeks:3,jrPay:'yes',jrNet:'yes',jrEvr:'yes',jrSpr:'yes',relevant:'yes',proof:'yes'}]
   }
   if(traLeave&&authority.startsWith('TRA')){
    Object.assign(form,{traPath:'msa',gate_TRA_visa:'ordinary',gate_TRA_passport:'other',gate_TRA_submission:'2024-07-02'})
    if(x.name==='Chef')opts.decisions=[{region:'au',msaType:'employee',msaSource:'yes',msaPay:'yes',relevant:'yes',proof:'yes',msaDocs:{auEmployee:{period:{tax:true,super:true}}}}]
   }
   if(vetLeave){
    Object.assign(opts,{choice:'2',completionSource:'1'})
    if(authority.startsWith('VETASSESS')){
     Object.assign(form,{vet_submission:'2025-01-01'})
     if(x.name==='Marketing Specialist')opts.decisions=parsed.employment.jobs.map((v,i)=>({relevant:'yes',vetEligible:'yes',proof:'yes',vetPosition:String(i+1),...(importLeave?{}:{vetLeave:i?'':'2024-02-01 至 2024-02-29\n2024-02-29'})}))
    }
   }
   if(vetEvidence&&opts.decisions&&authority.startsWith('VETASSESS')){
    form.vetEvidence='individual'
    if(vetRegion)Object.assign(form,{vaRegion:'cn',vaAward:'issued',vaUnits:'yes',vaIran:'no',vaSpeed:'priority',vaRoute:'new',vaReady:'yes',vaEra:'new',vaType:'degree',vaTransfer:'no',vaStatus:'suitable',vaTranscript:'yes',vaAwardCopy:'yes',vaOutcome:'yes'})
    if(vetSplit)Object.assign(form,{vaEra:'split',cqv1_Month:'2008-09',cqv2_Month:'2021-07',cqv1_Type:'bachelor',cqv2_Type:'master',cqv1_Transfer:'no',cqv2_Transfer:'yes',cqv2_from1:'yes',cqv2_BA:'1',cqv1_Status:'suitable',cqv2_Status:'suitable',cqv1_Outcome:'yes',cqv2_Outcome:'yes',cqv2_Previous:'yes',cqv2_Bachelor:'yes'})
    Object.assign(opts.decisions[0],{vetEvidence:'staff',vetLetter:'yes',vetPositions:'yes',vetSalary:'yes',vetSigner:'yes',vetPayment:'bank',vetDeposits:'2',vetBankNames:'yes',vetChart:'company',vetChartHead:'yes',vetChartRoles:'yes',vetChartLines:'yes'})
    Object.assign(opts.decisions[1],{vetEvidence:'self',vetBusiness:'letter',vetRepresentative:'yes',vetOwnerDuties:'yes',vetIncome:'yes',vetSupplement:'yes',vetChart:'declaration',vetChartWhy:'yes',vetChartStatement:'yes'})
   }
   if(mixed){
    Object.assign(opts,{choice:'2',completionSource:'1'})
    if(authority.startsWith('ACS')){
     Object.assign(form,{acsPath:'general',gate_ACS_study:'b3',gate_ACS_research:'none',gate_ACS_mode:'mixed'})
     opts.decisions=['staff','self','freelance'].map((acsType,k)=>{
      const row={acsType,proof:'yes',relevant:'yes',eligibility:'yes'}
      if(leave)row.acsLeave=k<2?'2022-11-01 至 2022-11-30':'2024-02-01 至 2024-02-29\n2024-02-29'
      const list=['reference external start end','declaration unaltered owner businessRegistration businessLetter contracts clients income','clients income'][k]
      for(const key of list.split(' '))row['acsMix_'+acsType+'_'+key]=['start','end'].includes(key)?'2':'yes'
      return row
     })
    }
   }
   if(award){
    Object.assign(opts,{choice:'2',completionSource:'1'})
    if(authority.startsWith('ACS'))Object.assign(form,{acsPath:'general',gate_ACS_study:'b3',gate_ACS_research:'none'})
   }
   if(program){
    opts.choice='1'
    if(authority.startsWith('ACS'))Object.assign(form,{acsPath:'general',gate_ACS_study:'b3',gate_ACS_research:'none'})
    if(x.name==='Software Engineer')opts.decisions=[{proof:'yes'}]
   }
   if(credit&&authority.startsWith('ACS')){
    Object.assign(form,{acsPath:'general',gate_ACS_study:'b3',gate_ACS_research:'none'})
    if(x.name==='Software Engineer')opts.courses={3:{status:'passed'},4:{ict:'unlikely',related:'no'}}
   }
   if(acs&&authority.startsWith('ACS')){
    Object.assign(form,{acsPath:'general',gate_ACS_submission:'2019-02-01',degree:'Bachelor',ict:'major',field:'related'})
    if(x.name==='Software Engineer')opts.decisions=parsed.employment.jobs.map(()=>({relevant:'yes',eligibility:'yes',proof:'yes'}))
   }
   if(vet&&authority.startsWith('VETASSESS')){
    Object.assign(form,{vet_submission:'2026-01-15',degree:'Bachelor',field:'related'})
    if(x.name==='Marketing Specialist')opts.decisions=parsed.employment.jobs.map((v,i)=>({relevant:'yes',vetEligible:'yes',proof:'yes',vetPosition:String(i+1)}))
   }
   if(practice&&authority==='PodBA'){
    Object.assign(form,{gate_PodBA_recency:'hours',gate_PodBA_reference:'2026-01-01'})
    opts.decisions=[{practiceProof:'yes'}]
   }
   if(law&&authority.startsWith('Legal')){
    Object.assign(form,{gate_Legal_prep:'foreign',gate_Legal_plt:'foreign',gate_Legal_application:'2026-06-01'})
    if(x.name==='Solicitor')opts.plt={route:'course',level:'yes',proof:'yes',supervision:'yes',independent:'yes',...Object.fromEntries([11,12,13,14,18,20,22,23,24,26].map(i=>['c'+i,'yes']))}
   }
   if(trade&&authority.startsWith('TRA')){
    Object.assign(form,{traPath:'msa',gate_TRA_visa:'ordinary',gate_TRA_passport:'other',gate_TRA_submission:'2026-01-16'})
    if(x.name==='Chef')opts.decisions=parsed.employment.jobs.map(()=>({relevant:'yes',proof:'yes',region:'au',msaType:'employee',msaSource:'yes',msaPay:'yes',msaDocs:{auEmployee:{period:{tax:true,slips:3}}}}))
   }
   if(medical&&authority==='MedBA'){
    Object.assign(form,{gate_MedBA_recency:'hours',gate_MedBA_reference:'2025-09-30',gate_MedBA_weekStart:'1',gate_MedBA_resuming:'none',gate_MedBA_changeScope:'same'})
    if(x.name==='General Practitioner')opts.decisions=[{practiceProof:'yes'}]
   }
   if(nursing&&authority==='ANMAC'){
    Object.assign(form,{nurse:'local',gate_ANMAC_modifiedDate:'2026-04-16',gate_ANMAC_claim:'au'})
    if(x.name==='Registered Nurse (Aged Care)')opts.decisions=parsed.employment.jobs.map(()=>({relevant:'yes',proof:'yes',letter:'yes'}))
   }
   if(ea&&authority==='Engineers Australia'){
    form.gate_Engineers_submission='2026-04-16'
    if(x.name==='Engineering Manager')opts.decisions=['engineer','manager'].map(eaRole=>({eaRole,eaExecutive:eaRole==='manager'?'yes':'',proof:'yes',relevant:'yes',eaType:'employee',eaDuties:5,eaRef:'yes',eaGov:'yes',eaPay:'yes',eaScope:'yes'}))
   }
   if(cwa&&authority==='Community Work Australia'){
    Object.assign(form,{gate_Community_submission:'2026-01-01',gate_Community_award:'2019-12-31'})
    if(x.codes['2013']==='411716'){
     Object.assign(form,{cwaType:'recognised',gate_Community_placement:'yes',gate_Community_equivalent:'yes'})
     opts.decisions=[{proof:'yes',relevant:'yes',cwaRole:'direct',cwaDoc:'letter',cwaLevel:'yes'}]
    }
   }
   if(iml&&authority==='IML'){
    Object.assign(form,{imlDegree:'yes',gate_IML_submission:'2026-01-01'})
    if(x.codes['2013']==='133612'){
     opts.decisions=['prior','target'].map(imlType=>({imlType,base:38,imlCurrency:imlType==='prior'?'no':'yes',imlStatus:'employee',imlStaff:100,imlDirect:5,imlLevel:'yes',imlCountry:'other',imlLetter:'signed',imlStatement:'yes',imlChart:'yes',imlDuties:'yes',relevant:'yes',proof:'yes'}))
    }
   }
   if(teacher&&authority==='AITSL'){
    Object.assign(form,{gate_AITSL_ses:'yes',gate_AITSL_request:'2021-03-15',gate_AITSL_age:'yes',gate_AITSL_statement:'yes',gate_AITSL_supervised:'yes'})
    opts.decisions=[{current:true,region:'au',relevant:'yes',proof:'yes',registeredSchool:'yes',qualifiedDate:'yes',employerLetter:'yes',teachingCode:'241213',letterDate:'2020-03-14'}]
   }
   const acct=accounting&&['CPAA','CAANZ','IPA'].includes(authority)
   const prefix='gate_'+authority+'_'
   if(acct){
    Object.assign(form,{[prefix+'scope']:'work',[prefix+'submission']:'2024-03-15',[prefix+'award']:'yes'})
    if(x.name==='Taxation Accountant')opts.decisions=[{accountType:'employee',accountRef:'employer',accountSigner:'yes',originalDuties:'yes',accountDocs:'yes',slips:3,placement:'no',continuous:'yes',market:'yes',proof:'yes',relevant:'yes'}]
   }
   const analysis=analyse(x,form,parsed,opts)
   if(credit&&authority.startsWith('ACS')){
    const s=analysis.education.summaries[0],target=x.name==='Software Engineer'
    assert.equal(s.review.difference,0)
    assert.equal(s.review.identified,target?6:0)
    assert.equal(s.units,4)
    assert.equal(s.total,24)
    assert.equal(analysis.education.rows[1].status,'excluded')
    const fields=recommendInputs(analysis,form)
    assert.equal(fields.gate_ACS_ratio,target?75:undefined)
    assert.equal(fields.gate_ACS_related,target?100:undefined)
   }
   if(cwa&&authority==='Community Work Australia'){
    const target=x.codes['2013']==='411716'
    assert.equal(analysis.cwa.totals.days,target?365:0)
    assert.equal(analysis.cwa.total,target?12:0)
    if(target)assert.deepEqual(recommendInputs(analysis,form),{gate_Community_award:'2019-12-31',gate_Community_youth:400,cwaNow:'recent',gate_Community_recent:8})
   }
   if(iml&&authority==='IML'){
    const target=x.codes['2013']==='133612'
    assert.equal(analysis.iml.totals.days,target?2557:0)
    assert.equal(analysis.iml.totals.role.reached,target?'2025-03-14':'')
    assert.deepEqual(recommendInputs(analysis,form),target?{imlWork:84,imlRole:24,imlRecent:24}:{})
   }
   if(teacher&&authority==='AITSL'){
    const primary=x.codes['2013']==='241213'
    assert.equal(analysis.teacher.service.au.days,primary?366:0)
    assert.equal(analysis.teacher.service.au.reached,primary?'2020-03-14':'')
    assert.equal(recommendInputs(analysis,form).practice,primary?45:undefined)
   }
   if(acct){
    const target=x.name==='Taxation Accountant'
    assert.equal(analysis.accounting.days,target?366:0)
    assert.equal(analysis.accounting.reached,target?'2024-03-14':'')
    assert.equal(recommendInputs(analysis,form)[prefix+'months'],target?12:undefined)
   }
   if(ea&&authority==='Engineers Australia'){
    const target=x.name==='Engineering Manager'
    assert.equal(analysis.engineering.rows.length,2)
    assert.equal(analysis.engineering.engineer,target?60:0)
    assert.equal(analysis.engineering.management,target?24:0)
    assert.equal(analysis.engineering.secondDay,target?'2024-06-15':'')
    assert.equal(recommendInputs(analysis,form).eaManager,target?24:undefined)
   }
   if(nursing&&authority==='ANMAC'){
    const target=x.name==='Registered Nurse (Aged Care)'
    assert.equal(analysis.nursing.rows.length,2)
    assert.deepEqual(analysis.nursing.recent,target?{months:3,hours:260}:{months:0,hours:0})
    assert.equal(recommendInputs(analysis,form).rnHours,target?260:undefined)
   }
   if(medical&&authority==='MedBA'){
    assert.equal(analysis.practice.rows.length,4)
    const hours=x.name==='General Practitioner'?152:0
    assert.deepEqual(analysis.practice.checks.map(c=>c.count),[hours,hours])
   }
   if(trade&&authority.startsWith('TRA')){
    const s=analysis.msa
    if(x.name==='Chef'){
     assert.equal(s.daily.total.days,1096)
     assert.equal(s.daily.total.met,'2026-01-15')
     assert.equal(s.daily.recent.met,interrupted?'2024-01-30':'2024-01-15')
     if(interrupted){
      assert.equal(s.daily.total.wholeOnly,35)
      assert.equal(s.daily.total.dependsOnPartial,true)
      assert.equal(recommendInputs(analysis,form).currency,35)
      assert.deepEqual(s.daily.total.calendar.filter(v=>v.partial).map(v=>v.fraction),[16/31,15/31])
     }
     assert.equal(recommendInputs(analysis,form).fte,36)
    }else assert.equal(s.daily.total.days,0)
   }
   if(law){
    if(x.name==='Solicitor'){
     assert.equal(analysis.admission.plt.ready,true)
     assert.deepEqual(analysis.admission.plt.counts.map(v=>v.count),[4,3,2,1])
     assert.deepEqual(analysis.admission.plt.checks.map(v=>v.actual),[900,450,105])
     assert.equal(analysis.admission.plt.evidence.logs.length,15)
    }else assert(!analysis.admission?.plt?.route)
   }
   if(practice&&authority==='PodBA'){
    assert.equal(analysis.entries.length,1)
    assert.deepEqual(analysis.practice.checks.map(v=>v.count),[150,450])
    assert.deepEqual(analysis.practice.rows.map(v=>v.hours),[100,120,8.25,171.75,150])
   }
   if(vet&&authority.startsWith('VETASSESS')){
    if(x.name==='Marketing Specialist'){
     assert.equal(analysis.vet.answers.work,12)
     assert.equal(analysis.vet.rows[0].date,'2022-01-15')
     assert.equal(analysis.vet.coverage.combined[0].hours,20)
    }else assert.equal(analysis.vet.coverage.combined.length,0)
   }
   if(vetLeave&&authority.startsWith('VETASSESS')){
    if(x.name==='Marketing Specialist'){
     if(vetEvidence){
      assert.deepEqual(analysis.entries.map(j=>j.vetDocs.issues),[[],[]])
      assert.deepEqual(analysis.entries.map(j=>j.vetDocs.details.length),[12,9])
      assert(run.report.includes('VETASSESS 第 2 段 · 符合（本人已核實） · 法定声明书解释'))
     }
     assert.equal(analysis.vet.answers.work,40)
     assert.equal(analysis.entries[0].vetBreaks.days,29)
     assert.deepEqual(analysis.vet.coverage.short,[{from:'2024-02-01',to:'2024-02-29',jobs:[2],hours:8}])
     assert.deepEqual(analysis.vet.coverage.sources,[{from:'2021-07-02',to:'2024-01-31',jobs:[1,2]},{from:'2024-03-01',to:'2024-12-31',jobs:[1,2]}])
    }else assert.equal(analysis.vet.coverage.combined.length,0)
   }
   if(mixed&&authority.startsWith('ACS')){
    assert(run.report.includes(leave?'合并后累计 39 个月':'合并后累计 41 个月'))
    if(leave)assert.deepEqual(analysis.entries.map(j=>j.acsBreaks.days),[30,30,29])
    assert.deepEqual(analysis.entries.map(j=>j.acsMixed.mode),['staff','self','freelance'])
    assert.deepEqual(analysis.entries.map(j=>j.acsMixed.issues),[[],[],[]])
    assert.equal(analysis.acsService.checked.days,leave?1220:1279)
    assert.equal(analysis.acsService.checked.months,leave?39:41)
   }
   if(acs&&x.name==='Software Engineer'){
    assert.equal(analysis.acsService.skill.first.date,'2016-01-31')
    assert.equal(analysis.acsService.skill.after.days,731)
   }
   if(award){
    const certificate=analyse(x,form,parsed,{asOf,choice:'1'})
    const unlinked=analyse(x,form,parsed,{asOf,choice:'2'})
    assert.equal(analysis.education.linked.exact,'2021-07-01')
    assert.deepEqual(analysis.studyLines,unlinked.studyLines)
    assert(!unlinked.education.linked)
    assert.equal(certificate.education.summaries[0].ratio,null)
    assert(!certificate.studyLines.some(v=>v.text.includes('CS101')))
    if(analysis.days){
     assert.equal(analysis.days.completion,'2021-07-01')
     assert(!unlinked.days.completion)
     assert(!recommendInputs(certificate,form).gate_ACS_ratio)
    }
    const inputs=recommendInputs(analysis,form)
    if(x.name==='Software Engineer')assert.equal(inputs.gate_ACS_ratio,100)
    if(study.includes('SIT40521')){
     const third=analyse(x,form,parsed,{asOf,choice:'3'})
     const rejected=analyse(x,form,parsed,{asOf,choice:'2',completionSource:'3'})
     assert(!rejected.education.linked)
     if(rejected.days)assert(!rejected.days.completion)
     assert(!analysis.awardCue)
     if(x.name==='Chef')assert.equal(third.awardCue?.code,'SIT40521')
     assert.equal(third.education.summaries[2].titleOnly,true)
     assert.deepEqual(third.studyLines.map(v=>v.text),['SIT40521 Certificate IV in Kitchen Management','Completion date: 2018-10-22'])
     return {analysis,inputs,certificate,unlinked,third,rejected}
    }
    return {analysis,inputs,certificate,unlinked}
   }
   if(program){
    const second=analyse(x,form,parsed,{...opts,choice:'2'})
    const inputs=recommendInputs(analysis,form)
    assert.deepEqual(analysis.education.summaries.map(s=>s.total),[12,24])
    for(const [r,first] of [[analysis,true],[second,false]]){
     assert.equal(r.education.selected,first?'1':'2')
     assert.equal(r.studyLines.at(-1).text,'Completion date: '+(first?'2021-07-01':'2023-12-31'))
     assert(!r.studyLines.some(v=>v.text.includes(first?'DS201':'CS101')))
     if(r.dataStudy)assert.equal(r.dataStudy.ds,first?'itMajor':'dsMajor')
     if(r.days)assert.equal(r.days.completion,first?'2021-07-01':'2023-12-31')
    }
    if(x.name==='Software Engineer')assert.equal(inputs.gate_ACS_ratio,100)
    return {analysis,inputs,second,secondInputs:recommendInputs(second,form)}
   }
   if(lawCertificate&&authority.startsWith('Legal')){
    const inputs=recommendInputs(analysis,form)
    const checked=evaluate(x,{...form,...inputs},evidence,analysis).find(r=>r.name===authority)
    assert.deepEqual(inputs,{gate_Legal_proof:'practice',gate_Legal_jurisdiction:'NSW',gate_Legal_issued:'2024-01-01',gate_Legal_expiry:'2024-12-31',gate_Legal_from:'2025-01-01',gate_Legal_until:'2025-12-31'})
    const cert=analysis.admission.certificates
    assert.deepEqual(cert.issues,[])
    assert.deepEqual(cert.rows.map(r=>[r.admitted,r.document,r.sources.map(v=>v.line)]),[['',1,[1,2,3,4]],['',2,[6,7,8,9]]])
    assert(!checked.issues.some(v=>v.includes('日期不一致')||v.includes('尚未生效')))
    for(const key of ['report','ledger'])for(const phrase of ['邀请日 2024-04-12 · 对照证明 1','目标日 2025-06-10 · 对照证明 2'])assert(run[key].includes(phrase))
    assert(run.report.includes('符合（本人已核實） · 已核实两份律师执业证书'))
    return {analysis,inputs,checked}
   }
   if(registration&&authority==='CMBA'){
    const inputs=recommendInputs(analysis,form)
    const checked=evaluate(x,{...form,...inputs},evidence,analysis).find(r=>r.name===authority)
    assert.deepEqual(inputs,{gate_CMBA_division:'acu',gate_CMBA_issued:'2024-01-01',gate_CMBA_expiry:'2024-12-31',gate_CMBA_from:'2025-01-01',gate_CMBA_until:'2025-12-31'})
    assert.deepEqual(analysis.registration.evidence.certificateIssues,[])
    assert.deepEqual(analysis.registration.evidence.rows.map(r=>[r.line,r.document]),[[1,1],[2,1],[3,1],[5,2],[6,2],[7,2]])
    assert.equal(checked.issues.some(v=>v.includes('注册分区与提名不一致')),x.name!=='Acupuncturist')
    assert(!checked.issues.some(v=>v.includes('日期不一致')||v.includes('尚未生效')))
    for(const key of ['report','ledger'])for(const phrase of ['邀请日 2024-04-12 · 对照第 1 份记录','目标日 2025-06-10 · 对照第 2 份记录'])assert(run[key].includes(phrase))
    assert(run.report.includes('符合（本人已核實） · 邀请日与目标日所用证明日期不同'))
    return {analysis,inputs,checked}
   }
   if(podPlacement&&authority==='PodBA'){
    const inputs=recommendInputs(analysis,form)
    const checked=evaluate(x,{...form,...inputs},evidence,analysis).find(r=>r.name===authority)
    assert.equal(inputs.gate_PodBA_clinical,'1000')
    assert.equal(inputs.gate_PodBA_award,'2021-07-01')
    assert.deepEqual(analysis.registration.evidence.issues,[])
    assert.deepEqual(analysis.registration.evidence.rows.filter(v=>v.key==='clinicalPeriod').map(v=>[v.line,v.from,v.to,v.value,v.duplicate]),[
     [2,'2020-01-01','2020-03-31','360.25',undefined],[3,'2020-04-01','2020-10-01','639.75',undefined],[4,'2020-01-01','2020-03-31','360.25',2]])
    assert(run.report.includes('临床实践 · 1000 小时 · 建议 1,000 小时'))
    for(const key of ['report','ledger'])assert(run[key].includes('与第 2 行重复，已去重合计 1000 小时'))
    return {analysis,inputs,checked}
   }
   if(medLeave&&authority==='MedBA'){
    const inputs=recommendInputs(analysis,form)
    const checked=evaluate(x,{...form,...inputs},evidence,analysis).find(r=>r.name===authority)
    if(x.name==='General Practitioner'){
     assert.equal(analysis.med.total,47)
     assert.deepEqual(analysis.med.parts,{medicine:10,surgery:10,emergency:8,other:19})
     assert.equal(analysis.med.rows[3].absence,36)
     assert.equal(inputs.gate_MedBA_supervision,47)
     assert(run.report.includes('监督执业第 4 段 · 剔除本岗位及全局休假共 36 天'))
     assert(run.ledger.includes('47 / 47 全职等值周 · 扣除休假 36 天'))
    }else assert.deepEqual(analysis.med.inputs,{})
    return {analysis,inputs,checked}
   }
   if(jrpLeave&&authority.startsWith('TRA')){
    const inputs=recommendInputs(analysis,form)
    const checked=evaluate(x,{...form,...inputs},evidence,analysis).find(r=>r.name===authority)
    assert.equal(analysis.entries[0].jrLeave,'带薪 2025-03-01 至 2025-03-28\n无薪 2025-05-01 至 2025-05-07')
    if(x.name==='Chef'){
     assert.equal(inputs.jrpMonths,11)
     assert.equal(inputs.gate_TRA_leave,5)
     assert.equal(analysis.jrp.six,'2025-07-07')
     assert.equal(analysis.jrp.twelve,'')
     assert.deepEqual(analysis.jrp.leave,{paid:28,unpaid:7,days:35,paused:7,allowed:28,weeks:5})
     assert(checked.details.some(d=>d.includes('SPR 符合（本人已核实）')))
     for(const k of ['ledger','report'])for(const label of ['休假共 35 个日历日','计划暂停 7 天','六个月参考日 2025-07-07','SPR 符合（本人已核实）'])assert(run[k].includes(label),label)
    }else assert.equal(inputs.jrpMonths,undefined)
    return {analysis,inputs,checked}
   }
   if(traLeave&&authority.startsWith('TRA')){
    const inputs=recommendInputs(analysis,form)
    const checked=evaluate(x,{...form,...inputs},evidence,analysis).find(r=>r.name===authority)
    const j=analysis.entries[0]
    assert.equal(j.tradeBreaks.days,29)
    assert.deepEqual(j.leaveRows.map(v=>[v.source,v.pay]),[[2,'unpaid'],[3,'unpaid']])
    if(x.name==='Chef'){
     assert.equal(inputs.fte,35)
     assert.equal(inputs.currency,35)
     assert.equal(analysis.msa.daily.total.days,1067)
     assert.deepEqual(analysis.msa.daily.total.spans.map(s=>[s.from,s.to]),[['2021-07-02','2024-01-31'],['2024-03-01','2024-07-01']])
     const line='MSA 第 1 段 · 所列不计薪期间合并后 29 天'
     assert(checked.details.some(s=>s.includes(line))&&run.report.includes(line))
     assert(run.ledger.includes('已核实累计 35 / 36 个月 · 近期 35 / 12 个月'))
    }else assert.equal(inputs.fte,undefined)
    return {analysis,inputs,checked}
   }
   if(vetRegion&&form.vaRegion){
    assert.deepEqual(run.raw,runs[0].raw)
    const inputs=recommendInputs(analysis,form)
    const checked=evaluate(x,{...form,...inputs},evidence,analysis).find(r=>r.name.startsWith('VETASSESS'))
    const expected=['vaAwardCopy','vaTranscript',...(vetSplit?['cqv1_Outcome','cqv2_Outcome','cqv2_Previous','cqv2_Bachelor']:['vaOutcome'])]
    assert.deepEqual(checked.materials.filter(m=>/^(va|cqv)/.test(m.key)).map(m=>[m.key,m.state]),expected.map(k=>[k,'yes']))
    if(vetSplit)for(const s of ['逐份 CQV 结果已由本人确认','学分来源 · 学历 #1','2008-09 · 适用学位认证报告','2021-07 · 适用学位在线验证报告']){
     assert(checked.details.some(d=>d.includes(s)))
     assert(run.report.includes(s))
    }
    for(const label of ['CQV 结果由本人确认','仍须机构核准']){
     assert(checked.details.some(s=>s.includes(label)))
     assert(run.report.includes(label))
    }
    return {analysis,inputs,checked}
   }
   return {analysis,inputs:recommendInputs(analysis,form)}
  })
  const code=(x.codes['2022']||x.codes['2013'])+'-'+(n+1)
  assert(batch.has(code),code)
  const value={details,review:batch.get(code)}
  if(i===0)records.push([ruleVersion,n+1,x.name,x.authorities.join(' / '),x.conflict||!x.authorities.length?'歷史或特殊紀錄':'一般初篩','逐欄一致',count(value)])
  else assert.deepEqual(value,reference[n],x.name+' '+i)
  return value
 })
 if(!i)reference=snapshot
 console.log(i+1,run.kind,run.report.length,'characters, raw evidence identical:',JSON.stringify(run.raw)===JSON.stringify(runs[0].raw))
}
assert.equal(records.length,715)
writeFileSync(join(root,'RewardSchool-'+name+'-714.csv'),'\ufeff'+records.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log('7 x 714 complete, including branch-specific rows and recommended fields')


if(lawCertificate||registration||podPlacement||medLeave||jrpLeave||traLeave||nursing||ea||accounting||teacher||iml||cwa||trade||credit||program||award||mixed||vetLeave){
 const columns=['版本','測試序號','格式','模型摘錄','草稿','欄位','職業匹配','工作明細','最終報告','報告字元','全清冊比對筆數']
 const table=[columns]
 for(const [idx,v] of runs.entries()){
  const row=['raw',...fields].map(k=>JSON.stringify(v[k])===JSON.stringify(runs[0][k])?'一致':'有差異')
  table.push([ruleVersion,idx+1,v.kind,...row,v.report.length,records.length-1])
 }
 writeFileSync(join(root,'RewardSchool-'+name+'-consistency.csv'),'\ufeff'+table.map(r=>r.join(',')).join('\r\n')+'\r\n')
}
