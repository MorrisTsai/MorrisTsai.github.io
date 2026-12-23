import fs from 'node:fs'
import assert from 'node:assert/strict'
import c from '../pr/catalog.json' with {type:'json'}
const src=JSON.parse(fs.readFileSync(process.argv[2]))
const dst=new URL('../pr/invitations.json',import.meta.url)
const prev=JSON.parse(fs.readFileSync(dst))
const key=s=>s.toLowerCase().replace(' (nec)',' nec').replace(/\+$/,'').replace(/s? nec$/,' nec')
const catalog=new Map()
for(const x of c.occupations){
 const k=key(x.name)
 if(catalog.has(k))catalog.set(k,null)
 else catalog.set(k,x.name)
}
const result={}
for(const [day,rows] of Object.entries(src)){
 assert(/^\d{1,2} [A-Za-z]+ 20\d\d$/.test(day)&&Number.isFinite(Date.parse(day)))
 const names=result[day]={}
 for(const [name,scores] of Object.entries(rows)){
  const exact=c.occupations.find(x=>x.name===name)?.name||catalog.get(key(name))
  assert(exact&&!names[exact],day+' ambiguous name '+name)
  assert(Object.keys(scores).length)
  for(const [v,n] of Object.entries(scores))assert(['189','491F'].includes(v)&&Number.isInteger(n)&&n>=65&&n<=150)
  names[exact]=scores
 }
}
for(const [day,rows] of Object.entries(prev))for(const [name,scores] of Object.entries(rows)){
 const k=catalog.get(key(name))||name
 for(const [visa,n] of Object.entries(scores))assert.equal(result[day]?.[k]?.[visa],n,day+' '+name+' changed or missing')
}
console.log('Reviewed',Object.keys(result).length,'rounds',Object.values(result).flatMap(x=>Object.keys(x)).length,'entries',new Set(Object.values(result).flatMap(x=>Object.keys(x))).size,'occupations')
if(process.argv.includes('--apply'))fs.writeFileSync(dst,JSON.stringify(result,null,1)+'\n')
