// node scripts/review-grants.mjs path/to/new.json [--apply]
import fs from 'node:fs'
import assert from 'node:assert/strict'
const file=new URL('../pr/grants.json',import.meta.url)
const current=JSON.parse(fs.readFileSync(file))
const incoming=JSON.parse(fs.readFileSync(process.argv[2]))
assert.match(incoming.url,/^https:\/\/www\.homeaffairs\.gov\.au\/foi\/files\/[\w./-]+\.pdf$/i)
assert.match(incoming.release,/^DA [0-9/]+$/)
assert(incoming.years.length>=current.years.length&&incoming.years.length<=12)
assert.deepEqual(incoming.years.slice(0,current.years.length),current.years)
incoming.years.forEach((year,i)=>assert.equal(year,(2020+i)+'–'+(21+i)))
// The annual import must not overwrite verified partial-year figures.
if(incoming.interim)assert.deepEqual(incoming.interim,current.interim)
incoming.interim=current.interim
// A PR-only update cannot replace the separately dated provisional release.
if(incoming.regional)assert.deepEqual(incoming.regional,current.regional)
incoming.regional=current.regional
const seen=new Set()
let changed=0,total=0
for(const [code,g] of Object.entries(incoming.grants)){
 assert.match(code,/^\d{6}$/)
 for(const [visa,r] of Object.entries(g)){
  assert(['189','190','186'].includes(visa))
  assert(Number.isSafeInteger(r.page)&&r.page>0)
  assert.equal(r.values.length,incoming.years.length)
  assert(r.values.every(n=>typeof n==='string'&&/^(?:<5|-|[0-9]+)$/.test(n)))
  const old=current.grants[code]?.[visa]
  if(old)assert.deepEqual(r.values.slice(0,current.years.length),old.values,code+' '+visa+' historical change needs separate review')
  if(!old||r.values.length!==old.values.length)changed++
  seen.add(code+visa)
  total++
 }
}
for(const [code,g] of Object.entries(current.grants))for(const visa of Object.keys(g))assert(seen.has(code+visa),'Missing '+code+' '+visa)
console.log(incoming.release,incoming.years.at(-1),total,'rows,',changed,'changes')
if(process.argv.includes('--apply')){
 assert(changed>0&&incoming.release!==current.release)
 fs.writeFileSync(file,JSON.stringify(incoming,null,1)+'\n')
}
