import assert from 'node:assert/strict'
import {sheet,serialise,warnings} from '../pr/scan-review.js'
import {courses} from '../pr/course-ledger.js'
import {intakeState,bindFileDrop,sameUpload,isTranscript} from '../pr/intake.js'
const text='Subject Credits GPA\nComputer Networks 6 3.7\nData Analysis 6 6/7'
for(const t of [text,'Unit code Unit title Credits Grade\nCS-1.2 Programming 6 4\nPhysics 6 3.5','科目 學分 等級\n程式設計 6 3.8\n資料結構 6 3.2']){
 const items=sheet(t)
 assert.equal(warnings(items).count,2)
 assert.equal(warnings(items).flagged.size,0)
 assert.equal(items[2].values.code,'')
 assert.equal(courses(t).rows.length,2)
 items[2].changed=true
 items[2].values.title='Math'
 assert.ok(serialise(items).includes('Math 6'))
}
assert.equal(courses(text).rows[0].status,'check')
assert.equal(isTranscript('Academic transcript\n'+text),true)
assert.equal(await sameUpload(new Blob(['abc']),new Blob(['abc'])),true)
assert.equal(await sameUpload(new Blob(['abc']),new Blob(['abd'])),false)
assert.equal(intakeState([{part:'study',text}],false,true).ready,true)
const events={},calls=[]
let active=false
bindFileDrop({classList:{add(){active=true},remove(){active=false}},addEventListener(k,f){events[k]=f}},files=>calls.push(files))
const ev={dataTransfer:{types:['Files'],files:['a']},preventDefault(){}}
events.dragenter({dataTransfer:{types:['text/plain']}})
assert.equal(active,false)
events.dragenter(ev);events.dragenter(ev);events.dragleave(ev);events.dragover(ev)
assert.ok(active)
assert.equal(ev.dataTransfer.dropEffect,'copy')
events.drop(ev)
assert.deepEqual(calls,[['a']])
assert.equal(active,false)
console.log('Optional resume, numeric GPA, missing codes, duplicate files and nested drag passed')

import {cleanScanPage} from '../pr/ocr.js'
const header='(=) Example University SAMPLE\n'+text
for(const rule of ['RRR RRR RRR RERRRRRRRRRRRRRRRREREREEEE=S==——=——=——','RRR RR RRR RRR RR RRR RRR RRR RRR,','———————————————===']){
 assert.equal(cleanScanPage(rule+'\n'+header),'Example University SAMPLE\n'+text)
}
for(const s of ['RRR RRR RRR RRR RRR RRR 6 3.7','C++ Programming 6 A+','GPA 3.75/4.00','Data\n==================\nPhysics','(=) Mathematics 6 85 HD'])assert.equal(cleanScanPage(s),s)

