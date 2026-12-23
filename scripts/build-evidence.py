# /// script
# dependencies = ["lxml"]
# ///
"""Build supplementary evidence prompts from the same VETASSESS cache as catalog.json."""
from pathlib import Path
import re, json, sys, hashlib, csv
from lxml import html
base=Path(__file__).resolve().parents[1]/'pr'
cache=Path(sys.argv[1])
catalog=json.loads((base/'catalog.json').read_text('utf8'))
def text(e):
    return ' '.join(e.text_content().split())
def labels(nodes):
    return list(dict.fromkeys(text(n).rstrip('.;') for n in nodes if 1<len(text(n))<=80 and not re.search(r'\b(should|must|please|applicants|occupations are|for example|including|not considered)\b',text(n),re.I)))
# A major field list is not a list of jobs. Some pages use <br>
# between qualifications, and some append a definition to the field.
def study_labels(slug,groups):
    for g in groups:
        raw=html.tostring(g, encoding='unicode', method='html',with_tail=False)
        for part in re.split(r'<br\b[^>]*>',raw,flags=re.I):
            value=text(html.fragment_fromstring(part,create_parent='div')).rstrip('.;')
            if not value:continue
            if slug.startswith('sales-representative-') and ('represented for sale' in value or value.startswith('(e.g.')):continue
            if slug=='mixed-crop-farmer':
                # This page's study list contains farming duties only.
                if not re.match(r'^(?:Planning|Breeding|Selecting|Directing|Maintaining|Organising|Managing|May )',value):
                    raise ValueError(('Review crop study list',value))
                continue
            if value.startswith('relevant teaching / subject area to subsequent tutoring experience'):continue
            # Preserve specialisation requirements. Avoid indexing bare
            # Science, Fine Arts or Engineering as an unrestricted major.
            if value=='Fine Arts or Creative Arts (Dance':
                yield 'Fine Arts (Dance)'
                yield 'Creative Arts (Dance)'
                continue
            if value.startswith('Performing Arts (Dance,'):
                yield from (v.strip() for v in value.split('(',1)[1].rstrip(')').split(','))
                continue
            if value in ('Science (Chemistry major','Visual Arts (Photography'):
                yield value+')'
                continue
            short=re.split(r' \(the study of | is the study of ',value,maxsplit=1,flags=re.I)[0]
            if short!=value:
                if short.casefold()=='film/video/media production or cinematography':
                    yield from ('Film Production','Video Production','Media Production','Cinematography')
                elif short in ('Drama/Theatre Arts','Broadcasting/Film and Television'):
                    yield from short.split('/')
                else:yield short
                continue
            if slug=='horse-breeder' and value=='Animal Science/breeding':
                yield 'Animal Science'
            if len(value)>80 or re.search(r'\b(should|must|please|applicants|occupations are|for example|including|not considered)\b',value,re.I):
                continue
            yield value

topics={'组织架构图':r'organi[sz]ational? chart|organi[sz]ation chart','履历':'resume|curriculum vitae','作品样本':'samples?|portfolio','项目记录':'project','专业注册':'registration','执照':'licen[sc]e','出版记录':'publication','合同':'contract','自雇记录':'self.employ','专业会员资格':'membership','执业或培训证书':'certificat','推荐信或证明信':'reference|statement of service','研究材料':'research','业务计划':'business plan','课程资料':'syllab|course outline','实习':'work placement|internship'}
pages={}
audit=[]
conditions=json.loads(Path(__file__).with_name('vet-study-conditions.json').read_text('utf8'))
reviewed=json.loads(Path(__file__).with_name('vet-study-fields.json').read_text('utf8'))
for x in catalog['occupations']:
    for p in x['pages']:
        path=cache/'vetc'/(p['slug']+'.html')
        original=path.read_text('utf8')
        normalized=re.sub(r'\s+',' ',re.sub(r'<[^>]+>|&nbsp;|\u200b',' ',original)).strip()
        if hashlib.sha256(normalized.encode()).hexdigest()!=p['hash']:raise ValueError(path)
        tree=html.fromstring(path.read_bytes(),parser=html.HTMLParser(encoding='utf-8'))
        sections=tree.xpath('//*[starts-with(@id,"supporting-material")]')
        s=' '.join(map(text,sections))
        fields=tree.xpath('//*[@id="qualification"]//*[self::h3 or self::h4 or self::strong or self::p]')
        majors=[]
        for e in fields:
            if re.fullmatch('(?:highly )?relevant (?:major )?fields? of study(?: include)?[: ]*',text(e),re.I) and not re.search('not |excluding',text(e),re.I):
                groups=e.xpath('following-sibling::*[1]/ul[1]/li|following-sibling::*[1][self::ul]/li')
                for node in groups:
                    original_label=' '.join(' '.join(node.itertext()).split())
                    if original_label:
                        found=list(study_labels(p['slug'],[node]))
                        majors.extend(found)
                        audit.append((p['slug'],original_label,found,p['hash']))
        # Reviewed study clues from prose, bullets, and the alternate qualification tab.
        # Never treat a program name as an unconditional assessment outcome.
        extra=conditions.get(p['slug'],{})
        if p['slug'] in reviewed or extra:
            sections=tree.xpath('//*[@id="qualification" or @id="qualification-"]')
            body=' '.join(' '.join(section.itertext()) for section in sections)
            body=' '.join(body.split()).casefold()
            scopes=extra.get('specialties',{})
            for key,values in scopes.items():
                pos=body.index(key.casefold())
                stop=min([body.index(k.casefold()) for k in scopes if body.index(k.casefold())>pos]+[len(body)])
                for value in values:
                    if value.casefold() not in body[pos:stop]: raise ValueError((p['slug'],key,value))
            for key in ('topics','negative','conditional'):
                for value in extra.get(key,[]):
                    if value.casefold() not in body: raise ValueError((p['slug'],value))
            for term in reviewed.get(p['slug'],[]):
                if not re.search(r'(?<!\w)'+re.escape(term.casefold())+r'(?!\w)',body):
                    raise ValueError((p['slug'],term))
                majors.append(term)
        if p['slug'] in reviewed:
            # Use the reviewed capitalisation and order. New list items
            # must also appear in the checked study-field inventory.
            expected=reviewed[p['slug']]
            assert set(map(str.casefold,majors))==set(map(str.casefold,expected)),p['slug']
            majors=expected
        pages[p['slug']]=dict(hash=p['hash'],**extra,majors=list(dict.fromkeys(majors)),
            included=labels(tree.xpath('//*[contains(@class," suitable-box")]//li')),
            excluded=labels(tree.xpath('//*[contains(@class," unsuitable-box")]//li')),
            materials=[k for k,v in topics.items() if re.search(v,s,re.I)])
assert set(reviewed)|set(conditions)<=set(pages)
sheets=json.loads(Path(__file__).with_name('vet-sheets.json').read_text('utf8'))
folder=cache/'vet-sheets'
records=json.loads((folder/'sources.json').read_text('utf8'))
overlap={k for k in sheets if pages[k]['majors']}
assert overlap=={'journalists-and-other-writers-nec'}
for key in overlap:
    assert set(pages[key]['majors'])==set(sheets[key]['majors'])
assert set(sheets)-overlap=={k for k,v in pages.items() if not v['majors'] and not v.get('specialties')}
for key,entry in sheets.items():
    docs=[r for r in records if r['occupation']==key]
    assert entry['sheets']==[dict(url=r['url'],sha256=r['sha256']) for r in docs]
    for doc in docs:
        file=folder/doc['file']
        if hashlib.sha256(file.read_bytes()).hexdigest()!=doc['sha256']: raise ValueError(file)
        content=' '.join(file.with_suffix('.txt').read_text('utf8').split()).casefold()
        for label in ('majors','topics','negative'):
            for value in entry.get(label,[]):
                if value.casefold() not in content: raise ValueError((key,value))
    pages[key].update(entry)
from vet_duties import attach
attach(base,cache,catalog,pages)
out=dict(snapshot=catalog['date'],pages=pages,iml=json.loads((cache/'org/iml.json').read_text()))
target=base/'evidence.json'
old=json.loads(target.read_text('utf8')) if target.exists() else {}
source_rows=[]
for slug,raw,terms,digest in audit:
    case='清單專業'
    if not terms:
        if slug=='mixed-crop-farmer':case='工作職責，排除主修'
        elif slug=='private-tutors-and-teachers-nec':case='另核輔導經歷'
        elif pages[slug].get('conditional'):
            case='有條件的方向'
            terms=pages[slug]['conditional']
        else:
            terms=[t for t in pages[slug]['majors'] if t.casefold() in raw.casefold()]
            if not terms:raise ValueError(('Unclassified study entry',slug,raw))
            case='說明文字另取專業'
    source_rows.append([slug,raw,case,' ｜ '.join(dict.fromkeys(terms)),pages[slug].get('note',''),'https://www.vetassess.com.au/check-my-occupation/professional-occupations/'+slug,digest])
if '--audit-majors' in sys.argv:
    for key,page in pages.items():
        before=old.get('pages',{}).get(key,{}).get('majors',[])
        if before!=page['majors']:print(key, [t for t in page['majors'] if t not in before],[t for t in before if t not in page['majors']])
    with (cache/'RewardSchool-VET-source-labels.csv').open('w',encoding='utf-8-sig',newline='') as file:
        writer=csv.writer(file)
        writer.writerow(['職業專頁','原條目','處理方式','搜尋詞或覆核方向','另核的職業條件','來源','專頁雜湊'])
        writer.writerows(source_rows)
if '--check' in sys.argv:
    if old!=out:raise ValueError('Evidence differs from source snapshots')
elif '--audit-majors' not in sys.argv:target.write_text(json.dumps(out,ensure_ascii=False,indent=1),encoding='utf8')
print(len(pages),{k:sum(bool(v[k]) for v in pages.values()) for k in ('included','excluded','majors','materials')})
