"""Cross-check ACT and NSW lists and append SA stream flags from public HTML snapshots."""
from pathlib import Path
from lxml import html
import sys,json,re
cache=Path(sys.argv[1])
target=Path(__file__).resolve().parents[1]/'pr/states.json'
data=json.loads(target.read_text('utf8'))
def page(k):
    return html.parse(str(cache/f'state-{k}.html'),html.HTMLParser(encoding='utf8'))
for k,pattern in [('nsw',r'\d{4}'),('act2',r'\d{6}')]:
    codes={}
    for row in page(k).xpath('//tr'):
        for c in row.xpath('td'):
            code=c.text_content().strip()
            if re.fullmatch(pattern,code):
                codes[code]='group' if k=='nsw' else '491' if '491 only' in row.text_content().lower() else 'list'
    assert codes==data[k], (k,set(codes)^set(data[k]))
sa={}
for e in page('sa').xpath('//main//h4'):
    body=e.getparent().getparent().getparent().text_content()
    code=re.search(r'ANZSCO(\d{6})',body)[1]
    if code in ('234914','242211'): code+=' '+e.text_content().strip()
    streams=re.findall(r'Stream(.{1,55}?)Minimum points65Subclass(190491|491|)Skill',body)
    assert len(streams)==4 and code not in sa,code
    sa[code]={name:'both' if flags=='190491' else '491' for name,flags in streams if flags}
assert len(sa)==353
data['sa']=sa
target.write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n',encoding='utf8')
print({k:len(v) for k,v in data.items()})
