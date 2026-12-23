"""Verify the information sheets linked by occupations without a static major list."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import hashlib, json, re, sys, urllib.request
import pymupdf
from lxml import html

base = Path(__file__).resolve().parents[1] / 'pr'
cache = Path(sys.argv[1])
dest = cache/'vet-sheets'
dest.mkdir(exist_ok=True)
pages = json.loads((base/'evidence.json').read_text(encoding='utf8'))['pages']
catalog = json.loads((base/'catalog.json').read_text(encoding='utf8'))
codes = {page['slug']:item['codes'] for item in catalog['occupations'] for page in item['pages']}
def inspect(key):
    tree = html.parse(str(cache/'vetc'/(key+'.html')))
    refs = set(tree.xpath('//a[starts-with(@href,"/information-sheet/")]/@href'))
    if not refs:
        raise ValueError(key)
    result = []
    for ref in sorted(refs):
        if not re.fullmatch(r'/information-sheet/\d+/20(?:13|22)-anzsco',ref):
            raise ValueError(ref)
        url = 'https://www.vetassess.com.au'+ref
        path = dest/(key+'-'+ref.split('/')[-1][:4]+'.pdf')
        if not path.exists() and '--fetch' in sys.argv:
            with urllib.request.urlopen(url, timeout=25) as response:
                raw = response.read()
            if not raw.startswith(b'%PDF'):
                raise ValueError(url)
            path.write_bytes(raw)
        with pymupdf.open(path) as doc:
            body = '\n'.join(page.get_text() for page in doc)
            if len(body)<500: raise ValueError(key)
            actual = set(re.findall(r'ANZSCO Code: (\d{6})',' '.join(body.split())))
            edition = ref.split('/')[-1][:4]
            expected = codes[key].get(edition)
            if not actual or not actual.issubset(set(codes[key].values())) or expected and actual!={expected}:
                raise ValueError((key,edition,actual,expected))
            path.with_suffix('.txt').write_text(body,encoding='utf8')
            result.append(dict(occupation=key,url=url,file=path.name,pages=len(doc),sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
    return result
keys = list(json.loads(Path(__file__).with_name('vet-sheets.json').read_text('utf8')))
records = []
errors = []
with ThreadPoolExecutor(max_workers=4) as pool:
    jobs = {k:pool.submit(inspect,k) for k in keys}
    for key,job in jobs.items():
        try: records.extend(job.result())
        except Exception as exc: errors.append((key,str(exc)))
print(len(keys),len(records),errors,flush=True)
if errors: raise SystemExit(1)
manifest = dest/'sources.json'
if '--fetch' in sys.argv and not manifest.exists():
    manifest.write_text(json.dumps(records,indent=2),encoding='utf8')
assert records == json.loads(manifest.read_text(encoding='utf8'))

