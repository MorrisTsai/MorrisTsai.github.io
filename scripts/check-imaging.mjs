import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const root=process.argv[2]+'/org/ASMIRT-'
const hashes={
 "home.html": "8FB12DEE443B1D71102A8424181257618C91A4909546A426073E5F8BCCD6A919",
 "form.pdf": "8C1D04599AAA8C45590081489BD7A54CA7165EB6A92CDA0B744E57A68EFB8E61",
 "faq.pdf": "FB401B2E0918120F58C6D27C297DC8BC4D8877223C97ADB4FA97D782EB0E253C",
 "study.html": "E75649C5AE51E9779FCD9C50F208FC3BE464EEA326C58217595798A678DD4D18",
 "guide.pdf": "486D99D2C0A9DE1300B3ADED61CC0EA5AC1104E3456676C6B2D2EAE256182999",
 "au.pdf": "B6F85590B063FC8DE87A878FC20C3F0B0D12F7FEE9A2FDA2E09CBF034C6A0F97",
 "nz.pdf": "5E8476276C7573467401CB361F8A85DCB97CD5CAB1CCEF403E87B0412C06E2D4",
 "ultra.html": "ABB29AD6B000F195CBDC481E581DE0A7EA8F09F17C0AAF55B8673C34588B5599",
 "courses.html": "464B8C26768B4481DCA01A61831DFF740D37D37ABE66B964B77C94E58AC77805",
 "prev.html": "C24DF8B0C7FDD877A9AB41FA848A3BBDB46765048C0E5C693B1FC083E7702137",
 "legacy.html": "B28917FD995FDD3D0F8FA44C4508DAF6F418F112E8D923B22285C1A41CB777A6",
 "registered.html": "76E382C45D5215EEEAC27DF062215F7D84F74F875B190983909C1603E8B513D0",
 "approved.html": "B38832833F6C4DA7652275CEFCEA0FC8E34123D1CF0CFE84D0D58AB3FD38BD3D"
}
for(const [file,h] of Object.entries(hashes))assert.equal(createHash('sha256').update(fs.readFileSync(root+file)).digest('hex').toUpperCase(),h,file)
// Ahpra Approved Programs of Study, Medical Radiation Practice, list plus detail pages.
// No end dates or conditions displayed for these rows. All rows show Approved / General.
const radiation=[],sonography=[]
const roles={D:'Diagnostic radiographer',T:'Radiation therapist',N:'Nuclear medicine technologist'}
const standard='Bachelor of Medical Radiation Science'
const names={D:'Medical Imaging',T:'Radiation Therapy',N:'Nuclear Medicine'}
const checks=[533362523,2213728306,3710044831,880837171,3166828411,24974773,2177798154,2562514105,2073836301,3729400744,4152734009,1280042411,3436401023,708416562,1130828464,518727115,3081253891,1269853396,2374955903,1153675478,3370283216,3122893728,609431394,257367343,2161724530,3232316681,3357968888,3549792949,3241300719,1037536401,3786336262,1292967106,621314018,3799211259,1450858188,1146020162,4088452707,1047205754,3726353291,253934757,17604955,2114028104]
const day=v=>v.split('-').reverse().join('-')
const sig=arr=>JSON.stringify(arr).split('').reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261)
function add(school,role,code,start,accredit,name){
 const title=name||standard+' ('+names[role]+')'
 const division=role.split('').map(v=>roles[v]).join(';')
 assert.equal(sig([school,title,division,code,day(start),day(accredit)]),checks[radiation.length],'Ahpra row '+radiation.length)
 radiation.push([school,title,role,code,start,accredit])
}
const pair=(school,role,codes,start,dates,title=standard+' ('+names[role]+')',suffix='(Honours)')=>{
 for(const i of [0,1])add(school,role,codes[i],start,dates[i],title+(i?suffix:''))
}
for(const r of 'DNT')pair('Adelaide University',r,['IBRS','IHRS'],'2026-01-01',[({D:'2025',N:'2015',T:'2026'})[r]+'-12-23','2025-12-23'])
add('Central Queensland University','D','CG92','2015-06-23','2015-05-24','Bachelor of Medical Imaging')
const cs='Charles Sturt University'
add(cs,'D','4420DR','2022-05-23','2022-05-05',standard+' (Diagnostic Radiographer)')
add(cs,'D','4411MI','2014-12-16','2014-12-16')
add(cs,'N','4420NM','2022-05-23','2022-04-05')
add(cs,'T','4420RT','2022-05-23','2022-05-05',standard+' (Radiation Therapist)')
add(cs,'D','4423DR','2026-12-22','2026-12-18',standard+' in Diagnostic Radiography')
add(cs,'N','4423NM','2025-12-24','2025-12-24',standard+' in Nuclear Medicine and Molecular Imaging')
add(cs,'T','4423RT','2026-12-22','2026-12-18',standard+' in Radiation Therapy')
for(const r of 'DT')pair('Curtin University',r,Array(2).fill(r==='D'?'MJRU-MRSMI':'MJRU-MRSRT'),'2018-05-22',Array(2).fill('2018-04-20'),'Bachelor of Science (Medical Radiation Science) '+names[r],' (Honours)')
add('Deakin University','D','H309','2015-03-04','2015-02-13','Bachelor of Medical Imaging')
add('Monash University','D','M3006','2016-10-25','2016-09-27','Bachelor of Radiography and Medical Imaging (Honours)')
add('Monash University','T','M6004','2012-07-01','2012-07-01','Master of Radiation Therapy')
const qut='Queensland University of Technology'
add(qut,'D','CS48','2015-11-24','','Bachelor of Medical Imaging (Honours)')
pair(qut,'T',['CS49','CS50'],'2019-10-21',Array(2).fill('2019-09-17'),'Bachelor of Radiation Therapy',' (Honours)')
add('RMIT University','DNT','BP321','2023-04-06','2022-01-11','Bachelor of Applied Science (Medical Radiations)')
add('Unitec Institute of Technology, NZ','D','','2012-07-01','2012-07-01','Bachelor of Health Science (Medical Imaging)')
pair('University of Canberra','D',['319JA','319JA'],'2018-08-28',Array(2).fill('2018-08-17'))
add('University of Canberra','D','340JA','2018-08-28','2018-08-20','Master of Medical Imaging')
for(const r of 'DNT')add('University of Newcastle',r,({D:'40002',N:'40011',T:'40010'})[r],r==='T'?'2018-04-14':'2018-04-17','2018-03-27',standard+' (Honours) ('+(r==='D'?'Diagnostic Radiography':names[r])+')')
add('University of Otago','T','','2012-07-01','2012-07-01','Bachelor of Health Science (Medical Radiation Therapy)')
for(const r of 'DNT')pair('University of South Australia',r,['IBRS','IHRS'],'2016-02-23',Array(2).fill('2015-12-23'))
pair('University of Sydney','D',['BPASDRAD1000','BPASDRAD1HON'],'2015-07-28',['2015-06-18','2015-07-28'],'Bachelor of Applied Science (Diagnostic Radiography)')
add('University of Sydney','D','MADIARAD1000','2020-11-18','2015-09-01','Master of Diagnostic Radiography')
assert.equal(radiation.length,42)
for(const k of ['courses','legacy','prev']){
 const html=fs.readFileSync(root+k+'.html','utf8')
 for(const row of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)){
  const [schools,items,years]=[...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>m[1].replaceAll('&nbsp;',' ').replaceAll('&ndash;','–').replace(/<[^>]+>/g,'|').split('|').map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean))
  if(!schools?.length)continue
  if(k!=='prev')assert.equal(years.length,items.length)
  for(const [i,t] of items.entries()){
   if(t.startsWith('Please note'))continue
   sonography.push([schools[0].split(' (to be known')[0],t.split(/-expired|-course not offered|-prior to| - accreditation| \(for students enrolled|[-–]Expired/i)[0].trim(),k,years?+years[i]:0])
  }
 }
}
const file=new URL('../pr/imaging-programs.js',import.meta.url)
if(process.argv.includes('--generate'))fs.writeFileSync(file,'// Generated by scripts/check-imaging.mjs from Ahpra and ASAR\n'+Object.entries({radiation,sonography}).map(([name,rows])=>'export const '+name+'=[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n').join(''))
const saved=await import(file)
assert.deepEqual(saved.radiation,radiation)
assert.deepEqual(saved.sonography,sonography)
console.log('ASMIRT: '+Object.keys(hashes).length+' snapshots, '+radiation.length+' Ahpra and '+sonography.length+' ASAR entries checked')

