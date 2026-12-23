import assert from 'node:assert/strict'
import {intakeState} from '../pr/intake.js'
import {stabilise} from '../pr/structure.js'
const rows=['background','study','duties','proof'].map(part=>({part,text:part}))
for(let mask=0;mask<16;mask++)for(const none of [true,false]){
 const selected=rows.filter((_,i)=>mask&(1<<i))
 const s=intakeState(selected,none)
 assert.equal(s.ready,(mask&3)===3)
 assert.equal(s.usable.some(v=>v.part==='duties'),!none&&!!(mask&4))
}
assert.equal(intakeState([...rows,{...rows[0],pending:true}],false).ready,false)
assert.deepEqual(intakeState([{part:'study',text:'  '}],true).missing,['background','study'])
const documents=['Current visa','BA in business','Responsibilities: product research','IELTS Academic | 2025-06-01 | Listening 7 | Reading 7 | Writing 8 | Speaking 7']
const s=stabilise(documents.join('\n'),documents,[],rows.map(r=>r.part))
assert.deepEqual(s.values.map(v=>[v.line,v.key,v.text]),[[2,'study',documents[1]],[3,'duties',documents[2]],[4,'english',documents[3]]])
assert.equal(stabilise('changed',documents,[],rows.map(r=>r.part)).values.length,0)
console.log('32 intake combinations, pending files, empty text, section fallback and preview edits passed')

import {reviewPlan,localDraft,combineEvidence} from '../pr/intake-transfer.js'
const background='Graduate in Melbourne'
const study='Bachelor of Information Technology\nCompletion date: 2014-01-31'
const duties='2014-02-01 - 2015-07-14 Software Engineer paid 20 hours per week\n2015-07-15 - 2018-01-31 Software Engineer paid 20 hours per week'
const packet=[background,study,duties,'Professional membership']
const parts=['background','study','duties','proof']
const preview=packet.join('\n')
const base=reviewPlan(preview,packet,parts)
assert.deepEqual(combineEvidence(base.values,base.source),{visa:background,study,duties,other:packet[3]})
assert.deepEqual(localDraft({normal:packet,categories:parts,local:[]},false).fields,combineEvidence(base.values,base.source))
const clean=reviewPlan(preview.replace(background,'Edited location'),packet,parts)
assert.equal(clean.values[0].key,'manual')
assert.equal(clean.values[0].text,'Edited location')
assert(clean.source[0]<0)
assert(!clean.values.some(v=>v.text===background))
assert(!reviewPlan(preview,packet,parts,true).values.some(v=>v.key==='duties'))
assert(!reviewPlan(duties,[duties],['background']).values.some(v=>v.key==='duties'))
const duplicate=reviewPlan('A\nShared\nedited\nShared',['A\nShared','B\nShared'],['study','duties'])
assert.equal(duplicate.values.filter(v=>v.key==='manual').length,3)
assert.equal(new Set(duplicate.source).size,4)
console.log('Document sections, masking edits and ambiguous repeats isolated')


import {edgeNumbers} from '../pr/pdf-lines.js'
const view=[0,0,595,842]
const token=(str,x,width=545.358)=>({str,width,height:11,transform:[11,0,0,11,x,792]})
const clipped=token('total paid hours: 18',50)
assert.equal(edgeNumbers([clipped],view)[0].preview,clipped.str)
assert.equal(edgeNumbers([token('total paid hours: 180',50,470)],view).length,0)
assert.equal(edgeNumbers([token('Work history',50)],view).length,0)
assert.equal(edgeNumbers([token('2025-04-02 date',1,140)],view).length,1)
assert.equal(edgeNumbers([token('2025-04-02 date',31,140)],[30,0,600,800]).length,1)
assert.equal(edgeNumbers([{...clipped,transform:[0,11,-11,0,50,297]}],view).length,1)
assert.equal(edgeNumbers([{...clipped,transform:[-11,0,0,-11,545,297]}],view).length,1)
assert.equal(edgeNumbers([clipped],undefined).length,0)
for(const record of rows){
 const flagged={...record,review:true}
 const result=intakeState([...rows,flagged],false)
 assert(!result.ready&&result.review&&!result.usable.includes(flagged))
 assert(intakeState([...rows,{...flagged,review:false}],false).ready)
 assert.equal(intakeState([...rows,flagged],true).ready,record.part==='duties')
}
console.log('PDF boundary numbers and confirmation before matching in all four sections passed')

// Typed background data never enters the list of documents passed to extraction.
{
 const docs=[{part:'study',text:'Degree'},{part:'duties',text:'Resume'}]
 assert.equal(intakeState(docs,false,false).ready,false)
 assert.equal(intakeState(docs,false,true).ready,true)
 assert.deepEqual(intakeState(docs,false,true).usable,docs)
 assert.equal(intakeState(docs.slice(0,1),true,true).ready,true)
}
