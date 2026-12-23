# /// script
# dependencies = ["pymupdf==2.2"]
# ///
"""Compare sections 5 and 6 of IMMI 18/039 with TRA's TSS passport list."""
import argparse
import hashlib
import json
import re
from pathlib import Path
import pymupdf

def extract(folder):
    for name, digest in [
        ("F2025C00062.pdf", "d3396d155421cf416f6077750ce50d80c3eca227853d7899e6f727ed522b0bb0"),
        ("tss-826.pdf", "00f05aa16b3f1c64fede3b92f2b5c7a133b4a6fea3ae2fc0bc3d0f835d16ab50"),
    ]:
        if hashlib.sha256((folder/name).read_bytes()).hexdigest()!=digest:
            raise ValueError("Review updated source " + name)
    with pymupdf.open(folder/"F2025C00062.pdf") as pdf:
        def body(p,header):
            return ' '.join(pdf[p].get_text().split()).split(header,1)[1].split("Authorised Version")[0].strip()
        section5=" ".join(body(p,"Column 4 Type of assessment") for p in range(5,8)).split("6 Specification")[0]
        section6=" ".join(body(p,"Column 2 Class of persons") for p in range(8,11))
    rows={}
    for m in re.finditer(r"\b(\d+) (.*?) (\d{6}) (TRA|VETASSESS) (?:\(a\) SID Skills Assessment; or \(b\) TSS Skills Assessment\.|Skills Assessment for General Professional Occupations)",section5):
        item,title,code,authority=m.groups()
        label=item+" "+title+" "
        start=section6.index(label)+len(label)
        if item=="21":
            assert section6[start:].startswith("All persons other than exempt applicants")
            countries=None
        else:
            part=section6[start:].split("; and")[0]
            assert part.startswith("Persons: (a) who hold a passport issued by "),part
            countries=part.split("issued by ")[1].replace(" or ",", ").split(", ")
        rows[code]=dict(item=int(item),title=title,authority=authority,countries=countries)
    assert [r["item"] for r in rows.values()]==[*range(1,23),24,25]


    html=(folder/"tss-countries.html").read_text(encoding='utf-8')
    seen=set()
    for row in re.findall(r'<tr\b[^>]*>([\s\S]*?)</tr>',html):
        cells=[' '.join(re.sub('<[^>]+>',' ',c).replace('&nbsp;',' ').replace('\u200b','').split()) for c in re.findall(r'<td\b[^>]*>([\s\S]*?)</td>',row)]
        if not cells or not re.search('[0-9]{6}',cells[0]):continue
        code=re.search('[0-9]{6}',cells[0])[0]
        # Cross-check passports only. Do not alias the two occupations.
        key='394112' if code=='394111' else code
        assert key not in seen
        seen.add(key)
        assert sorted(cells[1].replace(" SAR","").split(', '))==sorted(rows[key]['countries']),key
        assert ('*' in cells[0])==(code in ('341111','341112'))
        rows[key]['traCode']=code
    assert seen==set(rows)-{'511112'}
    return rows


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("folder",type=Path)
    parser.add_argument("--record",action="store_true")
    args=parser.parse_args()
    rows=extract(args.folder)
    output="// IMMI 18/039 F2025C00062 ss 5-6. Codes in the legal instrument are indicative.\nexport const sidList={\n"
    output+=",\n".join(f' "{code}":'+json.dumps(v,separators=(",",":")) for code,v in rows.items())+"\n}\n"
    target=Path(__file__).resolve().parents[1]/"pr"/"sid-list.js"
    if args.record:target.write_text(output,encoding='utf-8')
    if target.read_text(encoding='utf-8')!=output:raise ValueError("Review changed instrument or country table")
    print("482 instrument and TRA country table checked",len(rows),sum(len(v['countries'] or []) for v in rows.values()))


if __name__=="__main__":
    main()
