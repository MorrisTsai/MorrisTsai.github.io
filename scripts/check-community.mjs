import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const hashes={
 "CWA-community-worker.html": "3CC1E005DD4B3E8F98DFD757D70EEC6576B18FA96CDC65846B5F63B48130D40B",
 "CWA-disability-services-officer.html": "0FC822E20FC46CBC8A5430FA0C967BF26DA444EB6CA379DA85EAF4CC1FEF18B6",
 "CWA-family-support-worker.html": "DE88BAF65032FEE2D4DFD45C07B6FB5996DB482FD6722D55501D18EB8FCBE2E3",
 "CWA-residential-care-officer.html": "CD08E9B2D1686A24BE48EFC8E19181D300D932334DCB55330BEA04D3E4F5D1FE",
 "CWA-skills-assessment-faqs.html": "B9F580409073DF11B5F5F4598EB6DC6505419404617CE6C3A5AABE5061B1BDDE",
 "CWA-welfare-centre-manager.html": "8A24AACA43E78EB465A72CD486354EEF62C8C24BA27F1071B11A290AAFBDCB31",
 "CWA-welfare-worker.html": "C5873B768A2183E96A1A25842F7D0F836A1B4806D8CEDA33F5575F9797A94A92",
 "CWA-youth-worker.html": "3E7FB91D30E9710F6D4C06CF0CB5EBD5982F2A242364DB405AB292F6042A050C"
}
for(const [file,digest] of Object.entries(hashes)){
 const body=readFileSync(join(process.argv[2],'org',file))
 assert.equal(createHash('sha256').update(body).digest('hex').toUpperCase(),digest,file)
 const text=body.toString().replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ')
 const check=re=>assert.match(text.match(re)?.[0]||'',re,file+' '+re)
 if(file.includes('faqs')){check(/statutory declaration/i);continue}
 check(/30 hours or more per week/i)
 check(/within 3 years of application/i)
 check(/within a period of 12 months/i)
 check(/Listening 58, Speaking 76, Reading 59, Writing 69/)
 check(/Listening 24, Speaking 23, Reading 24, Writing 27/)
 if(file.includes('manager')){
  check(/within the last 5 years/i);check(/within the last 2 years/i);continue
 }
 check(/maximum of 40% RPL/i)
 check(/within the last 18 months/i)
 check(/less than 4 years old/i)
 if(file.includes('youth'))check(/no less than 400 hours/i)
}
console.log('CWA official snapshots · 7 occupation pages and evidence FAQ verified')
