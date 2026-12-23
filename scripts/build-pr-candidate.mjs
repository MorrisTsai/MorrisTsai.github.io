// Stage a reviewed candidate outside the public site.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const input=(process.env.PR_INPUT||process.argv[2])+'/'
assert(input!=='undefined/')
const read=f=>fs.readFileSync(input+f,'utf8')
const clean=s=>s.replace(/<[^>]+>|&nbsp;|\u200b/g,' ').replace(/\s+/g,' ').trim()
const sol=read('sol.html').replaceAll('&quot;','"')
const rows=JSON.parse(sol.slice(sol.indexOf('[{"occupation"'),sol.indexOf('}]"',sol.lastIndexOf('{"occupation"'))+2))
assert(rows.length>=700)
const vet=new Map(),hash=s=>createHash('sha256').update(s).digest('hex')
for(const f of fs.readdirSync(input+'vetc')){
 const raw=read('vetc/'+f),s=clean(raw)
 const refs=[...raw.matchAll(/(\d{6})\s*\/\s*Group ([A-F])/gi)].map(m=>[m[1],m[2]])
 if(!refs.length){
  const n=raw.match(/field__content">\s*(\d{6})/),g=s.match(/VETASSESS Group ([A-F]) occupation/i)
  if(n)refs.push([n[1],g?.[1]||''])
 }
 const paths=[]
 for(const m of s.matchAll(/Pathway (\d) This (?:occupation|pathway) requires ([\s\S]{1,1500}?)(?=Pathway \d|and highly relevant to the nominated occupation\.|Qualification (?:&|and)|$)/gi)){
  let p=m[2].split('working 20 hours or more per week')[0]
  p=p.replace("(AQF) AQF IV","(AQF) Certificate IV")
  let degree=p.match(/\(AQF\) (Bachelor|Diploma|Certificate I{1,3}V?)/i)?.[1]
  let y=p.match(/at least (one|two|three|four|five|six) years? of (post-qualification )?employment at an appropriate skill level/i)
  let extra=p.match(/at a minimum (?:of )?AQF (Diploma|Certificate IV) level/i)?.[1]
  let field=p.includes('in a field not highly relevant')?'other':p.includes('in a field highly relevant')?'related':p.includes('with or without a highly relevant')?'either':null
  if(!degree||!y||!field||!m[2].includes('working 20 hours or more per week')||!p.includes('last five years')||(/additional qualification/i.test(p)&&!extra))continue
  if(!y[2]&&!p.includes('at least one year of highly relevant employment within the last five years'))continue
  paths.push({id:+m[1],degree,field,extra,years:['','one','two','three','four','five','six'].indexOf(y[1]),pre:!y[2]})
 }
 for(const m of s.matchAll(/Pathway ([1-9]) This/gi)){
  const id=+m[1]
  if(paths.some(p=>p.id===id))continue
  const section=s.slice(m.index,m.index+1400).split(/Pathway [1-9] This/)[1]||''
  if(!section.includes('last five years')||!section.includes('20 hours or more per week'))continue
  let manual
  if(section.includes('Graduate Diploma level only')&&section.includes('at least one year of post-qualification'))manual='核对指定相关本科领域及咨询或心理治疗 Graduate Diploma 的限定要求。近五年内需至少一年取得学历后的高度相关工作。'
  if(section.includes('an overseas qualification recognised by the Dental Board')&&section.includes('at least one year of post-qualification'))manual='须逐案核对澳洲牙科委员会认可的海外资格与学历等值。近五年内至少一年取得学历后的高度相关工作。'
  if(section.includes('current ADAS')&&section.includes('at least two years'))manual='核对有效 ADAS Diver Card 替代学历的条件，近五年内至少两年高度相关工作。'
  if(f==='apiaristbeekeeper.html'&&id===3&&section.includes('Certificate III'))manual='高度相关的 AQF Certificate III，近五年内至少两年高度相关工作。'
  if(manual)paths.push({id,manual})
 }
 paths.sort((a,b)=>a.id-b.id)
 const byGroup=new Map()
 for(const [code,group] of refs){
  if(!byGroup.has(group))byGroup.set(group,{partial:(s.match(/Pathway [1-9] This/gi)||[]).length!==paths.length,slug:f.slice(0,-5),group,paths,hash:hash(s)})
  const record=byGroup.get(group)
  if(code==="311399")vet.set(code+(f.startsWith("primary-product-")?"2013":"2022"),record)
  else if(vet.has(code)&&vet.get(code).slug!==record.slug)throw Error(code)
  else vet.set(code,record)
 }
}
const occupations=rows.map(x=>{
 const codes=Object.fromEntries([...clean(x.anzscocode).matchAll(/(2013|2022)[^\d]*(?:186 and 482(?: visas?)? - )?(\d{6})/g)].map(m=>[m[1],m[2]]))
 let sourceNote
 let conflict=clean(x.anzscocode).match(/\d{6}/g).length!==Object.keys(codes).length?clean(x.anzscocode):undefined
 if(conflict) codes['2022']=conflict.match(/\d{6}/)[0]
 if(x.occupation==='Quality Assurance Manager'&&conflict==='ANZSCO 2022 - Subclass 186 and 482 visas - 139916 ANZSCO 2022 - 139914'){
  const page=clean(read('vetc/quality-assurance-manager.html'))
  assert(page.includes('139914 / Group B (2013)')&&page.includes('139916 / Group B (2022)'))
  codes['2013']='139914'
  sourceNote=conflict
  conflict=undefined
 }
 const authorities=[...x.assessauth.matchAll(/<li><a [^>]+>(.*?)<\/a>/g)].map(m=>m[1])
 const visas=x.visas.split(';').filter(v=>/^(189|190|491|494|186|482) /.test(v)).map(v=>v.startsWith('491')?v.includes('Family')?'491F':'491S':v.slice(0,3))
 assert(Object.keys(codes).length,x.occupation)
 const pages=authorities.some(v=>v.startsWith('VETASSESS'))?[...new Set(Object.entries(codes).map(([v,c])=>vet.get(c+v)||vet.get(c)).filter(Boolean))]:[]
 return {name:x.occupation,conflict,codes,authorities,visas,lists:x.list.split(';').filter(Boolean),caveat:x.visacaveats.includes('clickbot-skill-caveat'),pages,sourceNote}
})
const data={date:fs.statSync(input+'sol.html').mtime.toISOString().slice(0,10),sha256:hash(sol),occupations}
console.log('records, VET pages, paths, branches',occupations.length,occupations.filter(x=>x.pages.length).length,occupations.filter(x=>x.pages.some(p=>p.paths.length)).length,occupations.flatMap(x=>x.pages.flatMap(p=>p.paths)).length)
console.log('no match',occupations.filter(x=>x.authorities.includes('VETASSESS')&&!x.pages.length).map(x=>x.name))
assert(occupations.every(x=>!x.authorities.some(a=>a.startsWith('VETASSESS'))||x.pages.length===1))
assert(occupations.every(x=>x.pages.every(p=>p.paths.length&&!p.partial&&p.paths.every((v,i)=>v.id===i+1))))
fs.writeFileSync(input+'catalog-review.json',JSON.stringify(data,null,1)+'\n')
