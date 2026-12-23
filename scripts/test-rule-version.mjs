import {verifyEvidence,verifyCatalog} from '../pr/engine.js'
import evidence from '../pr/evidence.json' with {type:'json'}
import catalog from '../pr/catalog.json' with {type:'json'}
// Catch accidental changes under an existing rules release, independent of line endings.
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {ruleVersion} from '../pr/rules.js'
import assert from 'node:assert/strict'
const files=['grants.json','board-registration.js','board-data.js','board-topics.js','osteopathy.js','osteo-records.js','osteo-awards.js','chiro.js','chiro-data.js','survey.js','survey-data.js','quantity.js','quantity-data.js','physio.js','physio-data.js','ahpra-exam.js','physics.js','aopa.js','aopa-data.js','occupational.js','ot-programs.js','speech.js','sources.js','dietetics.js','dietetics-data.js','english-report.js','veterinary.js','veterinary-data.js','architecture.js','architecture-data.js','nuclear.js','aviation.js','dental.js','dental-programs.js','pharmacy.js','pharmacy-programs.js','naati.js','imaging.js','imaging-programs.js','laboratory.js','aims-programs.js','psychology.js','childcare.js','nqf-programs.js','nqf-code.js','evidence-status.js','social-programs.js','social.js','community.js','career.js','submitted.js','recommendation-signals.js','management.js','optometry.js','practice.js','admission.js','law-certificates.js','law-plt.js','law-states.js','maritime.js','accounting.js','calendar-credit.js','job-ready-ui.js','job-ready.js','job-pay.js','offshore.js','msa.js','trade-days.js','medical.js','medical-recency.js','medical-service.js','med-rotation.js','teacher.js','engineering.js','record-check.js','ea-service.js','ea-subjects.js','transcript-table.js','scan-review.js','semantic.js','semantic-ui.js','entry-requirements.js','occupation-guide.js','role-cues.js','duty-cues.js','ea-english.js','cqv-ui.js','vet-region.js','vet-evidence.js','vet-service.js','vet-policy.js','vet-study.js','study-fields.js','trade-reference.js','vet-academic.js','anmac.js','anmac-window.js','anmac-exams.js','outlines.js','materials.js','acs-employment.js','acs-policy.js','acs-credits.js','acs-data.js','acs-days.js','review.js','report-audit.js','record-ui.js','report-copy.js','planner.js','credentials.js','trade.js','tra-programs.js','provisional.js','sid-list.js','sid.js','sid-work.js','trade-evidence.js','trade-weight.js','trade-plans.js','trade-groups.js','tra-units.js','tra-reference.js','training-codes.js','special-routes.js','structure.js','finder.js','background-import.js','background.js','intake.js','intake-transfer.js','pdf-lines.js','ocr.js','read-doc.js','draft.js','mask.js','course-ledger.js','work-ledger.js','employment-leave.js','topics.js','relevance.js','assessment-record.js','search.js','search-index.json','activities.js','discover.js','labels.json','rules.js','number-limits.js','assessment-dates.js','criteria.js','osap.js','engine.js','points.js','actions.js','nominations.js','catalog.json','evidence.json','states.json']
const manifest=new URL('./rule-versions.json',import.meta.url)
const versions=existsSync(manifest)?JSON.parse(readFileSync(manifest)):{}
const hash=f=>createHash('sha256').update(readFileSync(new URL('../pr/'+f,import.meta.url),'utf8').replaceAll('\r\n','\n')).digest('hex')
assert(await verifyCatalog(catalog),'Website catalog integrity check failed')
assert(await verifyEvidence(evidence),'Website assessment evidence integrity check failed')
assert(!await verifyEvidence({...evidence,pages:{}}),'Changed evidence must be rejected')
// Execute the browser's actual data-loading path against release files.
const originalFetch=globalThis.fetch
try{
 const requests=[]
 globalThis.fetch=async name=>{
  assert(['evidence.json','invitations.json','states.json'].includes(name))
  requests.push(name)
  return new Response(readFileSync(new URL('../pr/'+name,import.meta.url)))
 }
 const review=await import('../pr/review.js')
 await review.ready
 assert.deepEqual(requests.sort(),['evidence.json','invitations.json','states.json'])
}finally{globalThis.fetch=originalFetch}
const current=Object.fromEntries(files.map(f=>[f,hash(f)]))
if(process.argv.includes('--record')){
 assert(!versions[ruleVersion],'Increment the version and review changes before recording')
 versions[ruleVersion]=current
 writeFileSync(manifest,JSON.stringify(versions,null,2)+'\n')
}
assert.deepEqual(current,versions[ruleVersion],'Rule content changed. Review source and tests, then increment ruleVersion.')
console.log('Release verified',ruleVersion)
