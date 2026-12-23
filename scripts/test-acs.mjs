import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {evaluate,rules} from '../pr/rules.js'
import {analyse,prepare,initialise,allResults,recommendInputs} from '../pr/assessment-record.js'
import {checkWindow,completionDate} from '../pr/acs-days.js'
import {sensitivity,acsFocus,acsLink} from '../pr/acs-policy.js'
const rows=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(rows,index,evidence)
const acs=rows.filter(x=>x.authorities.some(a=>a.startsWith('ACS')))
assert.equal(acs.length,35)
const authority=x=>x.authorities.find(a=>a.startsWith('ACS'))
const job=acs.find(x=>x.name==='Developer Programmer')
const study='Completion date: 2019-12-31'
const proof={proof:'yes',relevant:'yes',eligibility:'yes'}
const entry=(from,to,role=job.name,hours=20)=>from+' - '+to+' '+role+' paid '+hours+' hours per week'
const dates=entry('2020-01-01','2020-12-31')
const test=(work=dates,o={},p={},x=job)=>analyse(x,{authority:authority(x),acsPath:'post',post:'days',...p},prepare(study,work),{asOf:'2025-12',decisions:[proof],...o})
assert.equal(completionDate('Date of completion: 29 Feb 2024'),'2024-02-29')
assert.equal(completionDate('完成日期 2024年2月29日'),'2024-02-29')
assert.equal(completionDate('Completion date: 2023-02-29'),'')
assert.equal(completionDate('Completed on 02/04/2022'),'')
assert.equal(completionDate(study+'\nCompleted on 1 Jan 2022'),'')
assert.equal(completionDate('Awarded 15 June 2023'),'')
assert.equal(test().days.verified.total,366)
assert.equal(test().days.verified.met,'2020-12-30')
assert.equal(test().offsets[0].date,'2020-12')
assert.equal(test(entry('2020-01-01','2020-12-29')).days.verified.met,'')
assert.equal(test(entry('2020-01-01','2020-12-30')).days.verified.total,365)
assert.equal(test(entry('2020-01-01','2020-01-03')).days.verified.total,3)
assert.equal(test(entry('2020-01','2020-12')).days.verified.total,0)
assert.equal(test(entry('01/02/2020','04/03/2021')).days.estimate.total,0)
assert.equal(test(dates,{completed:'2020-01-01'}).days.verified.total,365)
assert.equal(test(dates,{adultDate:'2020-01-01'}).days.estimate.total,0)
assert.equal(test(dates,{adultDate:'2020-01-01'}).periods.checked,0)
assert.equal(test(dates,{decisions:[{...proof,eligibility:'no'}]}).days.estimate.total,0)
assert.equal(test(dates,{decisions:[{...proof,proof:'no'}]}).periods.total,0)
assert.equal(test(dates,{decisions:[{}]}).days.verified.total,0)
assert.equal(test(dates,{decisions:[{}]}).days.estimate.total,366)
assert.equal(test(dates,{}, {gate_ACS_submission:'2020-12-30'}).days.verified.total,364)
assert.equal(test(entry('2020-01-01','Present')).days.verified.total,0)
assert.equal(test(entry('2020-01-01','Present'),{decisions:[{...proof,current:true}],asOf:'2020-12'}).days.verified.total,366)
const overlap=[entry('2020-05-01','2020-12-31'),entry('2020-01-01','2020-07-01')].join('\n')
assert.deepEqual(test(overlap,{decisions:[proof,proof]}).days.verified,test().days.verified)
assert.equal(test(entry('2020-01-01','2020-12-31',job.name,19)).days.estimate.total,0)
assert.equal(test(dates,{}, {post:'py',gate_ACS_pyDate:'2022-03-09'}).offsets[0].date,'2022-03')
assert.equal(test(dates,{}, {post:'py',gate_ACS_pyDate:'2030-03-09'}).offsets[0].date,'')
assert.equal(recommendInputs(test(),{acsPath:'post',post:'days'}).gate_ACS_postDays,366)
assert.equal(checkWindow('2024-02-29','2026-02-28',2),'boundary')
assert.equal(checkWindow('2024-02-29','2026-03-01',2),'expired')
assert.equal(checkWindow('2025-02-01','2024-03-01',2),'future')
const bounds=sensitivity({total:96,computing:66,possible:30,specific:36,undecided:30,unknownUnclear:30})
assert.equal(bounds.lower,36/96);assert.equal(bounds.upper,1)
assert.equal(bounds.state,'取决于待核内容')
assert.equal(bounds.scenarios.find(x=>x.key==='au12').low,'主修')
assert.equal(sensitivity({total:100,computing:100,specific:64.999,possible:0}).state,'低于参考线')
for(const x of acs){
 const code=x.codes[2022]||x.codes[2013]
 assert(acsFocus[code],x.name)
 const group=rules(x,evidence).find(g=>g.a==='ACS')
 assert(group.links.includes(acsLink(code)))
 const evalCase=(path,fields,profile={})=>evaluate(x,{authority:authority(x),acsPath:path,degree:'Bachelor',field:'related',ict:'major',aus:'yes',...profile,...Object.fromEntries(Object.entries(fields).map(([k,v])=>['gate_ACS_'+k,String(v)]))},evidence)[0].issues.join('|')
 assert.match(evalCase('post',{postDays:364},{post:'days'}),/尚差 1天/)
 assert.doesNotMatch(evalCase('post',{postDays:365},{post:'days'}),/尚差 1天/)
 const rpl={submission:'2026-07-01',reports:'project',recent:'past',recentEnd:'2026-06-01',project1:'2025-03-01',project2:'2023-02-01',current1:'2026-01-01',current2:'2025-06-30'}
 assert.doesNotMatch(evalCase('rpl',rpl),/超过 [24] 年/)
 for(const k of ['recentEnd','project1','project2','current1','current2'])assert.match(evalCase('rpl',{...rpl,[k]:'2020-01-01'}),/超过 [24] 年/)
 if(group.fields.some(f=>f.key==='ds'))continue
 const pg={study:'pg',units:12,ratio:66,related:65,length:17,ictLength:11,duration:'months',ictTime:'months'}
 assert.match(evalCase('general',pg),/67%/)
 assert.match(evalCase('general',pg),/课程比例与/)
 assert.match(evalCase('general',pg),/尚差 1个月/)
 assert.doesNotMatch(evalCase('general',{...pg,study:'au12',length:18,ictLength:12,ratio:67}),/尚差 1个月|课程比例与/)
 assert.match(evalCase('general',{study:'short'}),/不足一年文凭/)
}
const results=[...allResults(prepare(study,dates),'2025-12')]
for(const [, [,branches]] of results)for(const branch of branches){
 assert(Array.isArray(branch.criteria))
 assert.equal(!!branch.days,branch.authority.startsWith('ACS'))
}
assert.equal(results.length,714)
console.log('ACS · 35 occupations, date windows, completion, 365 days, postgraduate thresholds, 714 batch schemas passed')
const transcript='Subject Credits Grade\nCS100 Studio 6 HD\nAB200 Business Law 6 P'
const outline='Unit code: CS100\nLearning outcomes: application development and programming\nPrerequisites: financial reporting\n===\n课程大纲 AB200\n商业法律'
const use=(notes,o={})=>analyse(job,{authority:'ACS'},prepare(transcript,'',notes),{asOf:'2026-10',...o}).education
assert.equal(use('').summaries[0].computing,0)
assert.equal(use(outline).summaries[0].computing,6)
assert.equal(use(outline).summaries[0].total,12)
assert.equal(use(outline).rows[0].outline.content.includes('financial'),false)
assert.equal(use(outline).rows[1].usedOutline,true)
assert.equal(use(outline,{courses:{0:{outline:'ignore'}}}).summaries[0].computing,0)
assert.equal(use(outline+'\nUnit code: CS100\nEconomics').rows[0].usedOutline,false)
assert.equal(use('Unit code: CS100\nDoes not cover programming').rows[0].ict,'unknown')
assert.equal(use('Course code: OTHER101\nProgramming').rows.length,2)
assert.equal(use('Course code: OTHER101\nProgramming').summaries[0].computing,0)
assert.equal(use('CS100 Unit outline: Computer Science').summaries[0].computing,6)
assert.equal(use('Unit code: CS100\nPrerequisites: Software Engineering\nCourse content: Ethics').summaries[0].computing,0)
console.log('Local outline attachment, conflicting versions, prerequisite isolation and negative evidence passed')

assert.equal(test(dates,{}, {gate_ACS_submission:'2020-12-30'}).periods.total,11)
assert.equal(test(dates,{}, {gate_ACS_submission:'2020-12-30'}).asOf,'2020-11')
import {mask} from '../pr/mask.js'
import {stabilise} from '../pr/structure.js'
const maskedJob=mask('Work experience\n'+dates)
assert.equal(stabilise(maskedJob,[maskedJob],[]).local,1)
assert.equal(test(maskedJob).days.verified.total,366)
assert.match(mask('2020-01 - 2020-12'),/2020-12/)
assert.match(mask('2020-13-01 - 2020-12-31'),/号码/)
assert.match(mask('+61 412 345 678'),/号码/)
assert.equal(mask('Student ID: 2020-01-01 - 2020-12-31'),'[个人信息]')
assert.equal(mask(maskedJob),maskedJob)
