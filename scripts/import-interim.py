# Reproduce DA 26/06/00293 from both printed copies, pp. 18–36 and 36–54.
# uv run --with pymupdf==2.2 --with pillow --with numpy scripts/import-interim.py report.pdf [--apply]
import sys,hashlib,json,re
from pathlib import Path
import pymupdf as fitz
src=Path(sys.argv[1])
digest=hashlib.sha256(src.read_bytes()).hexdigest()
assert digest=='f7e8bd8fdc9c123ea83ece7e65b62314aefc8851c7cac41d30b110e1734777ec'
d=fitz.open(src)
from PIL import Image
import numpy as np
def page(j):
 pix=d[j-1].get_pixmap(matrix=fitz.Matrix(2,2))
 return Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
def group(xs):
 return [int(t.mean()) for t in np.split(xs,np.where(np.diff(xs)>1)[0]+1) if len(t)]
def grid(j):
 im=page(j)
 a=np.array(im.convert("L"))<100
 ys=group(np.where(a[:,350:930].sum(axis=1)>560)[0])
 return im,a,ys
from collections import Counter
c=Counter()
data=[]
def glyphs(a):
 xs=np.where(a.any(axis=0))[0]
 out=[]
 for r in np.split(xs,np.where(np.diff(xs)>1)[0]+1):
  if len(r):
   b=a[:,r]
   b=b[b.any(axis=1)]
   out.append((b.shape,b.tobytes()))
 return out
for j in range(18,55):
 im,a,_=grid(j)
 for k in [0,1]:
  if k==0 and j>36 or k==1 and j<36:continue
  shift=16*k
  top=251 if j==18 else 634 if j==36 and k else 125
  end=482 if j==36 and not k else 1600
  ys=group(np.where((np.array(im.convert('L'))[:,350:790]<180).sum(axis=1)>410)[0])
  ys=[v for v in ys if top-2<=v<end+2]
  if ys and ys[0]>top+2:ys.insert(0,top)
  for s,e in zip(ys,ys[1:]):
   aa=a[s+3:e-2,320+shift:395+shift]
   left=glyphs(aa[:np.where(aa.any(axis=1))[0][0]+19])
   if not left:left=glyphs(a[e-27:e-2,320+shift:395+shift])
   right=glyphs(a[s+3:e-2,880+shift:996+shift])
   c.update(left+right)
   data.append((j,k,s,left,right))
def vec(g):
 shape,b=g
 return np.asarray(Image.frombytes('L',shape[::-1],b).point(lambda a:a*255).resize((12,16)),dtype=float)/255
gs=[g for g,n in c.most_common()]
vectors=np.array(list(map(vec,gs)))
seeds=[189,0,8,26,21,18,150,141,194,25,28]
key='0123456789<'
pred=np.array([np.argmin(np.sum((vectors[seeds]-v)**2,axis=(1,2))) for v in vectors])
mapping={g:key[n] for g,n in zip(gs,pred)}
def num(g):return ''.join(mapping[a] for a in g)
# Visually checked digit atlas for this exact scan. The narrow zero in
# 254499 (pages 20 and 38) is closer to a six after thresholding.
assert len(gs)==645
for i in [560,611]:mapping[gs[i]]='0'
tables=[{},{}]
for j,k,y,l,r in data:
 if (j,y) in [(21,1071),(40,125)]: # Not Specified, note 2
  assert num(r)=='310'
  continue
 visa='189' if (j,y)<[(21,1101),(40,154)][k] else '190' if (j,y)<[(28,1231),(47,573)][k] else '491'
 code=num(l)
 assert re.fullmatch('[1-9][0-9]{5}',code) and (code,visa) not in tables[k]
 assert num(r)=='<5' or int(num(r))>=5
 tables[k][code,visa]=(num(r),j)
a,b=tables
assert len(a)==len(b)==840 and list(a)==list(b)
assert a['254499','189']==('1509',20)
assert a['261313','190']==('712',26)
grants={}
for pair,(value,j) in a.items():
 assert b[pair][0]==value
 code,visa=pair
 grants.setdefault(code,{})[visa]={'value':value,'page':j,'repeat':b[pair][1]}
print(Counter(v for c,v in a))
interim=dict(release='DA 26/06/00293',url='https://www.homeaffairs.gov.au/foi/files/data-request-2026/da-260600293-document-released.PDF',sha256=digest,start='2025-07-01',end='2026-05-31',grants=grants)
path=Path(__file__).resolve().parents[1]/'pr/grants.json'
stats=json.loads(path.read_text(encoding='utf-8'))
if '--apply' in sys.argv:
 stats['interim']=interim
 path.write_text(json.dumps(stats,ensure_ascii=False,indent=1)+'\n',encoding='utf-8',newline='\n')
else:assert stats['interim']==interim
