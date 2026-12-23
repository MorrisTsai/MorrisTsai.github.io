import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const expected=[
 "8bb684e421eaca46e81f55f8ca82016780d50dc6bc14f28a38bc37f400fe7581",
 "e36987d7b53139856b77c29bd17a97c0c404f240c332a91094fa5e8d65134cee",
 "ec1037d439ab28115aac885c8f17e4281cf8b042ace8859408d6e56e2d1a18c7",
 "3b0a55482d2838db8fb0d541d2538d8afb0e02c9a24a9b6a685cffe3e8d7b28d",
 "0d06cc0afc08ab0b6d369f8a28be38580546635ba26c1525da03c613165dc139",
 "48003e430288487b6504c6d10cc29fbce3c4d84ab35650eb08ee8828a45f0a3a",
 "3429b4b8436ba1eb065cc4b0355c60e14128acff826188ed5b8b0a7f77e10a68",
 "793c8e2f6f023279b23da45f0ecfd83c119964005aa83dbc5b587b5bab0a9c75",
 "8691049a067fd85167a4354a2475ea964eecbd37c0c21a72e5e018a7e3d15981",
 "4469ebcf25057a746562d912b5be76eb94985ed3d036c655720a5607b42228f3",
 "82a4429af0dd2e4100482b13fade51d40b42ebb4d19ece64c7179bc93823c444",
 "bd16b2879d19743e0370d3d0df275671e6c6de3382f171db530941effc540d22",
 "dd8f5017499af5e2e2a153199577b7ec89911ab7915b8557a381c0faba485662"
]
const urls=[
 "https://www.pharmacycouncil.org.au/pharmacist/skills-assessment/",
 "https://www.pharmacycouncil.org.au/pharmacist/skills-assessment/competency-stream/",
 "https://www.pharmacycouncil.org.au/pharmacist/skills-assessment/international-student-stream/",
 "https://www.pharmacycouncil.org.au/pharmacist/skills-assessment/knowledge-stream/",
 "https://www.pharmacycouncil.org.au/pharmacist/skills-assessment/new-zealand-registered-pharmacist-stream/",
 "https://www.pharmacycouncil.org.au/pharmacist/skills-assessment/update-skills-assessment/",
 "https://www.pharmacycouncil.org.au/education-provider/accreditation/pharmacy-degree-programs-australia/accredited-pharmacy-degree-programs/",
 "https://www.pharmacycouncil.org.au/resources/opra-exam-guide-and-sample-content/",
 "https://www.pharmacycouncil.org.au/resources/caop-exam-guide-and-sample-content/",
 "https://www.pharmacyboard.gov.au/Accreditation",
 "https://www.pharmacycouncil.org.au/resources/work-experience-reference/form_work_experience_reference.pdf",
 "https://www.pharmacycouncil.org.au/Skills-Assessment-Document-Policy.pdf",
 "https://www.pharmacycouncil.org.au/Assessment-Standards.pdf"
]
expected.push('d0dc990b66ab6be9218e0c25735f4dfa53cc06f2bee364778ee5aac795ab04c7')
urls.push('https://www.pharmacycouncil.org.au/pharmacist/How-to-become-a-pharmacist-in-australia/before-you-start/')
const pages=expected.map((hash,i)=>{
 const bytes=readFileSync(process.argv[2]+'/org/APharmC-'+i+(i>9&&i<13?'.pdf':'.html'))
 assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,urls[i])
 return bytes.toString()
})
const clean=s=>s.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()
const au=pages[6].match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi).slice(1).map(row=>{
 const a=row.match(/<td\b[^>]*>[\s\S]*?<\/td>/gi).map(clean)
 assert.equal(a.length,9)
 assert(a.every(Boolean))
 const [d,m,y]=a[6].split('/')
 a[6]=[y,m.padStart(2,'0'),d.padStart(2,'0')].join('-')
 assert.equal(new Date(a[6]).toISOString().slice(0,10),a[6])
 assert(['General','Provisional'].includes(a[8]))
 return a
})
assert.equal(au.length,45)
const nz=clean(pages[9]).match(/University of (?:Auckland|Otago) Bachelor of Pharmacy(?: \(Honours\))?, New Zealand/g)
assert.equal(nz.length,4)
const exam=[7,8].map(i=>[...clean(pages[i]).matchAll(/(\d+)%/g)].slice(0,5).map(m=>+m[1]))
assert.deepEqual(exam,[[20,10,10,15,45],[20,30,30,10,10]])
const file=new URL('../pr/pharmacy-programs.js',import.meta.url)
if(process.argv.includes('--generate'))writeFileSync(file,'// Generated from APC and Pharmacy Board snapshots via scripts/check-pharmacy.mjs\n'+Object.entries({urls,au,nz,exam}).map(([k,v])=>'export const '+k+'=[\n'+v.map(a=>JSON.stringify(a)).join(',\n')+'\n]\n').join(''))
const saved=await import(file)
for(const [k,v] of Object.entries({urls,au,nz,exam}))assert.deepEqual(saved[k],v,k)
console.log('APharmC · 14 source snapshots, 45 Australian rows, 4 NZ qualifications and two exam weight tables verified')
