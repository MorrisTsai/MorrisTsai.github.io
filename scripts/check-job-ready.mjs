import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {jrpGuide,jrpFaq} from '../pr/job-ready.js'
const source=process.argv[2]
if(!source)throw Error('Pass local validation directory or --live')
async function read(name,url){
 if(source!=='--live')return readFileSync(source+'/org/'+name)
 const response=await fetch(url,{signal:AbortSignal.timeout(30000)})
 if(!response.ok)throw Error(url+' HTTP '+response.status)
 return Buffer.from(await response.arrayBuffer())
}
const base=new URL(jrpGuide).origin
const page=async(name,url)=>(await read(name+'.html',url)).toString().replace(/<[^>]*>|&nbsp;/gi,' ').replace(/\s+/g,' ')
const index=(await read('jrp-current.html',base+'/programs-job-ready-program/guidelines')).toString()
assert(index.includes(new URL(jrpGuide).pathname),'Review JRP guide version')
assert.equal(createHash('sha256').update(await read('jrp-729.pdf',jrpGuide)).digest('hex'),'16bf41d220e6d0b93d5cf5df0bf26eb464b06ac5bc0ee1219e04e778f5cac0ff','JRP guidelines changed')
const faq=await page('job-ready-program-faqs',jrpFaq)
assert.match(faq,/cannot exceed five employers and at least 6 months of full-time equivalent paid employment must be completed with one employer/i)
assert.match(faq,/three months of unbroken paid employment/i)
assert.match(faq,/cannot have been used for a PSA assessment/i)
const jrwa=await page('job-ready-workplace-assessment',base+'/programs-job-ready-program/job-ready-workplace-assessment')
assert.match(jrwa,/one \(1\) month employment with your employer after the date you registered your employer online/i)
const jre=await page('job-ready-employment',base+'/programs-job-ready-program/job-ready-employment')
assert.match(jre,/worked with an employer for more than six months or you are ending your employment/i)
console.log('TRA JRP · November 2026 current PDF, prior employment, employer limit, SPR and JRWA rules checked')
