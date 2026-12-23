import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {sources,activities} from '../pr/naati.js'
const expected=[
 "58b2554c245c6cc300a3afc256a080c83113f5dedae6e08b2e518700a2cdfabe",
 "6fec987fe2a1adc3fcfb6b18706788beed6f47b9a774ee0e66ac0731fff63a55",
 "2f8770c20800057ffc16ac512491e474f3343c92234e27b17a88aa7cc63abfa6",
 "544aac8d723cd07df5462f1c22aff8e81f9fd10acdf9bd8cac18161560ee3904",
 "d8b939dda8ae89779d99f62cbd3d461c4d14cb0940e507480ec17b10f87e2352",
 "76bfcc18c59f21be840a91b9d9a49d63e431438394a750e60eb1c8e7ca506a07",
 "3e68ad8b5bdba6016f5d1056e32f9524a25eb55c6ec5afe04bc5e29c78f2c6e4",
 "1a89819a6d66de2b08d447f36db1e35bbecb98aac2397bb1bb1160b19498f4d7",
 "bd77d82c60ec828001539635fda0111acefa7e835373fa09339bc728b18f5225",
 "e90d374bb3c9bf9344603a6724928f5078e28bf6d50fb3e6971a8909831d32bc",
 "1effa441b9cae8692721b11b8c189d3dc9fa1a2190093834fbfc960b9a3033b9",
 "808f55f152bb35c651339cd828b5d1a60eec1182ded1aaba6ece82a98c03b02d",
 "b62ab27ec8b7812bdc7c76725770b70fce77b2e717ece00725375874b54863b7",
 "022eba3d168a19aa889eaad9e61c0fb0bc2ad0ed716489875deedcc35aa04656",
 "44941fa40b47a3a7a43c445e34ba028b8db34f3c84a7cb2a27087776e0de6b02",
 "bd8a8599bc3c17dd52e71e458ca36306589dc2e99f173d338f1e00cf5eb84239",
 "0e1ab2047581a734324ff9d1ca9b88c957d78441b08fd6074cab9060ac10af3d",
 "6e48149b79427e01ba7b94ed7d6342354242f1d4e249c7c79d47ba98a3639115",
 "916027ad681291169ba75a4d5fdddee50733071303c838c940234e69414715e5"
]
assert.deepEqual(sources,[
 "https://www.naati.com.au/migration-assessments/",
 "https://www.naati.com.au/wp-content/uploads/2023/08/Application-Assessment-of-Educational-Qualifications-Skilled-Employment.pdf",
 "https://www.naati.com.au/certification/prerequisites-training/",
 "https://www.naati.com.au/certification/recertification/",
 "https://www.naati.com.au/certification/ct/",
 "https://www.naati.com.au/certification/cpi/",
 "https://www.naati.com.au/certification/cpi-auslan/",
 "https://www.naati.com.au/certification/cpdi/",
 "https://www.naati.com.au/certification/ci/",
 "https://www.naati.com.au/certification/ci-auslan/",
 "https://www.naati.com.au/certification/cshi/",
 "https://www.naati.com.au/certification/cshi-auslan/",
 "https://www.naati.com.au/certification/csli/",
 "https://www.naati.com.au/certification/csli-auslan/",
 "https://www.naati.com.au/certification/cci/",
 "https://www.naati.com.au/certification/cci-auslan/",
 "https://www.naati.com.au/certification/",
 "https://www.naati.com.au/certification/prerequisites-training/language-proficiency/",
 "https://www.naati.com.au/wp-content/uploads/2023/08/English-proficiency-test-scores-for-each-credential-type-2.pdf"
])
for(const [i,url] of sources.entries()){
 const bytes=readFileSync(process.argv[2]+'/org/NAATI-'+i+(url.endsWith('pdf')?'.pdf':'.html'))
 assert.equal(createHash('sha256').update(bytes).digest('hex'),expected[i],url)
 const page=bytes.toString().replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')
 if(i===3)for(const k of Object.keys(activities))assert(page.includes(k[0]+'.'+k.slice(1)+' '),k)
 if(i>=4&&i<=15)for(let n=1;n<=(i>=10?5:4);n++)assert(new RegExp(n+' (?:&#8211;|–) ').test(page),url+' '+n)
}
console.log('NAATI · 19 official snapshots, 12 credential pages, 54 pathway headings and 40 PD codes checked')
