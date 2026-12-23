// Compare the public Home Affairs data request logs. New material needs
// review, never convert nomination approvals or lodged applications to grants.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const file=new URL('./grant-disclosures.json',import.meta.url)
const stats=JSON.parse(readFileSync(new URL('../pr/grants.json',import.meta.url)))
const sources=[stats.release,stats.interim.release]
const hash=text=>createHash('sha256').update(text).digest('hex')
const relevant=text=>/\b(?:186|189|190|491)\b/.test(text)&&/\bgrant(?:s|ed)?\b/i.test(text)&&/occupation|anzsco/i.test(text)
assert(relevant('189 and 190 primary applications granted by nominated ANZSCO'))
assert(!relevant('186 nomination approvals by occupation'))
assert(!relevant('482 granted by occupation'))
function snapshot(year,rows){
 assert(Array.isArray(rows)&&rows.length,'Missing data request log '+year)
 const items={}
 for(const row of rows){
  const id=row.Title?.trim()
  const html=row.FOIDescription||''
  const title=html.replace(/<[^>]*>|&#?\w+;/g,' ').replace(/\s+/g,' ').trim()
  if(!relevant(title))continue
  assert(/^DA \d{2}\/\d{2}\/\d{5}$/.test(id),JSON.stringify(id))
  const link=html.match(/href="([^"]+)"/i)?.[1]?.replace('&#58;',':')||''
  const key=year+' '+id+' '+hash(title+'\n'+link)
  items[key]=true
 }
 return Object.keys(items).sort()
}
const record=process.argv.includes('--record')
const live=record||process.argv.includes('--live')
const known=record?[]:JSON.parse(readFileSync(file))
let items=known
if(live){
 const annual={'DA 25/10/00483':'c58feff818da20822d4b6aebc6a20a22c537bffc860a6bcaa60a300a11f94ccf'}
 for(const [release,digest] of [[stats,annual[stats.release]],[stats.interim,stats.interim.sha256]]){
  assert.match(release.url,/^https:\/\/www\.homeaffairs\.gov\.au\/foi\/files\/data-request-\d{4}\/da-\d+-document-released\.pdf$/i)
  const response=await fetch(release.url,{signal:AbortSignal.timeout(60000)})
  assert(response.ok,release.release+' HTTP '+response.status)
  assert.equal(hash(new Uint8Array(await response.arrayBuffer())),digest,'Review official PDF '+release.release)
  console.log('Verified source PDF',release.release)
 }
 items=[]
 for(let year=2025;year<=Math.max(2026,new Date().getUTCFullYear());year++){
  const r=await fetch('https://www.homeaffairs.gov.au/_layouts/15/api/Data.aspx/GetListData',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({webUrl:'/',listName:'FOIDataRequest'+year}),signal:AbortSignal.timeout(30000)})
  assert(r.ok,'Home Affairs '+year+' HTTP '+r.status)
  const keys=snapshot(year,(await r.json()).d?.data)
  console.log(year,keys.length,'occupation grant disclosures')
  items.push(...keys)
 }
}
for(const id of sources)assert(items.some(x=>x.includes(' '+id+' ')),'Missing release '+id)
assert(items.length===new Set(items).size)
if(record)writeFileSync(file,JSON.stringify(items,null,2)+'\n')
else{
 const changes=[...items.filter(x=>!known.includes(x)),...known.filter(x=>!items.includes(x))]
 for(const key of changes)console.error('Check disclosure',key.slice(0,19),'https://www.homeaffairs.gov.au/foi/Pages/'+key.slice(0,4)+'-data-search.aspx')
 assert(!changes.length,'Review new, changed or removed grant disclosures before updating baseline')
}
console.log('Verified releases and '+items.length+' disclosure references')

