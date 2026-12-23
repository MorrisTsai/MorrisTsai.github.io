// Read-only checks for the published timing clauses. Changes require human
// review. Never replace a rule automatically from a live response.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {validitySources} from '../pr/criteria.js'
const input=process.argv[2]
assert(input,'Supply a snapshot directory or --live')
const clauses={
 ANMAC:[/confirm the validity period .2 years from the date of issue/i],
 AMSA:[/final migration skills assessment letter.\s+Your letter is valid for 3 years/i],
 IPA:[/a skills assessment is valid for a period of three years from the date of the assessment/i],
 TRA:[/assessments issued by TRA or a TRA approved RTO.{0,180}must be no older than three years from the date of issue/i],
 ACS:[/suitable outcomes are valid for 2 years/i],
 APC:[/no expiry date for the skills assessment certificate/i],
 VETASSESS:[/VETASSESS skills assessments are currently valid for three years from the issue date/i],
 AACA:[/valid for a period of 3 years from the date of issue.{0,8}or a shorter validity period/i],
 ADC:[/skills assessment is valid for three years from the date of issue/i,/ANZSCO letter.{0,24}valid for three years/i],
 AIQS:[/2 years from the date on your assessment letter/i,/subsequent assessment letters.{0,120}validity period will reset/i],
 AITSL:[/AITSL skills assessment outcome is valid for the period shown on the outcome statement/i],
 ISNSW:[/ISNSW skills assessments are valid for two \(2\) years from the date of issue/i]
}
async function source(a){
 if(input!=='--live')return readFileSync(join(input,a+'.html'),'utf8')
 const url='https://'+validitySources[a]
 if(['AMSA','ANMAC','IPA'].includes(a)){
  // These sites can send an empty response to Node fetch.
  const command=`$ErrorActionPreference='Stop'
   $r=Invoke-WebRequest -Uri $env:VALIDITY_URL -TimeoutSec 30
   if($r.StatusCode -ne 200 -or $r.BaseResponse.RequestMessage.RequestUri.Scheme -ne 'https' -or ($r.BaseResponse.RequestMessage.RequestUri.Host -replace '^www[.]','') -ne (([uri]$env:VALIDITY_URL).Host -replace '^www[.]','')){throw 'Check response and redirect'}
   $r.Content`
  return execFileSync('pwsh',['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,encoding:'utf8',maxBuffer:4*1024*1024,timeout:40000,env:{...process.env,VALIDITY_URL:url}})
 }
 const r=await fetch(url,{signal:AbortSignal.timeout(25000)})
 if(r.status!==200)throw Error('HTTP '+r.status)
 if(new URL(r.url).hostname.replace(/^www\./,'')!==new URL(url).hostname.replace(/^www\./,''))throw Error('Unexpected redirect')
 return r.text()
}
async function read(a){
 try{return await source(a)}
 catch(e){
  if(input!=='--live'||!/timed? ?out|timeout|fetch failed|canceled|HTTP 5\d\d/i.test(e.message))throw e
  console.warn(a,'retrying temporary network failure')
  return source(a)
 }
}
const failures=[]
for(const [a,patterns] of Object.entries(clauses)){
 try{
  const text=(await read(a)).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>|&nbsp;|&#\d+;/g,' ').replace(/\s+/g,' ')
  if(!text.trim())throw Error('Empty source')
  for(const [i,pattern] of patterns.entries()){
   if(!pattern.test(text))throw Error('Check clause '+(i+1)+' against published guidance')
   assert(!pattern.test(text.replace(/\b(two|three|2|3|no expiry|the period shown|will reset)\b/gi,'changed')),a+' regression guard')
  }
  console.log(a,'verified',patterns.length)
 }catch(e){failures.push(a+' '+e.message+' https://'+validitySources[a])}
}
if(failures.length)throw Error(failures.join('\n'))
