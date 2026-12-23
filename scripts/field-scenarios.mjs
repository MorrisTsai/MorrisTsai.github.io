import {activeField} from '../pr/rules.js'
const active=(f,p)=>activeField(f.key,p)&&(!f.when||f.when(p))
export function witness(f,group){
 const byKey=new Map(group.fields.map(q=>[q.key,q]))
 const seed=group.a?{authority:group.name}:{}
 const seen=new Set()
 function search(p){
  const id=JSON.stringify(Object.entries(p).sort())
  if(seen.has(id)||seen.size>=3000)return
  seen.add(id)
  const reads=new Set()
  const tracked=new Proxy(p,{get(o,k){if(typeof k==='string'&&!(k in o))reads.add(k);return o[k]}})
  if(active(f,tracked)&&Object.keys(p).every(k=>!byKey.has(k)||active(byKey.get(k),tracked)))return p
  for(const key of reads){
   const q=byKey.get(key)
   if(!q&&!['aus','degree'].includes(key))continue
   const options=key==='degree'?['Bachelor','Diploma','Certificate IV','Certificate III','Certificate II']:q?.values?Object.keys(q.values).sort((a,b)=>Number(/854|1240/.test(b))-Number(/854|1240/.test(a))):q?.date?[key.endsWith('submission')?'2026-01-01':'2021-01-01','2024-10-01','2026-09-01']:q?.unit?[...new Set([2,4,6,750,1,12,0,3,5,q.max].filter(n=>Number.isFinite(n)&&n<=(q.max??30000)).map(String))]:['yes','no']
   for(const v of options){
    const found=search({...p,[key]:v})
    if(found)return found
   }
  }
 }
 return search(seed)
}
