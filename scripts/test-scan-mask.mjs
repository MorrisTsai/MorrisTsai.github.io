import assert from 'node:assert/strict'
import {maskFiles,mask} from '../pr/mask.js'
import {needsScan,scanText} from '../pr/read-doc.js'
const student='Morgan Example'
const school='Example University'
for(const label of ['Student Name','Name of Student','Name','Applicant Name','Full Name','Employee Name','Surname','Candidate name','学生姓名','申請人姓名','姓名']){
 for(const separator of [': ','\t','：','\n','\n\n']){
  const [doc,cv]=maskFiles([label+separator+student+'\nFIT101 Accounting 6 HD',student.toUpperCase()+'\n2023-01 - 2024-12 Software Engineer'])
  assert(!/Morgan|Example/i.test(doc+cv),label+separator)
  assert(doc.includes('FIT101 Accounting 6 HD'))
  assert(cv.includes('2023-01 – 2024-12 Software Engineer'))
  assert.equal(mask(doc),doc)
 }
}
for(const name of ['EXAMPLE UNIVERSITY OF TESTVILLE','university of testville','Testville University','虛構大學','范例学院'])assert.equal(mask(name),'[学校]',name)
const [record,letter]=maskFiles(['Student Name: Li\nInstitution: '+school,'Li\nClinical Skills\nLinear Algebra\n'+school])
assert(!letter.includes('Example'))
assert(!letter.startsWith('Li'))
assert(letter.includes('Clinical Skills\nLinear Algebra'))
assert(!record.includes('Li'))
assert(!maskFiles(['學生姓名：測試甲','測試甲的成績單']).join('').includes('測試甲'))
const ops={paintImageXObject:11,paintInlineImageXObject:12}
const page=(type,args)=>({getOperatorList:async()=>({fnArray:[type],argsArray:[args]})})
const scan=page(11,['scan',1700,2200])
assert(await needsScan(scan,ops,''))
for(const footer of ['Page 1 of 2','P. 12','第 2 頁','3/5','1','Example Department\nPage 3','Scanned with test scanner']){
 assert(await needsScan(scan,ops,footer))
 assert(!await needsScan(page(11,['logo',240,240]),ops,footer))
 assert(!await needsScan(page(10,[]),ops,footer))
}
assert(await needsScan(page(12,[{width:810,height:1300}]),ops,'Page 1'))
assert(!await needsScan(scan,ops,'Academic Transcript\n'+'FIT101 Accounting 6 credits HD\n'.repeat(7)))
assert.equal(scanText('FIT101 Accounting 6 HD\nPage 1 of 2\n第 2 页'),'FIT101 Accounting 6 HD')
console.log('Labelled name masking, cross-file repeats, course retention, school headers, scanned PDFs, page numbers, searchable text and small logos passed')


import {scanCreditHints,applyCreditHint} from '../pr/ocr.js'
for(const [name,school] of [['姓 名：陳 小 明','虛構 測試 大 學'],['姓 名：陈 小 明','虚构 测试 大 学']]){
 const [a,b]=maskFiles([name+'\n'+school,'陳 小 明\n陈 小 明\n'+school])
 assert.equal(a,'[个人信息]\n[学校]')
 assert(!b.includes('測試')&&!b.includes('测试'))
 assert(!b.includes(name.slice(4).replaceAll(' ','')))
}
const line='FIT101 軟體工程 credits HD'
const reference='FIT101 x 6 credits HD'
const [hint]=scanCreditHints(line,reference)
assert.equal(hint.value,'6')
assert.equal(applyCreditHint(line,hint),'FIT101 軟體工程 6 credits HD')
assert.equal(applyCreditHint(line+'\n'+line,hint),line+'\n'+line)
assert.equal(applyCreditHint('FIT101 Biology 9 credits HD',hint),'FIT101 Biology 9 credits HD')
for(const second of [reference+'\n'+reference,reference.replace('HD','FAIL'),reference.replace('101','102'),'','FIT101 x 0 credits HD']){
 const [h]=scanCreditHints(line,second)
 assert(!h.value)
 assert.equal(applyCreditHint(line,h),line)
}
assert(!scanCreditHints(line+'\n'+line,reference).length)
assert(!scanCreditHints('FIT101 軟體工程 8 credits HD',reference).length)
console.log('CJK masking and credit confirmation boundaries passed')


import {scanUnitHints,applyUnitHint} from '../pr/ocr.js'
import {packages} from '../pr/tra-units.js'
const badScan='SIT40521 Certificate IV in Kitchen Management\nSITHCCC023 C\nSITHCCCO027 CT\nSITHCCCO030 RPL'
const matches=scanUnitHints(badScan)
assert.deepEqual(matches.map(h=>h.value),['SITHCCC027','SITHCCC030'])
assert.equal(matches.reduce(applyUnitHint,badScan),badScan.replaceAll('CCCO0','CCC0'))
for(const sample of ['SITHCCCO027 CT','SIT40521\nSIT30821\nSITHCCCO027 CT','SIT40521\nSITHCCC027 C\nSITHCCCO027 CT','SIT40521\nSITHCCCO027 CT\nSITHCCCO027 C','SIT40521\nSITHCCC027 CT','SIT40521\nSITHCCC0270 C','SIT40521\nSITHCCCO027 RPL']){
 assert.equal(applyUnitHint(sample,matches[0]),sample)
}
let eligible=0,suggested=0,total=0
for(const [id,pack] of Object.entries(packages)){
 for(const key of Object.keys(pack.units)){
  total++
  assert.deepEqual(scanUnitHints(id+'\n'+key+' C'),[])
  const corrupt=key.replace(/[01]/,n=>n==='0'?'O':'I')
  if(corrupt===key)continue
  eligible++
  const raw=id+'\n'+corrupt+' Not yet competent'
  const options=scanUnitHints(raw)
  if(!options.length)continue
  assert.equal(options.length,1)
  assert.equal(options[0].value,key)
  assert.equal(applyUnitHint(raw,options[0]),id+'\n'+key+' Not yet competent')
  suggested++
 }
}
console.log('Trade unit OCR', {total,eligible,suggested})

