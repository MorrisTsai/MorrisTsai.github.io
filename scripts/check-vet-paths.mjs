import {vetSpec} from '../pr/vet-policy.js'
import assert from 'node:assert/strict'
// Compare each source paragraph with the structured branch, independent of its digest.
export function checkVetPaths(page,text){
 const parts=text.split(/\bPathway (\d+)\b/)
 const counts=new Set()
 for(const raw of page.paths){
  const spec=vetSpec(page,raw)
  const tag=page.slug+' #'+spec.id
  const i=parts.findIndex((s,j)=>j%2===1&&s===String(spec.id))
  assert(i>0,tag+' not found')
  const para=parts[i+1].slice(0,1650)
  const clause=re=>assert(re.test(para),tag+' missing '+re)
  const years=spec.need/12
  const n=['','one','two','three','four','five','six'][years]
  clause(new RegExp('(?:'+n+'|'+years+') years? of (?:highly relevant |relevant |full.time |post.qualification )?employment','i'))
  clause(/20 hours (?:or more )?per week/i)
  clause(/last five years/i)
  clause(/highly relevant/i)
  if(spec.kind==='ordered')clause(/includes? at least one year of highly relevant employment within the last five years before applying, working 20 hours or more per week, and highly relevant to the nominated occupation/i)
  if(spec.kind==='post')clause(/post.qualification/i)
  if(spec.degree)clause(new RegExp(spec.degree+'\\b','i'))
  if(spec.extra)clause(new RegExp(spec.extra+'\\b','i'))
  if(spec.extra||spec.manual&&/counsellor|psychotherapist/.test(page.slug)){
   // Pathway 2 is sometimes repeated inside the explanatory example.
   const full=text.slice(text.indexOf('Pathway '+spec.id)).split('Pathway 3')[0]
   if(spec.manual||['occupational-health-and-safety-adviser','teacher-of-english-to-speakers-of-other-languages'].includes(page.slug)){
    assert(/undertaken after the (?:completion of (?:a )?)?qualification comparable to an AQF Bachelor Degree or higher/i.test(full),tag+' employment anchor')
   }else if(!['interior-designer','photographer'].includes(page.slug)){
    assert(full.includes('employment is counted from the completion date of the '+spec.degree+' qualification'),tag+' employment anchor')
   }
  }
  if(spec.field==='related')assert(!/not highly relevant/i.test(para.split('In addition')[0]),tag)
  if(spec.field==='other')clause(/not highly relevant/i)
  if(spec.field==='either')clause(/with or without/i)
  if(spec.manual){
   if(page.slug==='diver')clause(/current ADAS Diver Card/i)
   else if(page.slug==='apiaristbeekeeper')clause(/Certificate III in a field highly relevant/i)
   else if(page.slug.startsWith('dental-'))clause(/overseas qualification recognised by the Dental Board/i)
   else{
    clause(/Graduate Diploma level only/i)
    for(const name of ['Psychology','Psychiatry','Social Work','Mental Health','Special Education','Behavioural Science','Criminology'])clause(new RegExp(name,'i'))
   }
  }
  if(page.slug==='teacher-of-english-to-speakers-of-other-languages'&&spec.id===2){
   clause(/CELTA/);clause(/100 contact hours/);clause(/six hours of supervised/i)
  }
  assert(!counts.has(spec.id),tag+' duplicate')
  counts.add(spec.id)
 }
 for(let i=1;i<parts.length;i+=2)assert(counts.has(+parts[i]),page.slug+' unexpected Pathway '+parts[i])
 return counts.size
}
