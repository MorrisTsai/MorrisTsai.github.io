"""Rebuild the trade passport lookup from the official TRA OSAP occupation table."""
import json, re, sys
from pathlib import Path
from lxml import html
rows = html.parse(sys.argv[1]).xpath('//table//tr')[1:]
result = {}
for row in rows:
    title, countries = [' '.join(c.text_content().split()) for c in row.xpath('td|th')]
    code = re.search(r'\[(\d{6})\]', title)[1]
    assert code not in result
    if '*' in title:
        assert 'all countries' in countries and '482' in countries and '485' in countries
        result[code] = '*'
    else:
        names = [v.strip() for v in countries.split(',')]
        assert all(re.fullmatch(r'[A-Za-z ]+',v) for v in names)
        result[code] = names
assert len(result)==29 and list(result.values()).count('*')==4
Path(sys.argv[2]).write_text('// TRA OSAP snapshot 2026-12-21\nexport const osap='+json.dumps(result,sort_keys=True)+'\n',encoding='utf8')
