import fs from 'node:fs'
import assert from 'node:assert/strict'
import catalog from '../pr/catalog.json' with {type:'json'}
const sol=fs.readFileSync(process.argv[2]+'/sol.html','utf8').replaceAll('&quot;','"')
const source=JSON.parse(sol.slice(sol.indexOf('[{"occupation"'),sol.indexOf('}]"',sol.lastIndexOf('{"occupation"'))+2))
assert.deepEqual(source.map(r=>r.occupation),catalog.occupations.map(x=>x.name))
const codes=[]
for(const [i,row] of source.entries()){
 const x=catalog.occupations[i]
 const training=row.visas.includes('407')
 if(training){
  assert(row.visacaveats.includes('407'))
  assert((x.codes[2013]||x.codes[2022]),x.name)
  codes.push(x.name)
 }
 if(!x.authorities.length){
  assert.equal(row.assessauth.replace(/<[^>]+>/g,'').trim(),'')
  assert.equal(row.visas,training?'407 - Training visa (subclass 407);':'')
  assert.equal(row.list,training?'STSOL':'RSMS ROL')
 }
}
assert.equal(codes.length,509)
for(const x of catalog.occupations)assert.equal(codes.includes(x.name),source.find(r=>r.occupation===x.name).visas.includes('407'))
const target=new URL('../pr/training-codes.js',import.meta.url)
const content='// Home Affairs SOL '+catalog.date+' · training only\nexport const trainingNames=new Set('+JSON.stringify(codes.sort())+')'
if(process.argv.includes('--record'))fs.writeFileSync(target,content+'\n')
assert.equal(fs.readFileSync(target,'utf8').trim().replaceAll('\r\n','\n'),content)
console.log('Verified',codes.length,'407 records + all unassigned records')
