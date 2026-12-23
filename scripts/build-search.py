"""Build the offline finder index. Requires lxml, openpyxl and the source cache.
Run python scripts/build-search.py CACHE where CACHE contains abs1.xlsx (ABS
ANZSCO 2022 principal/alternative title index), abs-cache/YEAR-GROUP.html
(ABS unit group pages linked in labels.json), and vetc/SLUG.html (VETASSESS).
"""
import json, re, sys
from pathlib import Path
from collections import defaultdict, Counter
import lxml.html as html
import openpyxl

base = Path(__file__).resolve().parents[1] / 'pr'
cache = Path(sys.argv[1])
rows = json.loads((base/'catalog.json').read_text('utf8'))['occupations']
titles = defaultdict(list)
for code, title, kind, *_ in openpyxl.load_workbook(cache/'abs1.xlsx')['Table 1'].values:
    if re.fullmatch(r'\d{6}', str(code)):
        titles[code].append(title.strip())
stop = set('this that these those with from into other their under which where such including includes include may also must required registration licensing occupation group covers elsewhere classified occupations specialisations alternative title titles skill level related relevant work tasks accordance duties services using used needs various within through ensure ensures provide provides providing manages plans organises directs controls reviews australia zealand australian requirements activities performs oversees coordinates assists advises prepares develops maintains designs supports implements'.split())

def terms(s):
    return sorted(set(re.findall('[a-z]{4,}', s.lower())) - stop)

def clean(e):
    return ' '.join(e.text_content().split())

def profile(year, code):
    path = cache/'abs-cache'/f'{year}-{code[:4]}.html'
    if not path.exists():
        return [], []
    page = html.parse(str(path), html.HTMLParser(encoding='utf-8' if year=='2022' else None))
    if year == '2022':
        parts = []
        for e in page.xpath('//h2|//h3|//p'):
            if e.tag != 'p':
                if parts: break
                if clean(e).startswith(code): parts.append(code)
            elif parts and len(clean(e))>21:
                parts.append(clean(e))
        return titles[code], terms(' '.join(parts[1:]))
    text = page.getroot().text_content().replace('\xa0',' ')
    start = text.rfind(code)
    if start<0: return [], []
    section = re.split(r'\b\d{6}\b|Previous\s*Page|This page last updated',text[start+6:])[0]
    lines = [' '.join(s.split()) for s in section.splitlines() if s.strip()]
    desc, names = [], []
    listing = False
    for line in lines[1:]:
        if re.match('Alternative Title|Specialisation|Occupations in this group',line,re.I):
            listing=True
        elif line.startswith('Skill Level'): listing=False
        elif len(line)>65 or line.endswith('.'):
            listing=False
            desc.append(line)
        elif listing and len(line)>2: names.append(line)
    return names, terms(' '.join(desc))

def vet(row):
    if row.get('conflict') or len(row['pages'])!=1: return []
    path=cache/'vetc'/(row['pages'][0]['slug']+'.html')
    page=html.parse(str(path))
    blocks=[]
    for e in page.xpath('//p|//h3|//h4'):
        if not re.search(r'\bhighly relevant tasks\b',clean(e),re.I):continue
        ul=e.getnext()
        if ul is not None and ul.tag=='ul':blocks.extend(map(clean,ul.xpath('./li')))
    return terms(' '.join(blocks))

data=[]
for row in rows:
    year=max(row['codes'])
    code=row['codes'][year]
    # Verified identical titles in ABS 2022. Search only, leave visa codes unchanged.
    if code in ('134214','134299'): year='2022'
    names, words=profile(year,code)
    if not words and not names: raise ValueError(row['name'])
    names=sorted(set(n for n in names if n.lower()!=row['name'].lower()))
    data.append(dict(code=code,year=year,aliases=names,abs=words,vet=vet(row)))
print('missing',[(r['code'],x['name']) for r,x in zip(data,rows) if not r['abs'] and not r['aliases']])
print('coverage',[(k,sum(bool(x[k]) for x in data),sum(len(x[k]) for x in data)) for k in ('aliases','abs','vet')])
(base/'search-index.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
