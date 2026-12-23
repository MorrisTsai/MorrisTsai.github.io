import {checklist,teacherGuide} from '../pr/teacher.js'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=process.argv[2]
assert(root,'Provide --live or validation directory')
const hashes={
 guide:'5fdd782defd64f6487bd050aeed92ff59551986b77da2f3f5ccfe88cd8ec3b9e',
 '241213':'e794b3c78b9b40c66299f4d68d8a46764d3c52cd3fe40e556004148165e6e3db',
 '241311':'440e07b5ed24a053690873c04ddbdb5b72c7a1d02f3f3238031c9942d1d71b31',
 '241411':'6ab791b52bbcfd9cf947cee4c3e7c275c51b7b322a22f643bd7f91430daf3623',
 '241511':'4ee8d65a60c4bb10e7c8a40030e50d7aef60c5413b5351b76d2ddca0f0b0c94d',
 '241512':'ab73f1932bb56d9935d70df968f0a6d2670ed6a2ca808fa7ad936dcdd6c2c173',
 '241513':'6b5d64cfb6b41cdc207e22be8f2599b84f19184bf90f6600f93d7a14751ca99c',
 '241599':'55a2baefe589a2c82aa2d0a1af3243c6457258e32013a53d15f623aa10db3e34'
}
for(const [code,hash] of Object.entries(hashes)){
 const url=code==='guide'?teacherGuide:checklist(code)
 const data=root==='--live'?Buffer.from(await (await fetch(url,{signal:AbortSignal.timeout(30000)})).arrayBuffer()):readFileSync(root+'/org/'+url.split('/').at(-1))
 assert.equal(createHash('sha256').update(data).digest('hex'),hash,'Review AITSL '+url)
}
console.log('AITSL · guide and 7 checklists verified',root==='--live'?'live':'from snapshots')
