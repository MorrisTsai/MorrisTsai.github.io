import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const hashes=[
 "0b7c937efd46566efc0ce78a81659ed16eb42a77ff3271b912cee511f192734e",
 "19fb1f2bc03e7d9b5164c30b5505a3dfd0789ff78bf8c685c42974d8e9160f56",
 "6c027d36da9c28a2cbf77e936164d54effc9fad42f99371ee0ffd073f4f34d4f",
 "b659cf8116698194f3b5ff8f00f07d18e5280e5740d17985cb237f023afae381",
 "8a36d9fcd1aebedf6e3efb1d8984cf12005e3c387194ad09ec28748cef9a5c8f",
 "3e65ae2b1ff7ca3fccf889a8508259a3a19d74b14e0724c9fbafa316d8c190bd",
 "208f023d82216eec551a74526ddee90ec7ad84f22b40f1b43d8b66aeeefbf793",
 "35166f2615d4432764b37b976a5126de1a3f480ce363bb8c4c100f489103f117",
 "1ece3d363bf42f5ffcbd826af4872d037c95b1136aaa743548f748a7b0ad55a5",
 "ba72ea9651bcbc79577d9850e4516f2b9042d003b2ce1bab236a47f29061632b",
 "74e90bf6300cf46aeaedf8b4e2642cd13dbeb9f4c9c28179b39e56c0b37917e7",
 "b1d0946e43621e4c9e11ff74da82d9fb8d303b7b22553277137ec5c2ead07dfc",
 "807be2d3660536f8254d418cacbf6addb39e046030315fed2cbeff679d196aa3",
 "9d4aa76767e07e58a7fc801687df12b26df65b4a79a6cb78c5f674da64355b6f",
 "fc055eebd9edcc086e04ac682cba6847ff2d8571e35678fb50c8b60a90030e34",
 "020a8d9a140cbc473b2f48dd6e83fad0d6b66cf8f6e5f0cb6c1e015707119983",
 "71b540969ef0d16ae3a65ccd0ba824ba19d12715607db3428aba769ec1c47fd9",
 "a858d97e23377caa2e26996a2f475788b9ba6de19cc28c16cd6bc731df0ecf55"
]
const urls=[
 "https://www.adc.org.au/internationally-qualified-dental-practitioners/dentists/skills-assessment/",
 "https://www.adc.org.au/internationally-qualified-dental-practitioners/dentists/initial-assessment/",
 "https://www.adc.org.au/internationally-qualified-dental-practitioners/dentists/written-examination/",
 "https://www.adc.org.au/internationally-qualified-dental-practitioners/dentists/practical-examination/",
 "https://www.adc.org.au/internationally-qualified-dental-practitioners/additional-information/assessment-standards/",
 "https://www.adc.org.au/internationally-qualified-dental-practitioners/additional-information/frequently-asked-questions/",
 "https://www.adc.org.au/australian-program-accreditation/accredited-programs/accredited-programs-list/",
 "https://www.adc.org.au/wp-content/uploads/2026/07/ADC_Translation_Guides.pdf",
 "https://www.adc.org.au/wp-content/uploads/2026/06/ADC_Obtaining_-Professional_-References_v2.pdf",
 "https://www.adc.org.au/wp-content/uploads/2026/07/ADC_Initial_Assessment_Checklist.pdf",
 "https://www.dentalboard.gov.au/Registration/Overseas-Practitioner-Registration/Recognised-dental-practitioner-qualifications.aspx",
 "https://www.dentalboard.gov.au/Registration/Specialist-Registration.aspx",
 "https://www.dentalboard.gov.au/Registration/Specialist-Registration/Specialist-registration-FAQ.aspx",
 "https://www.dentalboard.gov.au/Registration/Specialist-Registration/Specialist-competencies.aspx",
 "https://www.adc.org.au/wp-content/uploads/2026/07/ADC_Written_Examination_Handbook_for_General_Dentistry.pdf",
 "https://www.adc.org.au/wp-content/uploads/2026/06/ADC_Practical_Examination_Handbook_General_Dentistry.pdf",
 "https://www.dentalboard.gov.au/Registration/Specialist-Registration/Qualification-equivalence-pathway",
 "https://connect.adc.org.au/initial-assessment/?id=&tab=tab-employment"
]
const pages=hashes.map((hash,i)=>{
 const bytes=readFileSync(process.argv[2]+'/org/ADC-'+i+(urls[i].endsWith('.pdf')?'.pdf':'.html'))
 assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,urls[i])
 return bytes.toString()
})
const clean=s=>s.replace(/<[^>]+>/g,' ').replace(/&rsquo;/g,"'").replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()
const overseas=pages[10].match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi).map(r=>r.match(/<td\b[^>]*>[\s\S]*?<\/td>/gi)?.map(clean)).filter(row=>row?.[2]==='Dentist'&&row[0]!=='Canada')
assert.equal(overseas.length,29)
assert.match(clean(pages[10]),/after 31 March 2010/)
assert.match(clean(pages[16]),/three - four equivalent full-time years/)
assert.match(clean(pages[17]),/not worked in the last 5 years/)
const specialties=['Dentist','Endodontics','Orthodontics','Periodontics','Prosthodontics','Special Needs Dentistry','Oral and Maxillofacial Surgery','Forensic Odontology','Oral Medicine','Paediatric Dentistry','Dento-Maxillofacial Radiology','Oral Surgery','Public Health Dentistry (Community Dentistry)','Oral and Maxillofacial Pathology']
for(const s of specialties)assert(clean(pages[11]).toLowerCase().includes(s.toLowerCase()),s)
// ADC's public directory loads after rendering. Snapshot all 9 columns of 48 of 64 rows.
// Check against the independently captured checksum of the rendered table.
const degree='Doctor of Clinical Dentistry'
const titles=[1,8,2,9,3,4,5].map(k=>degree+' in '+specialties[k])
const dict=[
 ['Adelaide University','Charles Sturt University','Griffith University','James Cook University','La Trobe University','Royal Australasian College of Dental Surgeons','Royal College of Pathologists of Australasia','University of Melbourne','University of Queensland','University of Sydney','University of Western Australia'],
 [...['Bachelor of Dental Surgery',...[1,2,3,4,5].map(i=>degree+' in '+specialties[i])].map(t=>t+' (Prior 1 January 2026, this program was delivered by University of Adelaide)'),'Bachelor of Dental Science','Bachelor of Dental Health Science/Master of Dentistry',degree+' (Endodontics)',degree+' in Periodontology','Bachelor of Dental Surgery','Bachelor of Dental Science (Honours)','Fellowship of the Royal Australasian College of Dental Surgeons (Oral and Maxillofacial Surgery)','Fellowship of the Faculty of Oral and Maxillofacial Pathology (Fellowship in Forensic Odontology)',...titles,'Doctor of Dental Surgery',degree+' in '+specialties[10],'Doctor of Dental Medicine',...[8,11,2,9,3,4,5].map(i=>degree+' ('+specialties[i]+')'),'Master of Dental Public Health'],
 ['5 years','3 years','4 years','3.5 years','1 year'],['Reaccreditation','Initial accreditation'],
 [...[2024,2026,2023,2022,2025,2027].map(y=>'1 January '+y),'31 March 2022'],
 [2030,2028,2027,2029,2031,2033,2032].map(y=>'31 December '+y),
 ['No','Yes'],['Approved'],specialties.map((s,i)=>i?'Dental Specialist in '+s:s)
]
const local='000000000 011010001 021010002 031001003 041010004 051022005 160031000 270023000 281043001 291054003 3a0023000 4b0055100 5c2022006 6d0032007 7e1054101 7f1054108 7g1054102 7h1054109 7i1054103 7j1054104 7k1054105 7l2000000 8b0000000 8m106200a 8e1022001 8f1002008 8g1062002 8i1022003 8j1062004 8k1022005 8n3100100 981001101 9o1010008 9p105400b 9q1010002 9r1010009 9s1010003 9t1010004 9u1010005 9n2044000 9v401000c ae1054101 af1022008 ag1054102 ah1054109 ai1022003 aj1001004 an2016000'.split(' ').map(s=>Array.from(s,(c,i)=>dict[i][parseInt(c,36)]))
assert.equal(JSON.stringify(local).split('').reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261),266176315)
const file=new URL('../pr/dental-programs.js',import.meta.url)
if(process.argv.includes('--generate'))writeFileSync(file,'// Generated by scripts/check-dental.mjs from ADC and Dental Board snapshots\n'+Object.entries({urls,local,overseas,specialties}).map(([k,v])=>'export const '+k+'=[\n'+v.map(a=>JSON.stringify(a)).join(',\n')+'\n]\n').join(''))
const saved=await import(file)
for(const [k,v] of Object.entries({urls,local,overseas,specialties}))assert.deepEqual(saved[k],v,k)
console.log('ADC · 18 snapshots, 48 rendered programs, 29 overseas entries and 13 specialties verified')
