import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import catalog from '../pr/catalog.json' with {type:'json'}
import labels from '../pr/labels.json' with {type:'json'}
import evidence from '../pr/evidence.json' with {type:'json'}
import {enrich} from '../pr/discover.js'
import {rules,evaluate,ruleVersion} from '../pr/rules.js'
import {materialField,confirmed} from '../pr/materials.js'
// Indexed by title independently of the production code mapping. Two more titles in farm PDF.
const titles=[
 "Management Consultant",
 "Construction Project Manager",
 "Program or Project Administrator",
 "Conference and Event Organiser",
 "Sales Representative (Industrial Products)",
 "Sales Representative (Medical and Pharmaceutical Products)",
 "Technical Sales Representatives nec",
 "ICT Account Manager",
 "ICT Business Development Manager",
 "ICT Sales Representative",
 "Aquaculture Farmer",
 "Beef Cattle Farmer",
 "Broadacre and Livestock Farmer",
 "Cotton Grower",
 "Crop Farmers nec",
 "Dairy Cattle Farmer",
 "Deer Farmer",
 "Field Crop Grower",
 "Flower Grower",
 "Fruit or Nut Grower",
 "Goat Farmer",
 "Grain, Oilseed or Pasture Grower",
 "Grape Grower",
 "Livestock Farmers nec",
 "Mixed Crop and Livestock Farmer",
 "Mixed Crop Farmer",
 "Mixed Livestock Farmer",
 "Mixed Production Farmers (nec)",
 "Pig Farmer",
 "Poultry Farmer",
 "Sheep Farmer",
 "Sugar Cane Grower",
 "Turf Grower",
 "Vegetable Grower",
 "University Lecturer",
 "Architectural Draftsperson",
 "Civil Engineering Draftsperson",
 "Fashion Designer",
 "Graphic Designer",
 "Illustrator",
 "Industrial Designer",
 "Interior Designer",
 "Jewellery Designer",
 "Landscape Architect",
 "Multimedia Designer",
 "Photographer",
 "Web Designer",
 "Apiarist",
 "Horse Breeder"
]
const rows=[['版本','職業','核對欄位','來源']]
const remaining=new Set(titles)
let fields=0,materials=0,tests=0
for(const [id,item] of catalog.occupations.entries()){
 const x=enrich(item,labels[id],id)
 for(const g of rules(x,evidence)){
  const index=titles.indexOf(x.name)
  const fs=g.fields.filter(f=>f.key.startsWith('vetList'))
  if(g.a!=='VETASSESS'||index<0){assert.equal(fs.length,0,x.name);continue}
  assert(remaining.delete(x.name))
  const design=index>=35&&index<47
  const farm=index>=10&&index<34||index>=47
  const count=index===2||index===3
  const source=design?g.links.find(s=>s.endsWith('my-professional')):g.links.find(s=>s.endsWith('.pdf')&&/Form|Template/.test(s))
  assert(source,x.name)
  assert.equal(fs.length,design||farm||count?3:2,x.name)
  fields+=fs.length
  const base={authority:g.name,vet_published:'published',vetListMode:'link',vetListCount:'3'}
  const checks=fs.filter(materialField)
  materials+=checks.length
  for(const f of checks)base[f.key]='yes'
  function run(override={}){
   const p={...base,...override}
   const get=()=>evaluate(x,p,evidence).find(r=>r.name===g.name)
   const result=get()
   for(let n=1;n<3;n++)assert.deepEqual(get(),result)
   tests++
   return result.issues.filter(issue=>fs.some(f=>issue.includes(f.label)))
  }
  assert.deepEqual(run(),[],x.name)
  for(const f of checks){
   for(const v of ['','no'])assert.equal(run({[f.key]:v}).length,1,f.label)
   assert(evaluate(x,base,evidence).find(r=>r.name===g.name).details.includes(confirmed+' · '+f.label))
  }
  if(design){
   assert.equal(run({vetListMode:''}).length,1)
   assert.deepEqual(run({vetListSize:'5.1'}),[])
   for(const v of ['','0','-1','5.01','NaN','Infinity','0.0001','5'])
    assert.equal(run({vetListMode:'files',vetListSize:v,vetListLink:'no'}).length,['5','0.0001'].includes(v)?0:1)
  }
  if(count)for(const v of ['','0','2','3.5','4'])assert.equal(run({vetListCount:v}).length,v==='4'?0:1)
  if(index===34)assert.deepEqual(run({vet_published:'exception',vetListResearch:'no',vetListAccess:'no'}),[])
  rows.push([ruleVersion,x.name,fs.map(f=>f.key).join(' / '),source])
 }
}
assert.deepEqual([...remaining],['Broadacre and Livestock Farmer','Field Crop Grower','Mixed Production Farmers (nec)'])
const alias=catalog.occupations.find(x=>x.name==='Grain, Oilseed or Pasture Grower')
assert.equal(alias.codes['2013'],'121214')
rows.push([ruleVersion,'Field Crop Grower','121214 紐西蘭別名，沿用同一筆農場核對','https://www.vetassess.com.au/check-my-occupation/professional-occupations/grain-oilseed-or-pasture-grower-field-crop-grower'])
for(const [title,code] of [['Broadacre and Livestock Farmer','121711'],['Mixed Production Farmers (nec)','121799']]){
 assert(!catalog.occupations.some(x=>Object.values(x.codes).includes(code)))
 rows.push([ruleVersion,title,code+' 不在一般清冊，未套用相近代碼','https://www.vetassess.com.au/sites/default/files/2023-11/DAMA_East-Kimberely.pdf#page=2'])
}
assert.equal(fields,129)
assert.equal(materials,103)
writeFileSync(join(process.argv[2]||'../Migration/validation','RewardSchool-vet-activities.csv'),'\ufeff'+rows.map(row=>row.map(s=>JSON.stringify(s)).join(',')).join('\r\n'))
console.log(ruleVersion,{fields,materials,tests})

