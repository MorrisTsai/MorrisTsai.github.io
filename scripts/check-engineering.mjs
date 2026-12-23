import {sources} from '../pr/engineering.js'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const hashes=[
 '52DDD5D95FEF2D8D0A91E955CD364A1A724AB901E57E76B78A2E95BF22A9F528',
 '209E98CA44836E524A8547C6210E058A1602C90CD0C0787FA6E4FBC0C0368083',
 '05ED4C950E1189EF61465A06C2F21B6696D52297B92D8280055CFA06CD753240',
 '7E08BF38480AB55A34FA6707C67D812FEB4B3D7988CF31D246DC0B03C8883594',
 '5814755627C6860EFB410AE3BB4A83D6BE26316C7043074D96B6924287B9EB58',
 '74B0375AAB55B9D4254CB0690C47E6BBB0E5B228EF44A527E12BAF2A49F63A60'
]
const root=process.argv[2]
assert(root,'Specify --live or a validation directory')
assert.equal(hashes.length,sources.length)
for(const [i,url] of sources.entries()){
 const read=async url=>{
  const r=await fetch(url,{signal:AbortSignal.timeout(30000)})
  assert(r.ok,url+' '+r.status)
  return r
 }
 let bytes
 if(root==='--live'){
  const page=['prepare-your-migration-skills-assessment-application','occupational-category-description-and-competencies-entry-practice-engineering-manager','occupational-category-description-and-competencies-entry-practice-engineering-manager','summary-statement-professional-engineer','summary-statement-engineering-technologist','summary-statement-engineering-associate'][i]
  const html=await (await read('https://www.engineersaustralia.org.au/publications/'+page)).text()
  assert(html.includes(new URL(url).pathname),'EA publication link changed: '+page)
  bytes=Buffer.from(await (await read(url)).arrayBuffer())
 }else bytes=readFileSync(root+'/org/ea'+i+'.pdf')
 assert.equal(createHash('sha256').update(bytes).digest('hex').toUpperCase(),hashes[i],'Review source '+url)
}
console.log('EA · 6 official PDF versions verified',root==='--live'?'including publication links':'from snapshot')
