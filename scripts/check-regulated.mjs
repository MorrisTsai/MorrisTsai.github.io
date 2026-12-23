import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {pltSource} from '../pr/law-plt.js'
import {practiceSources} from '../pr/practice.js'
const links={
 'MedBA-recency':'https://www.ahpra.gov.au/documents/default.aspx?record=WD16%2f19475&dbid=AP&chksum=c1dO2mg590igBem%2fsQqO6w%3d%3d',
 'NSW-R2A':pltSource,
 "CMBA-recency": "https://www.chinesemedicineboard.gov.au/documents/default.aspx?chksum=iZAl8fslfMXf4jXTRSFR1A%3D%3D&dbid=AP&record=WD19%2F28897",
 "PodBA-recency": "https://www.podiatryboard.gov.au/documents/default.aspx?chksum=c9bDeH6YAdHZYXtx6xnw3w%3D%3D&dbid=AP&record=WD16%2F19488",
 "CCEA-recency": "https://www.chiropracticboard.gov.au/documents/default.aspx?chksum=mgCPE%2Bn17mmqgN3ce%2BUf%2Bg%3D%3D&dbid=AP&record=WD15%2F18459",
 "OCANZ-recency": "https://www.optometryboard.gov.au/documents/default.aspx?chksum=670jjM4sV%2FUsN3K%2F1rnrKQ%3D%3D&dbid=AP&record=WD15%2F18464",
 "OCANZ-COE-2026": "https://ocanz.org/wp-content/uploads/2026/12/COE-Examination-Guide-2026-2027-1.pdf",
 "OCANZ-ASSESS2": "https://ocanz.org/wp-content/uploads/2026/11/ASSESS2.pdf",
 "NSW-Admission": "https://lpab.nsw.gov.au/documents/guides-and-facts-sheets/guide_for_applicants_for_admission_version_5.2.pdf",
 "NSW-Rule11": "https://lpab.nsw.gov.au/documents/guides-and-facts-sheets/Guidelines_-_Assessments_under_r._11_UAR_-_14_April_2026_.pdf",
 "AOAC-osteopathy-recency": "https://www.osteopathyboard.gov.au/documents/default.aspx?record=WD15%2f18474&dbid=AP&chksum=OSD91HTaeIj4VtwolHFDig%3d%3d"
}
const hashes={
 'MedBA-recency':'c91f55d660fd4d77ef125a7a01856d656aebb43f89693199864469bc728942d1',
 'NSW-R2A':'be1e508b7081c4174365ded0dbcdaaf746c65986efcf849b91dcad661c8b2677',
 "CMBA-recency": "3b51876f07718d8fdf1ee326162696b587d35a3ab44ba964d857529f428e95b6",
 "PodBA-recency": "643ce9223c5aaf7a944af0f1247b99e3e9862c3a2311e0eff8454427e88ef2f2",
 "CCEA-recency": "538360c1ac5afa785a66d3d6a6306f01546da4f1c1d904adc6da8a5a4c94f1a0",
 "OCANZ-recency": "ef18adf3c4db8fd313750b4bcc8b8090479302c185fd53451baff913a02d9cd9",
 "OCANZ-COE-2026": "beb80cb5f7550468219be7c20b15b69e9012d8be246f61f4b737eb8bb404dd46",
 "OCANZ-ASSESS2": "58c7da0475e3daba0207a211beb4c7d24301a443279b4fc1f5bbb42d455d2658",
 "NSW-Admission": "f8364e04ad3374fe804dac3fdbdb03af1cdf2186f54640203651556a1cee6450",
 "NSW-Rule11": "a7c0cc49995d866563621acc4956d5b62bc8b1187ed98604e5b7ab5453ffbb54",
 "AOAC-osteopathy-recency": "28aedc4b0a1d02e00c0624045316c1490c586e5554cecf6f7c2172b80ef397d6"
}
const root=process.argv[2]
assert(root,'Pass a validation folder or --live')
for(const [key,url] of Object.entries(links)){
 if(key.endsWith('recency'))assert.equal('https://'+practiceSources[key.split('-')[0]],url)
 let data
 if(root==='--live'){
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)})
  assert(response.ok,url+' '+response.status)
  data=Buffer.from(await response.arrayBuffer())
 }else data=readFileSync(root+'/'+key+'.pdf')
 assert.equal(data.subarray(0,5).toString(),'%PDF-',key)
 assert.equal(createHash('sha256').update(data).digest('hex'),hashes[key],'Recheck source and thresholds: '+url)
}
console.log('6 practice standards, 2 OCANZ and 3 NSW admission sources verified',root==='--live'?'live':'from snapshots')
