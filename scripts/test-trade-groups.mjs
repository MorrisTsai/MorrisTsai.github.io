import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {packages} from '../pr/tra-units.js'
import {selection,selectElectives} from '../pr/trade-groups.js'
import {localDraft} from '../pr/intake-transfer.js'
import {trainingEvidence} from '../pr/trade-evidence.js'
import {mask} from '../pr/mask.js'

const entries=(key,g)=>Object.entries(packages[key].units).filter(([,u])=>u.groups[g]).map(([id,v])=>({id,...v}))
const group=(key,...counts)=>counts.flatMap((n,i)=>entries(key,'ABC'[i]).slice(0,n))
const fixture=(key,id,trade)=>{
 const text=readFileSync(new URL('demo-trade-'+key+'.txt',import.meta.url),'utf8').trim()
 const {fields}=localDraft({normal:[mask(text)],categories:['study'],local:[]},true)
 return trainingEvidence({code:trade,options:[[id]]},fields.study).documents[0].packs[0]
}
const hair=fixture('hair','SHB30416','391111')
assert.equal(hair.core,21)
assert.equal(hair.total,28)
assert.deepEqual(hair.streams.map(s=>s.short),[0,0])
const plant=fixture('plant','AUR31220','321212')
assert.deepEqual(plant.streams.map(s=>s.need),[10,0,8])
assert.deepEqual(plant.streams.map(s=>s.localNeed),[12,12,12])
assert.deepEqual(plant.streams.map(s=>s.short),[18,18,18])
for(const id of ['AUR31220','AUR32126']){
 for(const [i,g] of [...'ABC'].entries()){
  const available=entries(id,g)
  const min=id==='AUR32126'?8:[13,9,11][i]
  assert.equal(selectElectives(id,available.slice(0,min-1))[i].need,1)
  assert.equal(selectElectives(id,available.slice(0,min))[i].need,0)
 }
}
for(const id of ['SIT30821','SIT30921','SIT31021','SIT31121','SIT40521','SIT40721','SIT40821','SHB30221','FBP30421','FBP30521']){
 const {total}=selection[id]
 const max=[...'ABC'].map(g=>Math.min(total,entries(id,g).length))
 for(let a=0;a<=max[0];a++)for(let b=0;b<=max[1];b++)for(let c=0;c<=max[2];c++){
  const [r]=selectElectives(id,group(id,a,b,c))
  const missing={
   SIT30821:Math.max(0,3-a-b),SIT30921:Math.max(0,6-a-b),SIT31021:Math.max(0,4-a-b),
   SIT31121:Math.max(0,4-a,6-a-b),SIT40521:Math.max(0,3-a),SIT40721:Math.max(0,3-a-b),
   SIT40821:Math.max(0,3-a,5-a-b-c),SHB30221:Math.max(1-a,0)+Math.max(3-b,0),
   FBP30421:Math.max(0,5-a-Math.min(b,1)-Math.min(c,2)),
   FBP30521:Math.max(0,2-a,4-a-Math.min(b,1)-Math.min(c,2))
  }[id]
  assert.equal(r.short,Math.max(missing,total-a-b-c),[id,a,b,c])
  assert.equal(r.need,missing,[id,a,b,c])
 }
}
// Test all subsets of five units shared between the two hair streams and
// general electives, plus four flexible units. The same code cannot be reused.
const shared=entries('SHB30416','C').slice(0,8).concat(entries('SHB30416','A').filter(v=>!v.groups.C))
for(let bits=0;bits<(1<<shared.length);bits++){
 const rows=shared.filter((v,i)=>bits&(1<<i))
 const streams=selectElectives('SHB30416',rows)
 for(const [i,g] of ['A','B'].entries()){
  const primary=rows.filter(v=>v.groups[g]).length
  const other=rows.filter(v=>v.groups.C&&!v.groups[g]).length
  assert.equal(streams[i].allocated,primary+Math.min(other,4))
  const used=streams[i].groups.flatMap(v=>v.units)
  assert.equal(new Set(used).size,used.length)
  assert.deepEqual(streams[i],selectElectives('SHB30416',[...rows].reverse())[i])
 }
}
for(const [id,p] of Object.entries(selection)){
 const available=Object.entries(packages[id].units).filter(([,v])=>!v.groups.core).map(([code,v])=>({id:code,...v}))
 for(const r of selectElectives(id,[])){
  const slots=p.replacement?4:r.groups.reduce((n,g)=>n+(g.free?g.count:0),0)
  assert.equal(r.localNeed,r.total-Math.min(p.external,slots),id)
 }
 for(const r of selectElectives(id,available))assert.equal(r.short,0,id)
}
console.log('TRA elective groups, shared codes, specialisations, external limits, core and elective shortages passed')

const pipes=fixture('plumbing','CPC32420','334111')
assert.equal(pipes.total,58)
assert.equal(pipes.core,43)
assert.equal(pipes.target,null)
assert.deepEqual(pipes.missing,['CPCCWHS2001'])
assert.deepEqual(pipes.streams.map(r=>[r.total,r.short,r.replaceable,r.localNeed]),[
 [15,0,0,0],[19,4,4,0],[30,15,4,11],[34,19,4,15]
])
const plumbingRows=entries('CPC32420','A').filter(r=>!r.groups.D).slice(0,8)
for(const n of [0,1,2,3,4,5,6,7,8]){
 const rows=plumbingRows.slice(0,n)
 const full=selectElectives('CPC32420',rows)
 for(const [i,t] of [15,19,30,34].entries()){
  assert.equal(full[i].short,t-n)
  assert.equal(full[i].localNeed,t-n-4)
 }
}
const stone=entries('CPC32320','A')
const path=(rows)=>selectElectives('CPC32320',rows)[0]
assert.equal(path(stone).need,0)
assert.equal(path(stone).short,1)
assert.equal(path(stone).localNeed,0)
assert.equal(path(stone.slice(1)).localNeed,1)
assert.equal(path([...stone.slice(1),...entries('CPC32320','general')]).short,1)
for (const [k,p] of Object.entries(packages))if(k.startsWith('CPC')){
 for(const [id,u] of Object.entries(p.units)){
  for(const code of u.requires||[])assert(p.units[code]||k==='CPC32720'&&code==='UEECD0007',k+' '+id+' '+code)
  if(u.source)assert(u.sourceRelease>=1)
 }
}
assert.deepEqual(packages.CPC30620.units.CPCCPD3021.requires,['CPCCWHS2001'])
assert.deepEqual(packages.CPC32420.units.CPCPMS3040.requires,['CPCPCM2043','CPCPCM2055','CPCPCM3021','CPCPWT3029'])
assert.equal(packages.CPC32720.units.UEERL0004.disputed,true)
assert.equal(packages.CPC32420.units.CPCPMS2021.disputed,true)
console.log('CPC plumbing options, replacement ceilings, stonemasonry pathways and prerequisite discrepancies passed')

const optical=fixture('optical','HLT47825','399913')
assert.equal(optical.total,12)
assert.equal(optical.placement.short,0.5)
const musical=fixture('musical','22704VIC','399515')
assert.equal(musical.total,19)
assert.equal(musical.core,9)
assert.equal(musical.streams[0].short,1)
assert.equal(musical.streams[0].groups[1].missing,1)
const documentFor=(id,lines)=>trainingEvidence({options:[[id]]},[id,...lines].join('\n')).documents[0]
const readPack=(id,...lines)=>documentFor(id,lines).packs[0]
const mixed=documentFor('22704VIC',['VU23989 C','22703VIC Certificate IV in Musical Instrument Making and Repair','VU23997 C'])
assert(mixed.ambiguous)
assert(documentFor('HLT47825',['Qualification code: HLT47815','HLTOPD007 C']).ambiguous)
assert.equal(readPack('HLT47825','Clinical direct client contact hours: 99.99').placement.short,0.01)
assert.deepEqual(mixed.packs,[])
assert.equal(documentFor('22703VIC',['VU23989 C']).packs.length,0)
for(const [id,hours,label] of [
 ['HLT47825',100,'Clinical direct client contact hours'],
 ['HLT65015',240,'Dental prosthetist clinical practice hours'],
 ['BSB50520',70,'Work placement hours'],
 ['ACM40818',120,'Work placement hours']]){
 const val=label+': '+hours
 assert.equal(readPack(id,val,val).placement.short,0)
 assert.equal(readPack(id,label+': '+(hours-1)).placement.short,1)
 assert.equal(readPack(id,'Work experience: '+hours).placement.short,null)
 assert.equal(readPack(id,val,label+': '+(hours-1)).placement.conflict,true)
 assert.equal(readPack(id,val+' planned').placement.short,null)
}
assert.deepEqual(readPack('AHC30824','UETDRMP005 C','TLILIC0005 C').missing,['HLTAID009'])
assert.deepEqual(readPack('AHC30824','UETDRMP005 C','HLTAID009 C','UETDREL006 C').missing,[])
assert.deepEqual(readPack('AHC30824','UETDRMP004 C','UETDREL006 C').missing,['UEECD0007 或 TLILIC0005'])
assert.equal(readPack('AHC30824','UETDRMP004 C','UEECD0007 C').total,1)
assert.equal(readPack('ICT30419','UETTDREL14A C').total,1)
assert.equal(readPack('MSF30322','MSFFDM4012 C','MSFFDM4014 C').total,2)
const allElectives=id=>Object.entries(packages[id].units).filter(([,u])=>!u.groups.core).map(([id,u])=>({id,...u}))
let specified=0
for(const [id,{paths}] of Object.entries(selection)){
 const available=allElectives(id)
 for(const [i,[name,...reqs]] of paths.entries()){
  for(const [keys,requiredCount,code] of reqs){
   if(!code)continue
   const choices=code.split('|')
   for(const c of choices)assert([...keys].some(k=>packages[id].units[c]?.groups[k]),[id,name,c])
   const omitted=available.filter(u=>!choices.includes(u.id))
   const incomplete=selectElectives(id,omitted)[i]
   assert.equal(incomplete.groups.find(g=>g.code===code).missing,requiredCount,[id,name,code])
   assert(incomplete.short>=1,[id,name,code])
   assert.deepEqual(incomplete,selectElectives(id,[...omitted].reverse())[i])
   specified++
  }
 }
}
const combined=allElectives('MSF30122').filter(v=>v.groups.A||v.groups.B)
assert.equal(combined.length,10)
assert.equal(selectElectives('MSF30122',combined)[3].need,0)
assert.equal(selectElectives('MSF30122',combined.slice(1))[3].need,1)
for(const [id,g,limit] of [['CPP30821','B',4],['CUA40425','C',3],['MSF30422','A',1],['MSF30322','H',2],['MSF30722','A',4],['ICT41219','A',1],['ICT30524','B',2],['ICT30524','G',2]]){
 const groupOnly=entries(id,g).filter(v=>Object.keys(v.groups).length===1)
 assert.equal(selectElectives(id,groupOnly)[0].allocated,limit,id)
}
console.log('Specialisation slots checked individually',specified,'including alternative units, mixed certificates, placement hours and shared group limits')


const shoes=fixture('footwear','MST30416','393114')
assert.equal(shoes.total,19)
assert.deepEqual(shoes.streams.map(s=>s.short),[0,1,3])
assert.deepEqual(shoes.examples.map(s=>s.short),[1,1,3])
assert.deepEqual(shoes.examples[0].held,['MEM19014'])
assert.deepEqual(shoes.missing,['MEM11011','MEM13015','MEM16006','MEM18001'])
assert.deepEqual(readPack('MST30222','MEM30033 C','MEM30031 C').examples[0].used,['MEM30031','MEM30033'])
assert.deepEqual(readPack('MST30222','MEM30033 C','MEM30031 NYC').examples[0].used,[])
assert.deepEqual(readPack('MST30519','MEM11010 C','MEM11011 C','MEM13015 C','MEM16006 C').examples[0].held,['MEM11010'])
assert.equal(selectElectives('MST50122',entries('MST50122','A'))[0].allocated,1)
for(const [id,g,cap] of [['MST30222','B',9],['MST30416','B',8],['MST30519','B',11],['MST31022','B',6],['MST40222','D',3],['MST50122','D',7]]){
 const pool=entries(id,g).filter(v=>Object.keys(v.groups).length===1)
 for (const s of selectElectives(id,pool))assert.equal(s.allocated,cap,id)
}
let examples=0
for(const id of Object.keys(packages).filter(k=>k.startsWith('MST'))){
 const {units}=packages[id],codes=Object.keys(units)
 for(const [k,v] of Object.entries(units)){
  assert(!v.groups.core||!v.requires)
  if(Object.keys(v.groups).length>1)for(const s of selectElectives(id,[{id:k,...v}]))assert.equal(s.allocated,1)
 }
 for(let i=0;i<40;i++){
  const passed=codes.filter((k,j)=>i===0||(j*13+i*7)%41>=i)
  const lines=passed.map(k=>k+' C')
  const p=readPack(id,...lines)
  assert.deepEqual(p.examples,readPack(id,...lines.reverse()).examples)
  for(const example of p.examples||[]){
   const picked=new Set(example.used)
   assert.equal(picked.size,example.used.length)
   assert.equal(picked.size+example.short,selection[id].total)
   for(const k of picked){
    assert(passed.includes(k))
    for(const r of units[k].requires||[])assert(picked.has(r)||units[r]?.groups.core&&passed.includes(r),k+' '+r)
   }
   examples++
  }
 }
}
console.log('Textile, footwear and fashion examples with prerequisites verified',examples)


const powerId='UEP30322'
const specialist=[...entries(powerId,'A'),...entries(powerId,'B')]
const normalPower=entries(powerId,'C').filter(u=>!u.groups.A&&!u.groups.B)
assert.equal(specialist.length,6)
let cases53=0
for(let mask=0;mask<64;mask++)for(let n=0;n<=17;n++){
 const chosen=specialist.filter((_,i)=>mask&(1<<i))
 const pool=[...chosen,...normalPower.slice(0,n)]
 const plans=selectElectives(powerId,pool)
 for(const [i,keys] of ['AB','A','B'].entries()){
  const path=plans[i]
  const fixed=chosen.filter(u=>[...keys].some(k=>u.groups[k])).length
  const available=pool.length-fixed
  assert.equal(path.total,16+keys.length*3)
  assert.equal(path.allocated,fixed+Math.min(16,available))
  assert.equal(path.localNeed,keys.length*3-fixed+Math.max(0,12-available))
  assert.equal(new Set(path.groups.flatMap(g=>g.units)).size,path.allocated)
  cases53++
 }
}
for(const id of ['UET30521','UET30821']){
 const unit='UETDRIS008'
 const required=packages[id].units[unit].requires
 const needs=(...extra)=>readPack(id,...[unit,...required,...extra].map(k=>k+' C')).rows.find(r=>r.id===unit).needs
 assert.equal(needs('UETDRDU013','UETDRIS012').length,1)
 assert.deepEqual(needs('UETDRDU013','UETDRDU015'),[])
 assert.deepEqual(needs('UETDRIS007','UETDRIS012'),[])
 for(const [key,v] of Object.entries(packages[id].units))for(const choices of v.alternatives||[]){
  const alternatives=choices.flat()
  for(let bits=0;bits<2**alternatives.length;bits++){
   const provided=alternatives.filter((_,j)=>bits&(1<<j))
   const p=readPack(id,...[key,...v.requires,...provided].map(k=>k+' C'))
   assert.equal(!p.rows.find(v=>v.id===key).needs.length,choices.some(path=>path.every(k=>provided.includes(k))))
   cases53++
  }
 }
}
assert.equal(selectElectives('UET30821',entries('UET30821','B'))[0].allocated,2)
assert.equal(selectElectives('UET30521',[])[0].localNeed,1)
console.log('Generation streams and electrical prerequisite combinations',cases53)


const airDemo=fixture('aircraft','MEA40718','323112')
assert.equal(airDemo.total,21)
assert.equal(airDemo.streams[0].short,1)
assert.deepEqual(airDemo.streams[0].conflicts,[['MEA304','MEA317']])
assert.deepEqual(airDemo.rows.filter(v=>v.disputed).map(v=>v.id),['MEA306','MEA317'])
assert.equal(readPack('MEA40718','MEA339 C','MEA317 C').rows[0].needs.length,0)
assert.deepEqual(readPack('MEA41322','MEM06003 C').missing,['MEM11011','MEM13015','MEM16006'])
assert.deepEqual(readPack('MEA40618','MEAAVI0053 C','MEAAVI0038 C','MEA296 C').rows[0].unitPending,['MEA261'])
let checked54=0
for(const id of ['MEA40618','MEA40718','MEA41322']){
 const u=packages[id].units
 const pool=allElectives(id)
 for(const a of pool)for(const c of a.excludes||[]){
  if(!u[c])continue
  assert.deepEqual(Object.keys(a.groups),Object.keys(u[c].groups))
  for(const s of selectElectives(id,[a,{id:c,...u[c]}]))assert(s.allocated<=1)
  checked54++
 }
 // Independent enumeration over each small transcript, including asymmetric exclusions.
 let seed=7303
 for(let i=0;i<60;i++){
  const candidates=pool.filter(v=>id==='MEA41322'||v.groups.A)
  const chosen=[]
  while(chosen.length<9){
   seed=(seed*16807)%2147483647
   chosen.push(...candidates.splice(seed%candidates.length,1))
  }
  let best=0
  for(let bits=0;bits<512;bits++){
   const pick=chosen.filter((_,j)=>bits&(1<<j))
   const keys=pick.map(v=>v.id)
   if(pick.some(v=>v.excludes?.some(c=>keys.includes(c))))continue
   const cap=id==='MEA41322'?(keys.includes('MEAMEC0054')||keys.includes('MEASTR0002')?5:4):13
   best=Math.max(best,Math.min(cap,pick.length))
  }
  const out=selectElectives(id,chosen)
  assert.equal(out[0].allocated,best,id)
  assert.deepEqual(out,selectElectives(id,[...chosen].reverse()))
  checked54++
 }
}
assert.equal(selectElectives('MEA40718',entries('MEA40718','C'))[1].allocated,3)
assert.equal(selectElectives('MEA40618',entries('MEA40618','C'))[1].allocated,3)
for(let bits=0;bits<16;bits++){
 const pool=entries('PMB40121','A').filter((_,i)=>bits&(1<<i))
 for(const s of selectElectives('PMB40121',pool)){
  assert.equal(s.allocated,Number(!!(bits&5))+Number(!!(bits&10)))
  checked54++
 }
}
assert.deepEqual(readPack('PMB40121','MEM30033A C').missing,['MEM30031A'])
assert.deepEqual(readPack('PMB40121','MEM09003 C').missing,['MEM09002','MEM12023','MEM12024','MEM13015','MEM16006'])
assert.deepEqual(readPack('PMA30120','MSMPER205 C').missing,['MSMPER200'])
assert.deepEqual(readPack('PMA30120','MSMPER300 C').missing,['MSMWHS201'])
for(const c of ['PMAOPS221','PMAOPS324'])assert.deepEqual(readPack('PMA30120','PMAOPS222 C',c+' C').missing,[])
for(const [i,g] of [...'ABCDEFG'].entries()){
 const pool=[...entries('PMA30120',g),...entries('PMA30120','H')]
 const target=selectElectives('PMA30120',pool)[i+1]
 assert.equal(target.need,0)
 for(const r of entries('PMA30120','H'))assert.equal(selectElectives('PMA30120',pool.filter(v=>v.id!==r.id))[i+1].need,1)
}
assert.equal(selectElectives('AMP30815',entries('AMP30815','D'))[0].allocated,4)
assert.equal(selectElectives('AMP30815',group('AMP30815',3,9,3))[0].allocated,5)
console.log('Aircraft exclusion pairs, independent optimisation, polymer, plant and meat choices',checked54)

