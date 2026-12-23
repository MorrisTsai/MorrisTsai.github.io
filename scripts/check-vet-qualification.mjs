// This page is separate from the 362 occupation sheets. Check the timing
// clauses as well as the dates used by the executable case in the test.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const url='https://www.vetassess.com.au/nominate-an-occupation'
const file=process.argv[2]
assert(file,'Use --live or supply the saved qualification guidance HTML')
async function read(){
 if(file!=='--live')return readFileSync(file,'utf8')
 const r=await fetch(url,{signal:AbortSignal.timeout(30000)})
 assert(r.ok,'VETASSESS HTTP '+r.status)
 return r.text()
}
const s=(await read()).replace(/<[^>]*>|&(?:nbsp|#160);/gi,' ').replace(/\s+/g,' ')
const checks={
 diploma:/Australian Graduate Diploma or comparable overseas postgraduate diploma.{0,90}sub-degree qualifications.{0,90}Australian Bachelor degree/i,
 bachelor:/AQF Graduate Diploma level cannot be used.{0,110}minimum of an AQF Bachelor level degree/i,
 window:/qualifying period must generally fall within the 10 years before applying/i,
 exception:/case-by-case basis.{0,70}continuous period of employment extending into the last 10 years/i,
 example:/Qualifying Period: 10 January 2019 .{1,12} 09 January 2020.{0,60}Date Deemed Skilled: 10 January 2020 \(date after the Qualifying Period is met\)/i,
 advice:/Points Test Advice: 10 January 2020 .{1,12} 9 January 2025 \(5 Years\)/i,
 renewal:/For renewal applications,.{0,200}lodgment date of the renewal application/i,
 reassessment:/For reassessment applications,.{0,200}lodgement date of the reassessment application/i,
 appeal:/review or appeal application is overturned.{0,260}lodgement date of the initial application/i,
 B:/Group B: Five years of relevant employment,.{0,55}one year of highly relevant employment.{0,60}last five years/i,
 CDF:/Groups C, D and F: Three years of relevant employment,.{0,55}one year of highly relevant employment.{0,60}last five years/i,
 leave:/Only periods of leave on full pay may be counted/i,
 hours:/Irregular work periods that average out to 20 hours per week over a year will not be considered/i
}
const missing=Object.entries(checks).filter(([,r])=>!r.test(s)).map(([name])=>name)
assert.deepEqual(missing,[],'Review '+url+' · '+missing.join(', '))
console.log('VETASSESS qualifying period, '+Object.keys(checks).length+' source checks passed')
