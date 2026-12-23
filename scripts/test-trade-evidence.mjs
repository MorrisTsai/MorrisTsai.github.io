import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {initialise,prepare,analyse,recommendInputs} from '../pr/assessment-record.js'
import {ruleVersion,evaluate} from '../pr/rules.js'
import {trainingEvidence,sharedTrades} from '../pr/trade-evidence.js'
import {tradeAward,tradeRef} from '../pr/trade.js'
import {packages} from '../pr/tra-units.js'
import {documentBreak} from '../pr/course-ledger.js'
import {localDraft} from '../pr/intake-transfer.js'
import {mask} from '../pr/mask.js'
const all=catalog.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const jobs=all.filter(x=>x.authorities.some(a=>a.startsWith('TRA')))
assert.equal(jobs.length,138)
const byName=name=>jobs.find(x=>x.name===name)
const chef=byName('Chef'),cook=byName('Cook'),welder=byName('Welder (First Class)')
const profile={authority:'TRA',traPath:'msa',gate_TRA_visa:'ordinary',gate_TRA_passport:'other',gate_TRA_submission:'2026-01-01'}
const sha=v=>createHash('sha256').update(v).digest('hex')
const unitFiles=new Set()
const sizes={MEM31925:[115,300,637,33],MEM30219:[86,142,494,33],SIT30821:[49,49,50,20],SIT40521:[70,70,66,27]}
Object.assign(sizes,{'SIT30921':[46,46,43,10],'SIT31021':[36,36,26,15],'SIT31121':[43,43,40,17],'SIT40721':[55,55,38,26],'SIT40821':[62,62,51,23],'FBP30421':[24,24,3,9],'FBP30521':[31,31,4,15],'SHB30221':[24,24,0,8],'SHB30416':[37,42,0,21],'AUR30320':[89,89,4,21],'AUR30620':[91,91,5,20],'AUR30720':[80,80,6,17],'AUR30820':[54,54,0,23],'AUR31120':[74,74,3,22],'AUR31220':[114,147,3,9],'AUR32126':[70,78,13,17],'AUR32320':[53,53,0,12],'AUR32420':[41,41,0,18],'AUM30226':[53,53,0,11]})
Object.assign(sizes,{
 CPC20720:[26,26,20,13],CPC30216:[29,29,0,7],CPC30326:[60,60,46,27],
 CPC30620:[34,34,24,26],CPC30820:[23,23,14,14],CPC31020:[27,27,18,15],
 CPC31220:[46,46,34,22],CPC31320:[26,26,17,17],CPC31920:[46,46,30,18],
 CPC32320:[62,67,45,21],CPC32420:[97,103,115,43],CPC32620:[34,34,39,20],
 CPC32720:[48,48,47,26],CPC33020:[43,64,31,20]
})
Object.assign(sizes,{
 'ACM40818':[21,21,0,21],
 'AHC30722':[44,44,0,11],
 'AHC30824':[44,47,4,9],
 'AHC30921':[32,32,6,10],
 'AHC31124':[54,54,0,9],
 'AHC31324':[33,33,0,18],
 'AHC41325':[14,14,0,11],
 'BSB50520':[41,41,0,4],
 'CPP30821':[28,28,2,6],
 'CUA31020':[63,63,3,3],
 'CUA40425':[234,236,49,4],
 'CUA41225':[137,143,4,4],
 'FWP31021':[54,54,35,7],
 'FWP31121':[55,55,0,8],
 'HLT47825':[25,25,0,9],
 'HLT55118':[38,38,0,21],
 'HLT65015':[18,18,0,11],
 'ICP31220':[146,146,9,5],
 'ICP31320':[114,114,4,5],
 'ICP31420':[80,80,8,5],
 'ICT30419':[63,64,10,6],
 'ICT30524':[93,95,10,6],
 'ICT40120':[184,184,0,7],
 'ICT41219':[74,74,1,5],
 'MSF30122':[30,33,0,8],
 'MSF30322':[72,76,3,8],
 'MSF30422':[61,62,1,8],
 'MSF30518':[28,28,0,14],
 'MSF30722':[32,32,0,12],
 'MSF30822':[85,86,3,12],
 'RGR30518':[29,29,8,11],
 'RGR40221':[26,26,8,14],
 'SFL30115':[40,40,0,16],
 'TAE40122':[26,26,0,6],
 '22704VIC':[32,32,0,9]
})
Object.assign(sizes,{
 'UEE30125':[39,39,50,700],
 'UEE30225':[54,54,82,560],
 'UEE30425':[38,38,77,700],
 'UEE30820':[101,101,514,990],
 'UEE30920':[105,105,238,680],
 'UEE31225':[49,49,109,920],
 'UEE32225':[64,64,86,1070],
 'UEE40720':[127,127,323,720],
 'UEE41120':[25,25,106,360],
 'UEE42220':[59,62,133,1080],
 'UEE50520':[168,168,338,140],
 'UEE62220':[152,155,747,840]
})
Object.assign(sizes,{
 'MEM30619':[72,72,281,33],
 'MEM30719':[72,72,329,33],
 'MEM30819':[52,52,192,33],
 'MEM30919':[35,35,103,6],
 'MEM31019':[47,47,183,33],
 'MEM31519':[61,61,385,82],
 'MEM31719':[38,38,122,33],
 'MEM31822':[66,66,348,33],
 'MEM40119':[471,471,3394,33]
})
Object.assign(sizes,{"MST30222":[33,33,3,9],"MST30416":[30,30,15,5],"MST30519":[27,27,3,4],"MST31022":[46,46,2,6],"MST40222":[57,58,5,8],"MST50122":[94,95,10,9]})
Object.assign(sizes,{UEP30322:[110,116,31,9],UET30521:[32,32,79,17],UET30821:[36,36,189,18]})
Object.assign(sizes,{AMP30815:[69,69,18,37],PMA30120:[176,188,25,5],PMB40121:[119,152,27,1]})
Object.assign(sizes,{MEA40618:[62,66,119,12],MEA40718:[63,66,185,8],MEA41322:[27,27,53,14]})
const sourced=(name,digest)=>{
 if(process.argv[2])assert.equal(sha(readFileSync(process.argv[2]+'/org/TRA-'+name+'.pdf')),digest,name)
}
for(const [id,{units,release,sha256}] of Object.entries(packages)){
 sourced(id+'_'+release,sha256)
 const contents=Object.values(units)
 assert.deepEqual([contents.length,contents.flatMap(v=>Object.keys(v.groups)).length,contents.flatMap(v=>v.requires||[]).length,contents.reduce((s,v)=>s+(v.groups.core?v.points:0),0)],sizes[id])
 for(const [k,v] of Object.entries(units)){
  assert(!v.requires?.includes(k))
  if(!v.disputed)assert.equal(v.star,!!v.requires)
  if(v.source){unitFiles.add(k);sourced(k+(['UETDRDU023','MEAMEC0077','MEM24040','MEM24041'].includes(k)?'_Complete':'')+'_R'+(v.sourceRelease||1),v.source)}
 }
}
assert.equal(unitFiles.size,925)
const csv=['version,job,anzsco,option,qualification,shared,units']
const refs=new Set(),allIds=new Map()
for(const job of jobs)for(const [id,title] of tradeRef(job).options||[])allIds.set(id,title)
assert.deepEqual(Object.keys(packages).sort(),[...allIds.keys()].sort())
let coverage=0,unique=0,negative=0
for(const job of jobs){
 const ref=tradeRef(job),code=ref.code||Object.values(job.codes)[0]
 if(!ref.options?.length)csv.push([ruleVersion,JSON.stringify(job.name),code,'',ref.options?'no-current':'not-listed','',''].join(','))
 let active=false
 for(const [id,title] of allIds)if(!ref.options?.some(v=>v[0]===id)){
  assert.equal(tradeAward(job,id+' '+title),null)
  assert(!trainingEvidence(ref,id).documents[0]?.relevant.length)
  negative++
 }
 for(const [i,[id,title]] of (ref.options||[]).entries()){
  const plain=id+' '+title,split='Qualification code: '+id+'\nQualification name: '+title
  const cue=tradeAward(job,plain)
  assert.equal(cue?.choice,String(i+1),job.name+' '+id)
  assert.deepEqual(tradeAward(job,split),cue)
  assert.deepEqual(tradeAward(job,title+'\n'+id),cue)
  for(const bad of [id+'\n'+documentBreak+'\n'+title,plain+'\nCancelled',plain+'\nNYC','Not awarded '+plain,plain+'\n'+plain])assert.equal(tradeAward(job,bad),null,job.name+' '+bad)
  const packs=packages[id],count=Object.keys(packs?.units||{}).length
  csv.push([ruleVersion,JSON.stringify(job.name),code,i+1,id,sharedTrades(id).length,count].join(','))
  unique++
  if(!packs)continue
  active=true
  const old=split+'\nQualification release: R99\n'+Object.keys(packs.units)[0]+' C'
  assert.equal(tradeAward(job,old),null)
  assert.equal(trainingEvidence(ref,old).documents[0].packs.length,0)
  assert.equal(trainingEvidence(ref,old.replace('R99',packs.release)).documents[0].packs.length,1)
  assert.equal(trainingEvidence(ref,old.replace('Qualification release: R99','Unit release: R99')).documents[0].packs.length,1)
  const complete=[split,...Object.keys(packs.units).map(v=>v+' C')].join('\n')
  const run=()=>analyse(job,profile,prepare(complete),{asOf:'2025-12'})
  const r=run()
  assert.deepEqual(r,run())
  assert.deepEqual(r,run())
  const pack=r.training.documents[0].packs[0]
  assert.equal(pack.rows.length,count)
  assert.equal(pack.core,pack.required)
  assert.deepEqual(pack.coreMissing,[])
  if(pack.weight)assert.equal(pack.weight.short,0,id)
  for(const stream of pack.streams){
   assert.equal(stream.need,0)
   assert.equal(stream.short,0)
   if(!pack.mem){
    const used=stream.groups.flatMap(v=>v.units)
    assert.equal(used.length,new Set(used).size)
    assert.equal(used.length,stream.total)
    for(const g of stream.groups)for(const k of g.units)assert(g.keys==='*'||[...g.keys].some(key=>packs.units[k].groups[key]))
   }
  }
  for(const [unit,value] of Object.entries(packs.units)){
   const one=trainingEvidence(ref,id+'\n'+unit+' C\n'+unit+' C').documents[0].packs[0]
   assert.equal(one.total,id==='AHC30824'&&value.groups.G?0:value.points)
   assert.equal(one.rows[0].hits.length,2)
   assert.deepEqual(one.missing,[...new Set([...(value.requires||[]),...(value.oneOf?[value.oneOf.join(' 或 ')]:[]),...(value.alternatives||[]).map(g=>g.map(p=>p.join(' + ')).join(' 或 '))])])
   const conflict=trainingEvidence(ref,id+'\n'+unit+' C\n'+unit+' Not yet competent').documents[0].packs[0]
   assert.equal(conflict.total,0)
   assert.equal(conflict.rows[0].status,'conflict')
   refs.add(id+'-'+unit)
  }
 }
 if(active)coverage++
}
assert.deepEqual(jobs.filter(job=>!tradeRef(job).options).map(job=>Object.values(job.codes)[0]).sort(),['334117','394112','394113','399914'])
assert.deepEqual(jobs.filter(job=>tradeRef(job).options?.length===0).map(job=>tradeRef(job).code).sort(),['334112','399999'])
assert.equal(coverage,132)
assert.equal(refs.size,7024)
const raw=k=>mask(readFileSync(new URL('demo-trade-'+k+'.txt',import.meta.url),'utf8').trim())
const local=k=>localDraft({normal:[raw(k)],categories:['study'],local:[]},true).fields.study
const report=(job,text)=>analyse(job,profile,prepare(text),{asOf:'2025-12'})
const kitchen=report(chef,local('kitchen')),sit=kitchen.training.documents[0].packs[0]
assert.equal(sit.total,33)
assert.equal(sit.core,27)
assert.deepEqual(sit.missing,[])
assert.equal(sit.streams[0].need,0)
assert.equal(recommendInputs(kitchen,profile).gate_TRA_course,'1')
assert.equal(trainingEvidence(tradeRef(cook),local('kitchen'),'3').mismatch,true)
assert(evaluate(cook,{...profile,gate_TRA_course:'3',study:local('kitchen')},evidence)[0].issues.some(v=>v.includes('SIT30821')))
const broken=report(chef,local('kitchen').replace('SITXFSA005 Competent','SITXFSA005 Fail'))
assert.deepEqual(broken.training.documents[0].packs[0].coreMissing,['SITXFSA005'])
assert(broken.training.documents[0].packs[0].missing.includes('SITXFSA005'))
assert.equal(broken.awardCue,null)
const weld=report(welder,local('welding')).training.documents[0].packs[0]
assert.equal(weld.total,8)
assert.equal(weld.streams.find(r=>r.focus).main,4)
assert.equal(weld.streams.find(r=>r.focus).other,0)
assert.deepEqual(weld.missing,['MEM13015','MEM18001','MEM12023'])
assert.equal(weld.rows.find(v=>v.id==='MEM13015').status,'conflict')
const both=local('kitchen')+'\nSIT30821\nSITHCCC025 C'
assert(trainingEvidence(tradeRef(cook),both).documents[0].ambiguous)
assert.equal(trainingEvidence(tradeRef(cook),both).documents[0].packs.length,0)
const separate=trainingEvidence(tradeRef(cook),both.replace('\nSIT30821','\n'+documentBreak+'\nSIT30821'))
assert.deepEqual(separate.documents.map(d=>d.packs[0].total),[33,1])
if(process.argv[2])writeFileSync(process.argv[2]+'/RewardSchool-TRA-units.csv',csv.join('\n')+'\n')
console.log({jobs:jobs.length,options:unique,negative,coverage,units:refs.size,files:unitFiles.size+Object.keys(packages).length})
