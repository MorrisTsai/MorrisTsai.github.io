import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {socialLinks} from '../pr/social.js'
import {socialPrograms} from '../pr/social-programs.js'
const hashes={
 "AASW-105.pdf": "2792B8DE8C1CD61673A56523291D38E405A4269AB304B699EE20C2E375B9205C",
 "AASW-107.pdf": "CEAEC89E420E8C5DFB36A9966490421A02D7C774893F410C3BE721501BAB7C2D",
 "AASW-108.pdf": "DDFA4EEA331385321BF983A452EEF8F801593E9FC741C5F155DB72C48104CBFB",
 "AASW-109.pdf": "28B2EE424CB85E1C93405329B4A5E7EFC2BB2D16925CB7041A729F382DD9350F",
 "AASW-110.pdf": "10810E632EF3036D0D38867052E8286D4FB625DEE708C52F2DEEDA8DACC2908A",
 "AASW-111.pdf": "627537DB533CB95E44D3BAA0937BB587186F2765C12F3555BB5B22831A7B499D",
 "AASW-112.pdf": "4CD72FFC8DB65B3DF244D329C5CC928CC5B534550AFEF77E39E33E42D5B850B7",
 "AASW-113.pdf": "1CA5F82546881953C6BB337BC881DF13E14882146714DC866F458366698A392A",
 "AASW-84.html": "A930A52C58894C71643DE3096F3CE280A5A4FBDD7AF17D4764B1CDD0043150E7",
 "AASW-85.html": "63354F9E4350461EB2AE129B235A657876BB3E62A68ACFFC6E005898D545C509",
 "AASW-86.html": "905EABB990A2DD10CC7104A5855C93E911AF115455581186138F241541614179",
 "AASW-87.html": "670BAC1357E866B1EE7F61C670A0D2ED5BB1751AFB04A0597D03CB24169A5802",
 "AASW-88.html": "32668B51673E77614FB6DA4ED819BC5E2C17813CC0FE48F9ABF1EB809A4AE3B8",
 "AASW-89.html": "5F71ABAC11B30C60B062ADFDF3879AD70C8555F8B826DA40D738ECE93D4A4047",
 "AASW-93.html": "E66803DA0E8E4F1F93DF1025025B7FBFF63CE243D303EF9D9C0FEDF8FDA5A6A7",
 "AASW-nz37.pdf": "B6FA98B9AC4B649091DB7309D1217EE726584E40CA2F0679876AD7648A79435D",
 "AASW-nz38.pdf": "344001018C23981CFD0A70E007C680D0F7D77D1C343AA11018180E0D0F688FD2",
 "AASW-std.pdf": "16881120BD020102F3C1D1535E917BF0F31D58FCF4832D9B5C2D742096DE6173",
 "AASW-x100.pdf": "0C81A4E2231320E701D79FCE1FF9522E19033F3A1D3BC01A13F0C61AAE8AFABF",
 "AASW-x85.pdf": "40717B80A35A4B5A110B4976081C43BB2BBE903BBB18A31D7B1B6F042FDB28BE"
}
const digest=data=>createHash('sha256').update(data).digest('hex').toUpperCase()
const clean=t=>t.replace(/<[^>]*>/g,' ').replace(/&amp;|&#038;/g,'&').replace(/&nbsp;/g,' ').replace(/\u200b/g,'').replace(/\s+/g,' ').trim()
for(const [file,hash] of Object.entries(hashes)){
 const data=readFileSync(join(process.argv[2],'org',file))
 assert.equal(digest(data),hash,file)
 assert(socialLinks[file.slice(5).split('.')[0]].startsWith('https://'))
 if(!file.endsWith('html')){assert.equal(data.subarray(0,5).toString(),'%PDF-');continue}
 if(file==='AASW-93.html'){
  const rows=[]
  let state=''
  for(const [,tr] of data.toString().matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
   const cells=Array.from(tr.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),m=>m[1])
   if(cells.length!==3)continue
   state=clean(cells[0])||state
   for(const raw of cells[2].split(/<li\b[^>]*>/i).slice(1))rows.push([state,clean(cells[1]),clean(raw)])
  }
  for(const [i,r] of rows.entries())if(String(r)!==String(socialPrograms[i]))console.log(i,r.join(' '))
  assert.deepEqual(rows,socialPrograms.filter(([s])=>!s.startsWith('NZ')))
 }
}
assert.equal(Object.keys(hashes).length,Object.keys(socialLinks).length)
console.log('AASW + SWRB · 20 snapshots, 132 Australian program rows checked')

