import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {acsChecks,vetChecks,msaChecks,pathway,normalizeProfile,verifyCatalog,version,expired} from '../pr/engine.js'
const data=JSON.parse(readFileSync(new URL('../pr/catalog.json',import.meta.url)))
assert(await verifyCatalog(data))
assert(!await verifyCatalog({...data,date:'2000-01-01'}))
assert(expired(data.date,Date.parse(data.date)+31*86400000))
assert(!expired(data.date,Date.parse(data.date)+30*86400000))
const base={degree:'Bachelor',field:'related',ict:'major',work:12,recent:24,total:36,ten:24,age:35,msa:'yes',fte:36,currency:12}
const samples=[{},base,{...base,work:11,age:45,ten:23,currency:11},{...base,work:0,age:44,state:'VIC',family:'yes',regional:'yes',sponsor:'yes',aus:'yes',total:72}]
function run(x,input){
 const p=normalizeProfile(input)
 if(x.conflict)return 'manual'
 return [pathway(x,p),x.pages.map(page=>vetChecks(page,p)),
 x.authorities.includes('ACS')&&!/Data (Analyst|Scientist)/.test(x.name)?acsChecks(p):[],
 x.authorities.includes('TRA')?msaChecks(p):[]]
}
const previous=createHash('sha256'),unaged=createHash('sha256')
let adjusted=0
const digest=createHash('sha256'),legacy=createHash('sha256')
for(const x of data.occupations){
 for(const p of samples){
  const expected=run(x,p)
  const changedOrder=Object.fromEntries(Object.entries(p).reverse().map(([k,v])=>[k,' '+v+' ']))
  assert.deepEqual(run({...x,visas:[...x.visas].reverse()},changedOrder),expected,x.name)
  assert.deepEqual(run(x,p),expected,x.name)
  digest.update(JSON.stringify([x.name,expected]))
  const prior=structuredClone(expected)
  // 1.4.2 only adds the age reminder to 186 and 494. Check it, then rebuild the 1.4.1 order.
  if(prior!=='manual'){
   const age=t=>t.startsWith('优先复核申请时年龄限制')
   for(const r of prior[0]){
    assert.equal(r.gaps.filter(age).length,Number(['186','494'].includes(r.k)&&p.age>=45),x.name+' '+r.k)
    r.gaps=r.gaps.filter(t=>!age(t))
   }
   const order=['189','190','186','491S','491F','482','494']
   prior[0].sort((a,b)=>a.gaps.length-b.gaps.length||order.indexOf(a.k)-order.indexOf(b.k))
  }
  unaged.update(JSON.stringify([x.name,prior]))
  // Prove that only the 272 ordered pathways changed. Verify each new
  // ten-year check before reconstructing the two older snapshots.
  if(prior!=='manual')for(const [i,page] of x.pages.entries())for(const [j,path] of page.paths.entries()){
   if(!path.pre)continue
   const branch=prior[1][i][j]
   const need=path.years*12
   const extra=p.ten===undefined?['待核 近十年资格工作（0–120 个完整月）']:['近十年资格工作尚差 '+(need-p.ten)+' 个月',...(p.recent>p.ten?['近五年不能超过近十年月数']:[])]
   assert(branch.requirement.includes('近十年内先累计 '))
   branch.requirement=branch.requirement.replace('近十年内先累计 ','先累计 ')
   const changed=t=>/近十年资格工作|近五年不能超过近十年月数/.test(t)
   assert.deepEqual(branch.issues.filter(changed),extra,x.name)
   branch.issues=branch.issues.filter(t=>!changed(t))
   adjusted++
  }
  previous.update(JSON.stringify([x.name,prior]))
  const added={
   'University Lecturer':['待核大学教学或独立研究岗位','须核实全薪，生活津贴或助学金不能替代岗位报酬','需要近五年至少一项正式发表的研究成果，仅学位论文、投稿或在审稿件不足'],
   'Vocational Education Teacher':['请核实非技工任教领域、成人教育或职业教育资格']
  }[x.name]
  if(added)assert.deepEqual(prior[1][0][0].issues.splice(prior[1][0][0].issues.indexOf(added[0]),added.length),added)
  legacy.update(JSON.stringify([x.name,prior]))
 }
}
assert.deepEqual(normalizeProfile({work:'00'}),normalizeProfile({work:0}))
assert.notDeepEqual(normalizeProfile({work:''}),normalizeProfile({work:0}))
assert.equal(msaChecks(base)[0].issues.length,0)
assert.equal(msaChecks({...base,currency:11})[0].issues.length,1)
assert.equal(msaChecks({}).length,0)
assert.equal(acsChecks(base)[0].issues.length,0)
assert.equal(acsChecks({...base,ten:23})[0].issues.length,1)
const page=data.occupations.find(x=>x.name==='Marketing Specialist').pages[0]
assert.equal(vetChecks(page,base)[0].issues.length,0)
assert.equal(vetChecks(page,{...base,work:11})[0].issues.length,1)
const actual=digest.digest('hex')
console.log(version,data.occupations.length*samples.length,'cases',actual)
const baseline={'1.4.2':'235e2f4ddb545d397405b6cf8d33a6a5f843230023183266523c227f88fa0727','1.4.1':'1acd7396077a115940d770e98e6c9db7e3cdd72bc054e834310355314975d1c3','1.4.0':'1acd7396077a115940d770e98e6c9db7e3cdd72bc054e834310355314975d1c3','1.3.0':'ff875d423c0d3a76be8c2e832c7622b18caa5f6027b16dab3a5ed74483041835','1.2.0':'0f8b2e38b1678ec068ae4f78d9e457421b5476e084344da0dde7f044ea09960a','1.1.0':'d464008f03729037f6771fe2bfad728148194b4b9641eca0d9b6967746920a32','1.0.0':'bde4c02f3827bc015ad9208c6b363b3dfbcd21fddb2b418437c843a015d27643'}
assert.equal(adjusted,272*samples.length)
assert.equal(unaged.digest('hex'),baseline['1.4.1'])
assert.equal(previous.digest('hex'),baseline['1.3.0'])
assert.equal(legacy.digest('hex'),baseline['1.2.0'])
assert.equal(actual,baseline[version],'Review changes before issuing a new version and baseline')
