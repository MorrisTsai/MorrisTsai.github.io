import {msaGuide} from '../pr/msa.js'
import {checkVetPaths} from './check-vet-paths.mjs'
// Read-only comparison. Supply the directory containing sol.html and vetc/ or --live.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {guide} from '../pr/trade.js'
import {training} from '../pr/special-routes.js'
import {list,vet} from '../pr/sources.js'
const input=process.argv[2]
if(!input)throw Error('Specify a local snapshot directory or --live')
const catalog=JSON.parse(fs.readFileSync(new URL('../pr/catalog.json',import.meta.url)))
const digest=s=>createHash('sha256').update(s).digest('hex')
async function read(path,url){
 if(input!=='--live')return fs.readFileSync(input+'/'+path,'utf8')
 const r=await fetch(url,{signal:AbortSignal.timeout(35000)})
 if(!r.ok)throw Error(url+' HTTP '+r.status)
 return r.text()
}
const sol=(await read('sol.html',list)).replaceAll('&quot;','"')
const rows=JSON.parse(sol.slice(sol.indexOf('[{"occupation"'),sol.indexOf('}]"',sol.lastIndexOf('{"occupation"'))+2))
if(digest(JSON.stringify(rows))!=='6a8856f945a97885cba6e0c539b746873534bd8ddc3a0c423153130dd19b451d'){
 console.error('Review occupation list',list,rows.length)
 process.exitCode=1
}
for(const [i,row] of rows.entries()){
 const current=catalog.occupations[i]
 if(!current||row.occupation!==current.name||row.visas.includes('407')!==training(current)){
  console.error('Review training record',row.occupation)
  process.exitCode=1
 }
}
try{
 const pdf=input==='--live'?await (async()=>{
  const response=await fetch(guide,{signal:AbortSignal.timeout(35000)})
  if(!response.ok)throw Error('HTTP '+response.status)
  return new Uint8Array(await response.arrayBuffer())
 })():fs.readFileSync(input+'/tra-qualifications.pdf')
 const expected=fs.readFileSync(new URL('../pr/tra-reference.js',import.meta.url),'utf8').match(/[0-9a-f]{64}/)?.[0]
 if(digest(pdf)!==expected)throw Error('Source changed')
 console.log('TRA qualification PDF and 407 snapshot checked')
}catch(error){console.error('Review TRA guide',guide,error.message);process.exitCode=1}
try{
 const pdf=input==='--live'?await (async()=>{
  const response=await fetch(msaGuide,{signal:AbortSignal.timeout(35000)})
  if(!response.ok)throw Error('HTTP '+response.status)
  return new Uint8Array(await response.arrayBuffer())
 })():fs.readFileSync(input+'/org/msa-519.pdf')
 if(digest(pdf)!=='3319be8d63a809f7296a74adb6e49ee5488672b4cf38712d60d37891c263ca71')throw Error('Source changed')
 console.log('TRA MSA July 2026 PDF checked')
}catch(error){console.error('Review MSA guide',msaGuide,error.message);process.exitCode=1}
const pages=catalog.occupations.flatMap(x=>x.pages)
let checked=0,errors=0,paths=0
for(const page of pages){
 const {slug,hash}=page
 if(!/^[a-z0-9-]+$/.test(slug))throw Error('Invalid slug')
 try{
  const raw=await read('vetc/'+slug+'.html',vet+slug)
  const s=raw.replace(/<[^>]+>|&nbsp;|\u200b/g,' ').replace(/\s+/g,' ').trim()
  if(digest(s)!==hash){console.error('Review page',vet+slug);process.exitCode=1}
  paths+=checkVetPaths(page,s)
  checked++
 }catch(err){
  console.error(vet+slug,err.message)
  process.exitCode=1
  if(++errors>=5)throw Error('Too many failed requests')
 }
 if(input==='--live')await new Promise(resolve=>setTimeout(resolve,750))
}
console.log('Compared',rows.length,'occupation list rows and',checked,'VETASSESS pages and',paths,'individual pathways')
