"""Attach local bilingual clues only after validating the corresponding ABS role."""
from pathlib import Path
import json, re, hashlib
from lxml import html

def attach(base, cache, catalog, pages):
    terms = json.loads(Path(__file__).with_name('vet-duty-terms.json').read_text('utf8'))
    labels = json.loads((base/'labels.json').read_text('utf8'))
    missing = {k for k,v in pages.items() if not v['majors'] and not v.get('specialties')}
    if missing != set(terms):
        raise ValueError(missing.symmetric_difference(terms))
    for i,x in enumerate(catalog['occupations']):
        for page in x['pages']:
            slug = page['slug']
            if slug not in terms: continue
            if labels[i]['name'] != x['name']: raise ValueError(slug)
            edition = '2022' if slug in ('mine-deputy','wine-maker') else '2013'
            code = x['codes'][edition]
            file = cache/'abs-cache'/f'{edition}-{code[:4]}.html'
            tree = html.parse(str(file),html.HTMLParser(encoding='utf-8' if edition=='2022' else None))
            urls = [u for u in labels[i]['urls'] if ('/2022/' in u)==(edition=='2022') and u.startswith(('https://www.abs.gov.au/','https://www.ausstats.abs.gov.au/'))]
            if not urls and edition=='2013':
                for identifier in tree.xpath('//meta[@name="DC.Identifier"]/@content'):
                    key=identifier.split('%2f')[-1]
                    if re.fullmatch('[0-9a-fA-F]{32}',key):
                        urls.append('https://www.abs.gov.au/ausstats/abs%40.nsf/Product+Lookup/'+key.upper()+'?opendocument')
            if len(urls)!=1: raise ValueError((slug,urls))
            if edition=='2013':
                body = ' '.join(tree.getroot().text_content().split())
                if code not in body: raise ValueError(code)
                section = re.split(r'\b\d{6}\b|Previous Page',body.rsplit(code,1)[-1])[0]
            else:
                lines = []
                for node in tree.xpath('//h2|//h3|//p'):
                    line = ' '.join(node.text_content().split())
                    if node.tag!='p':
                        if lines: break
                        if line.startswith(code): lines.append(line)
                    elif lines: lines.append(line)
                section = ' '.join(lines)
            for item in terms[slug]:
                if item['source'].casefold() not in section.casefold(): raise ValueError((slug,item['source']))
                if not all(item[field] and all(item[field]) for field in ('study','duty')): raise ValueError(item)
            pages[slug]['alignment'] = dict(code=code,edition=edition,url=urls[0],
                sha256=hashlib.sha256(file.read_bytes()).hexdigest(),topics=terms[slug])

