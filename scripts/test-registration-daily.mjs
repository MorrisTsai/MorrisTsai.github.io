import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {boardEvidence} from '../pr/board-registration.js'
import {ruleVersion} from '../pr/rules.js'
import {mask} from '../pr/mask.js'
import {localDraft} from '../pr/intake-transfer.js'

const directory=process.argv[2]||'../Migration/validation'
const output=[['版本','分區','官方證書文字','文件順序','方案','測試日期數','唯一匹配','缺口','多份覆蓋']]
const day=86400000
const iso=n=>new Date(Date.UTC(2024,0,1)+n*day).toISOString().slice(0,10)
let checks=0
for(const idx of [0,1]){
 const content=readFileSync(join(directory,'org','RegBoard-'+idx+'.html'),'utf8')
 const titles=[...content.matchAll(/<li>(Certificate of general registration as [^.;&<]+\.?)(?:&nbsp;)?<\/li>/gi)].map(v=>v[1])
 const a=idx?'PodBA':'CMBA',key='gate_'+a+'_'
 const expected=idx?['general']:['acu','herbal','dispense']
 assert.equal(titles.length,expected.length)
 for(const [i,label] of titles.entries()){
  for(const [kind,intervals] of [['續證',[[0,365],[366,730]]],['跨年重疊',[[0,382],[355,730]]],['閏日缺口',[[0,58],[60,730]]],['重複上傳',[[0,365],[0,365],[366,730]]]]){
   for(const rev of [false,true]){
    const ordered=rev?[...intervals].reverse():intervals
    const normal=ordered.map(([start,end])=>mask(label+'\nRegistration start date: '+iso(start)+'\nRegistration expiry date: '+iso(end)))
    const {fields}=localDraft({normal,local:[],categories:normal.map(()=>'proof')},false)
    const coverage=new Map()
    for(const [start,end] of intervals){
     for(let n=start;n<=end;n++){
      if(!coverage.has(n))coverage.set(n,new Set())
      coverage.get(n).add(start+' '+end)
     }
    }
    let unique=0,gap=0,overlap=0
    for(let n=-1;n<=731;n++){
     const p={...fields,[key+'window']:'yes',[key+'timing']:'yes',[key+'asAt']:iso(n),[key+'inviteDate']:iso(730-n)}
     const result=boardEvidence(a,p,{study:[]},'skip')
     assert.equal(result.inputs[key+'division'],expected[i])
     for(const [d,x,y] of [[n,'from','until'],[730-n,'issued','expiry']]){
      const hits=coverage.get(d)||new Set()
      const pair=hits.size===1?[...hits][0].split(' ').map(Number).map(iso):[undefined,undefined]
      assert.deepEqual([result.inputs[key+x],result.inputs[key+y]],pair)
      if(hits.size===1)unique++
      else if(!hits.size)gap++
      else overlap++
      checks++
     }
     assert.equal(result.certificateIssues.length,[n,730-n].filter(t=>coverage.get(t)?.size!==1).length)
    }
    output.push([ruleVersion,expected[i],label,rev?'逆序':'正序',kind,733,unique,gap,overlap])
   }
  }
 }
}
assert.equal(checks,46912)
writeFileSync(join(directory,'RewardSchool-registration-daily.csv'),'\ufeff'+output.map(r=>r.map(v=>JSON.stringify(v)).join(',')).join('\r\n'))
console.log(ruleVersion,checks,'independent daily registration comparisons using four official labels')
