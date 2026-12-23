import assert from 'node:assert/strict'
import data from '../pr/catalog.json' with {type:'json'}
import index from '../pr/search-index.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {ruleVersion} from '../pr/rules.js'
import {initialise,analyse,prepare} from '../pr/assessment-record.js'
const all=data.occupations.map((x,i)=>enrich(x,labels[i],i))
initialise(all,index,evidence)
const trades=all.filter(x=>x.authorities.some(a=>a.startsWith('TRA')))
assert.equal(trades.length,138)
const chef=trades.find(x=>x.name==='Chef')
const profile=g=>({traPath:'jrp',psa:'yes',...Object.fromEntries(Object.entries({psaDate:'2024-01-01',jreDate:'2025-01-01',jrpStart:'2025-01-01',jrpAt:'2025-12-31',leave:0,prior:0,stage:'final',...g}).map(([k,v])=>['gate_TRA_'+k,String(v)]))})
const confirmed={jrId:'1',jrKind:'employee',jrRegistered:'2025-01-01',jrApproved:'yes',jrWeeks:3,jrPay:'yes',jrNet:'yes',jrEvr:'yes',relevant:'yes',proof:'yes'}
const line=(x,h=19,span='2025-01-01 - 2025-12-31')=>span+' '+x.name+' paid '+h+' hours per week in Australia'
const run=(d=[confirmed],g={},lines=d.map(()=>line(chef)),x=chef)=>analyse(x,{...profile(g),authority:x.authorities.find(a=>a.startsWith('TRA'))},prepare('',lines.join('\n')),{asOf:'2026-11',decisions:d})
const correct='2025-12-29 至 2026-01-04',early='2025-12-01 至 2025-12-30',late='2026-01-01 至 2026-01-07'
const withPay=jrFinalPeriods=>({...confirmed,jrFinalPeriods})
export {evidence,ruleVersion,trades,chef,profile,confirmed,line,run,correct,early,late,withPay}

