// Refresh both sources before building. Stage output outside the public website.
import fs from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const exec=promisify(execFile)
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const tmp=fs.mkdtempSync(join(tmpdir(),'pr-fetch-'))
async function fetchFile(url,f){
 await exec('curl',['-fsSL','--max-time','35','--retry','2',url,'-o',tmp+'/'+f],{windowsHide:true})
 return fs.readFileSync(tmp+'/'+f,'utf8')
}
await fetchFile('https://immi.homeaffairs.gov.au/visas/working-in-australia/skill-occupation-list','sol.html')
const xml=await fetchFile('https://www.vetassess.com.au/default/sitemap.xml','vet-full.xml')
const urls=[...new Set([...xml.matchAll(/<loc>(https:\/\/www\.vetassess\.com\.au\/check-my-occupation\/professional-occupations\/[a-z0-9-]+)<\/loc>/gi)].map(m=>m[1]))]
if(urls.length<360)throw Error('Incomplete sitemap')
fs.mkdirSync(tmp+'/vetc')
async function worker(){
 while(urls.length){
  const url=urls.shift()
  await fetchFile(url,'vetc/'+url.split('/').pop()+'.html')
  await new Promise(resolve=>setTimeout(resolve,500))
 }
}
await Promise.all([worker(),worker(),worker()])
process.env.PR_INPUT=tmp
await import('./build-pr-candidate.mjs')
console.log('Review catalog-review.json against pr/catalog.json. Sources and candidate in',tmp)
