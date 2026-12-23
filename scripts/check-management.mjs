import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {checklist,management} from '../pr/management.js'
import evidence from '../pr/evidence.json' with {type:'json'}
const hashes={
 "111111": "3d12cc861fc395e9dbc016c8793cbeaf91dd7cb44c977190f74b637a9079deac",
 "111211": "f1db740177e012090b98fdf3b093ab0382d4e1f61e13267008d07683481ad64f",
 "131112": "dc257bfab5b4f5e8be6f137f275ed40b3abc7e44426353afb1fdf9247bca81e2",
 "131113": "fb352410fde45acd00a240fbe7ad1f3814f55dffe1d217c75d276afd7506aa17",
 "131114": "7ea3c1ba8747c8d358fa852ea9ef63afa452505bbdb90d09c2ce830de066e75f",
 "132311": "67c50964fd66fffcd27ac8356ba7f7b80ec9e50d6b6639afb1be7c1b13636958",
 "133211": "94e369f3ee044a3abb3f97be702065204ddd6370a34f8c3e7918c15ba6ad225d",
 "133611": "f279ca7b612d27836b519964a079a62757a33c66901929b8980232741ead4bf2",
 "133612": "0232e82855ede2221c7fcb743225300b8629d121facf2653d14331861f196937",
 "IML-documents": "cafa591f848f3b5202b3770861d7fe450cc9c13d84c5f43ab10d5f441976eae3"
}
const urls={...evidence.iml,'IML-documents':'https://'+checklist}
const root=process.argv[2]
assert(root,'Pass --live or a folder containing org/')
assert.deepEqual(Object.keys(management).sort(),Object.keys(evidence.iml).sort())
assert.deepEqual(Object.keys(hashes).sort(),Object.keys(urls).sort())
for(const [key,url] of Object.entries(urls)){
 let bytes
 if(root==='--live'){
  const r=await fetch(url,{signal:AbortSignal.timeout(30000)})
  assert(r.ok,url+' '+r.status)
  bytes=Buffer.from(await r.arrayBuffer())
 }else bytes=readFileSync(root+'/org/'+key+'.pdf')
 assert.equal(bytes.subarray(0,5).toString(),'%PDF-')
 assert.equal(createHash('sha256').update(bytes).digest('hex'),hashes[key],'Review updated IML document: '+url)
}
console.log('IML · 9 criteria and supporting documents checklist verified',root==='--live'?'live':'from snapshots')
