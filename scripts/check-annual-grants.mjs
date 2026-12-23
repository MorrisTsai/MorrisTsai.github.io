// Supply the 125 pages in PDF order, using PyMuPDF page.get_text().
// --apply writes only 491 after independently checking the complete PR tables.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const file=new URL('../pr/grants.json',import.meta.url)
const g=JSON.parse(readFileSync(file))
const p=JSON.parse(readFileSync(process.argv[2],'utf8'))
assert.equal(p.length,125)
assert.equal(createHash('sha256').update(JSON.stringify(p)).digest('hex'),'241f73f3a120031390ee802160fe3a6ffb1096eda3cb8dd0017d7d4ae76fd61e')
assert.equal(g.release,'DA 25/10/00483')
assert.deepEqual(g.years,['2020–21','2021–22','2022–23','2023–24','2024–25'])
const all={}
for(const [visa,lo,hi] of [['189',22,24],['190',24,30],['491',30,36],['186',63,70]]){
 const table=all[visa]={}
 for(let page=lo;page<=hi;page++){
  let s=p[page-1]
  // Subclass labels are vertically merged and extracted AFTER the first records.
  if(page===24||page===30)s=s.split('Not Specified')[Number(page===lo)]
  if(page===70)s=s.split('482 Skills In Demand')[0]
  for(const [,code,title,values] of s.matchAll(/^(\d{6}) (.+)\n((?:(?:\d+|<5|-)\n){5})/gm)){
   if(code==='080599'&&visa==='491'&&title==='Non Working Child')continue
   assert(!table[code],code)
   table[code]={page,values:values.trim().split('\n')}
  }
  for(const [,code] of s.matchAll(/^([1-9]\d{5}) /gm))assert(table[code],page+' '+code)
 }
 if(visa!=='491'){
  const original=Object.fromEntries(Object.entries(g.grants).filter(([,v])=>v[visa]).map(([code,v])=>[code,v[visa]]))
  assert.deepEqual(table,original,visa)
 }
 console.log(visa,Object.keys(table).length,'rows × 5 years')
}
assert.equal(Object.keys(all[491]).length,438)
const regional={release:g.release,url:g.url,years:g.years,grants:all[491]}
if(process.argv.includes('--apply')){
 g.regional=regional
 writeFileSync(file,JSON.stringify(g,null,1)+'\n')
}else assert.deepEqual(g.regional,regional)

