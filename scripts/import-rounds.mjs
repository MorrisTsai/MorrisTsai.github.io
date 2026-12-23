// Local staging page. Accept only the public occupation and score columns.
import {createServer} from 'node:http'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const address='http://127.0.0.1:8192'
const page='<!doctype html><meta charset="utf-8"><title>SkillSelect 表格核对</title><h1>核对邀请轮次</h1><form method="post"><label>官方轮次 JSON<textarea rows="14" cols="80" name="tables"></textarea></label><button>校验并暂存</button></form>'
const server=createServer(async(req,res)=>{
 res.setHeader('Content-Type','text/html;charset=utf-8')
 if(req.headers.host!=='127.0.0.1:8192'||req.url!=='/'){res.writeHead(404);res.end();return}
 if(req.method==='GET'){res.end(page);return}
 try{
  assert(req.method==='POST'&&req.headers.origin===address)
  let body=''
  for await(const chunk of req){body+=chunk;assert(body.length<500000)}
  const input=JSON.parse(new URLSearchParams(body).get('tables'))
  const data=Object.create(null)
  let n=0
  for(const [day,rows] of Object.entries(input)){
   assert(/^\d{1,2} [A-Za-z]+ 20\d\d$/.test(day)&&Number.isFinite(Date.parse(day)))
   const table=data[day]=Object.create(null)
   for(const row of rows){
    assert([2,3].includes(row.length))
    const name=row[0].replace(/[\u200b-\u200f]/g,'').replace(/\s+/g,' ').trim()
    assert(name.length&&name.length<180&&!table[name]&&!/[<>]/.test(name),'duplicate or invalid name '+name)
    const scores={}
    for(const [i,value] of row.slice(1).entries()){
     if(/^N\/A\*?$/.test(value))continue
     assert(/^\d{2,3}$/.test(value)&&+value>=65&&+value<=150,'invalid score '+name)
     scores[i?'491F':'189']=+value
    }
    if(Object.keys(scores).length){table[name]=scores;n++}
   }
  }
  assert(n>0)
  writeFileSync('rounds-candidate.json',JSON.stringify(data,null,1)+'\n')
  res.end('已暂存 '+Object.keys(data).length+' 轮，共 '+n+' 行。请核对后再更新。')
  server.close()
 }catch(e){res.statusCode=400;res.end('校验失败 '+String(e.message).replace(/[<>]/g,'')+page)}
})
server.listen(8192,'127.0.0.1',()=>console.log(address))
