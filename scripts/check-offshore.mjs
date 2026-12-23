import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {osapCountries,standards,offshoreGuide} from '../pr/offshore.js'
import {osap} from '../pr/osap.js'
const source=process.argv[2]
if(!source)throw Error('Specify snapshot directory or --live')
async function read(name,url){
 if(source!=='--live')return readFileSync(source+'/org/'+name)
 const response=await fetch(url,{signal:AbortSignal.timeout(30000)})
 if(!response.ok)throw Error(url+' HTTP '+response.status)
 return Buffer.from(await response.arrayBuffer())
}
for(const [file,url,hash] of [
 ['osap-647.pdf',offshoreGuide,'b1eae8bd3a8f9d75def072a54785e5dd2eb77a88326ccb2e745317f5be5b296f'],
 ['tra-812.pdf',standards,'e71905aef8d06580ba6cf74c6f14780f4722000515384b50468d5ec7d040280d']
])assert.equal(createHash('sha256').update(await read(file,url)).digest('hex'),hash,'Review updated source '+url)
const html=(await read('osap-countries.html',osapCountries)).toString()
const result={}
for(const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
 const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>m[1].replace(/<[^>]*>/g,' ').replace(/&nbsp;|\s+/g,' ').trim())
 const code=cells[0]?.match(/\[(\d{6})\]/)?.[1]
 if(!code)continue
 assert(!Object.hasOwn(result,code))
 if(cells[0].includes('*')){
  assert.match(cells[1],/all countries/i)
  for(const v of ['482','485'])assert(cells[1].includes(v),code+' visa exception '+v)
  result[code]='*'
 }else result[code]=cells[1].split(',').map(v=>v.trim()).sort()
}
assert.deepEqual(result,Object.fromEntries(Object.entries(osap).map(([k,v])=>[k,v==='*'?v:[...v].sort()])))
console.log('TRA OSAP · source PDFs and all '+Object.keys(result).length+' trade codes, licensed exceptions and passport lists verified')
