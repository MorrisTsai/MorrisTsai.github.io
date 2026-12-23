// IDs refer to the SHA-256 pinned ACECQA CSV, excluding the header.
// Descriptive aliases are searchable, never proof of award or successor equivalence.
const rows=new Map()
function add(ids,kind,props={}){
 for(const id of ids){
  if(rows.has(id))throw Error('duplicate note '+id)
  rows.set(id,{kind,...props})
 }
}
add([7,8,1197,1198,1199],'transition')
add([48,49,55,58,59,75,76,83,105,106],'successor')
add([57,74],'currency')
add([136,137,138,139,315,1063,1064,1065,1066,1332],'queensland')
add([320,321,322,949,1162],'dates')
add([710,869],'exclusion')
add([1149],'conversion')
const codes={
 24:['CHC50302','10556ACT'],25:['CHC50908'],30:['CHC60399'],46:['10547'],50:['10553ACT'],
 56:['69906','69953'],68:['CN0323','CN232'],73:['69923','69952'],82:['CHC50399'],93:['30613QLD','30210QLD'],
 112:['403','403-3','403-4','403-5'],113:['430','430-3','430-4','430-5','0430'],345:['160110'],
 994:['6943'],1135:['50093'],1225:['BUEDUECH-01'],1248:['DECEC','DECCE'],1302:['EBEI']
}
for(const [id,list] of Object.entries(codes))add([+id],'codes',{codes:list})
add([11,12,13,174,188,233,244,245,247,251,253,328,335,337,338,340,341,342,343,398,420,434,435,436,437,438,670,671,672,673,674,700,701,702,703,704,705,706,707,708,709,893,897,899,900,901,902,903,983,1061,1079,1080,1089,1093,1095,1097,1098,1188,1346,1347],'names')
add([20,22,23,33,34,47,60,64,65,67,79,81,114,157,209,296,502,541,544,565,614,618,627,681,683,717,726,727,779,792,818,932,943,944,945,974,975,993,1000,1003,1010,1024,1027,1028,1101,1108,1110,1130,1227,1234,1254,1256,1277,1310],'names')
const named=(ids,...aliases)=>add(ids,'names',{aliases})
named([15,16,17,18],'Alphacrucis College')
named([177],'Australian Guild of Music Education Inc')
named([179,180],'Australian School of Business Pty Ltd','Australis Business School')
named([182,183,184,185,186,187],'Avondale University College','Avondale College')
named([190,191],'BBS Higher Education Pty Ltd')
named([297,298,299],'Crown Institute of Higher Education')
named([443,444,445,446,447,448,449,452],'University of Ballarat','School of Mines and Industries')
named([458,459,460],'Flinders University of South Australia')
named([522,523,524],'Holmesglen Institute of TAFE')
named([579],'Hartley College of Advanced Education')
named([791],'Darwin Institute of Technology')
named([800],'Nursery School Training College')
named([805],'Queensland College of TAFE')
named([840,841,842,843,844],'Ikon Institute')
named([934,935,936],'Southern Cross (Higher Education) Pty Ltd','Southern Cross Education Institute (Higher Education) Pty Ltd')
named([997],'Queensland Institute of TAFE')
named([1328,1329,1330,1331],'Western Australian Institute of Technology','WAIT')
add([762,1184,1320],'queensland')
add([967,968],'history')
export function reviewedNote(id,note){
 const record=rows.get(id)
 if(!record)return []
 const info={...record}
 const approval=note.match(/ACECQA (?:re)?assessed and (?:re ?)?approved this (?:program|qualification) (?:on )?(\d{1,2} \w+ \d+)/i)
 if(approval)info.date=new Date(approval[1]+' UTC').toISOString().slice(0,10)
 if(record.kind==='successor'){
  const codes=[...new Set(note.match(/CHC\d{5}/g))]
  if(codes.length<2)throw Error('missing replacement code '+id)
  info.chain=codes
 }
 const names=note.match(/formerly known by a different name: ([^.]+)/)
 if(names)info.aliases=names[1].split(' OR ')
 if(id===251||id===253)info.aliases.push('Batchelor Institute of Indigenous Tertiary Education')
 if(id===983)info.aliases.push('Macquarie University')
 const titles=note.replace(approval?.[0]||'','').replace(/^\.\s*/,'').match(/(?:[Aa]lso (?:be |previously )?known (?:as )?(?:the )?|was also known as )([^.]*(?:\.1959)?)/)
 if(titles&&!/different name|another name/i.test(titles[1])&&['names','codes','queensland'].includes(record.kind)&&!record.aliases){
  const values=titles[1].split(/'\s*(?:,|and |or )\s*'/).map(t=>t.replace(/^[:']|['.]$/g,'').replace(/(?: with |, | - )course codes?.*$/,'').trim()).filter(Boolean)
  if(values.length)info.titles=values
 }
 if([967,968].includes(id))info.aliases=["Melbourne Kindergarten Teachers' College",'Melbourne College of Advanced Education','University of Melbourne']
 if([1197,1198,1199].includes(id))info.aliases=['Adelaide University']
 if([7,8].includes(id))info.aliases=['University of South Australia']
 if(id===994)info.aliases=['NSW Colleges of TAFE','NSW Department of Technical and Further Education']
 if(id===614)info.aliases=['Martin College']
 if(id===1320)info.aliases=['New Zealand Career College Ltd']
 if(id===762)info.titles=['National Nanny Certificate']
 if(id===446)info.titles=['Post Graduate Diploma of Education Studies (Early Childhood)']
 if(id===800)info.titles=['Nursery School Diploma']
 if(id===1248)info.titles=['Diploma of Early Childhood Education and Care','Diploma of Early Childhood Care & Education']
 if(id>=1063&&id<=1066)info.aliases=['Christchurch College of Education']
 return [info]
}
