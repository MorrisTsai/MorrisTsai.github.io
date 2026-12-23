# /// script
# dependencies = ["pymupdf==2.2"]
# ///
"""Rebuild the pinned Australian training package unit index from official PDFs."""
from functools import lru_cache
import argparse
import hashlib
import json
import re
from pathlib import Path

import pymupdf

EDITIONS = {"MEM31925_R1": 300, "MEM30219_R4": 142, "SIT30821_R1": 49, "SIT40521_R1": 70}
AIRCRAFT = {"MEA40618_R2":66, "MEA40718_R3":66, "MEA41322_R1":27}
PLANTS = {"PMA30120_R3": 188, "PMB40121_R1": 152}
POWER = {"UEP30322_R1": 116, "UET30521_R2": 32, "UET30821_R3": 36}
TEXTILES = {"MST30222_R1":33,"MST30416_R5":30,"MST30519_R4":27,"MST31022_R1":46,"MST40222_R1":58,"MST50122_R1":95}
ENGINEERING = {
    'MEM30619_R3': 72,
    'MEM30719_R3': 72,
    'MEM30819_R3': 52,
    'MEM30919_R3': 35,
    'MEM31019_R3': 47,
    'MEM31519_R3': 61,
    'MEM31719_R3': 38,
    'MEM31822_R2': 66,
    'MEM40119_R3': 471,
}
ELECTRICAL = {
    'UEE30125_R1': 39,
    'UEE30225_R1': 54,
    'UEE30425_R1': 38,
    'UEE30820_R6': 101,
    'UEE30920_R3': 105,
    'UEE31225_R1': 49,
    'UEE32225_R1': 64,
    'UEE40720_R2': 127,
    'UEE41120_R3': 25,
    'UEE42220_R3': 62,
    'UEE50520_R2': 168,
    'UEE62220_R4': 155,
}
EXTRA = {
    'AMP30815_R5': 69,
    'ACM40818_R2': 21,
    'AHC30722_R2': 44,
    'AHC30824_R1': 47,
    'AHC30921_R2': 32,
    'AHC31124_R2': 54,
    'AHC31324_R1': 33,
    'AHC41325_R1': 14,
    'BSB50520_R1': 41,
    'CPP30821_R2': 28,
    'CUA31020_R2': 63,
    'CUA40425_R1': 236,
    'CUA41225_R1': 143,
    'FWP31021_R2': 54,
    'FWP31121_R2': 55,
    'HLT47825_R1': 25,
    'HLT55118_R5': 38,
    'HLT65015_R3': 18,
    'ICP31220_R2': 146,
    'ICP31320_R2': 114,
    'ICP31420_R2': 80,
    'ICT30419_R2': 64,
    'ICT30524_R1': 95,
    'ICT40120_R4': 184,
    'ICT41219_R4': 74,
    'MSF30122_R1': 33,
    'MSF30322_R2': 76,
    'MSF30422_R3': 62,
    'MSF30518_R3': 28,
    'MSF30722_R1': 32,
    'MSF30822_R1': 86,
    'RGR30518_R3': 29,
    'RGR40221_R1': 26,
    'SFL30115_R2': 40,
    'TAE40122_R1': 26,
    '22704VIC_R1': 32,
    'CPC20720_R4': 26,
    'CPC30216_R3': 29,
    'CPC30326_R1': 60,
    'CPC30620_R5': 34,
    'CPC30820_R3': 23,
    'CPC31020_R3': 27,
    'CPC31220_R5': 46,
    'CPC31320_R3': 26,
    'CPC31920_R4': 46,
    'CPC32320_R6': 67,
    'CPC32420_R8': 103,
    'CPC32620_R6': 34,
    'CPC32720_R6': 48,
    'CPC33020_R5': 64,
    'SIT30921_R1': 46,
    'SIT31021_R1': 36,
    'SIT31121_R2': 43,
    'SIT40721_R2': 55,
    'SIT40821_R1': 62,
    'FBP30421_R1': 24,
    'FBP30521_R1': 31,
    'SHB30221_R1': 24,
    'SHB30416_R1': 42,
    'AUR30320_R6': 89,
    'AUR30620_R6': 91,
    'AUR30720_R4': 80,
    'AUR30820_R2': 54,
    'AUR31120_R5': 74,
    'AUR31220_R5': 147,
    'AUR32126_R1': 78,
    'AUR32320_R3': 53,
    'AUR32420_R3': 41,
    'AUM30226_R1': 53,
}
CODE = re.compile(r"[A-Z]{2,}\d{2,}[A-Z]?")


def collect(pdf, mem):
    group = code = None
    items = {}
    refs = []
    for page in pdf:
        if not page.number:
            continue
        lines = [s.strip() for s in page.get_text().splitlines()[6:] if s.strip()]
        for j, line in enumerate(lines):
            if line in {"Pre-requisite Requirements", "Qualification Mapping Information"}:
                return items, refs
            if line.lower() == "core units":
                group = "core"
            m = re.match(r"Group ([A-Z]) [-–]", line)
            if m:
                group = m[1]
            if not group or not CODE.fullmatch(line.rstrip("*")):
                continue
            code = line.rstrip("*")
            points = 1
            star = line.endswith("*")
            if mem:
                mark = next(k for k in range(j+1, len(lines)) if lines[k].isdigit() or CODE.fullmatch(lines[k]))
                assert lines[mark].isdigit(), (code, lines[mark])
                points = int(lines[mark])
                star = lines[mark+1:mark+2] == ["*"]
            value = items.setdefault(code, {"points": points, "groups": {}, "star": star})
            assert value["points"] == points and group not in value["groups"], (code, group, value, points)
            value["groups"][group] = page.number + 1
            refs.append(code)
    raise ValueError("Missing table terminator")


def prerequisites(pdf, items):
    started = False
    current = None
    for page in pdf:
        words = page.get_text("words")
        if not started:
            header = page.search_for("Prerequisite requirement")
            if not header or "Pre-requisite Requirements" not in page.get_text():
                continue
            floor = header[-1].y1
            started = True
        else:
            floor = 58
        stop = page.search_for("Qualification Mapping Information")
        for x, y, _, _, word, *_ in words:
            if y < floor or stop and y >= stop[0].y0 or not CODE.fullmatch(word):
                continue
            if x < 240:
                current = word
                assert current in items, (page.number, word)
                assert "requires" not in items[current], (current, page.number)
                items[current]["requires"] = []
            else:
                assert current, word
                items[current]["requires"].append(word)
        if stop:
            break
    assert started
    assert all(v["star"] == bool(v.get("requires")) for v in items.values())
    print('Prereq rows',sum('requires' in v for v in items.values()),'unresolved', [k for k,v in items.items() if v["star"] != bool(v.get("requires"))])
    print('External', sorted({u for v in items.values() for u in v.get('requires',[]) if u not in items}))


def sit_prereqs(folder, items):
    for code, value in items.items():
        if not value["star"]:
            continue
        path = folder / f"TRA-{code}_R1.pdf"
        with pymupdf.open(path) as pdf:
            assert code in pdf[0].get_text()
            section = re.split(r"pre-?requisite unit", pdf[1].get_text(), flags=re.I)[1].split("Competency Field")[0]
            units = re.findall(r"\b[A-Z]{3,}\d{3,4}\b", section)
            if not units:
                assert section.strip() == "Nil" and code == "SIRXOSM007"
                value["disputed"] = True
            value["requires"] = units
            value["source"] = hashlib.sha256(path.read_bytes()).hexdigest()



def count_units(pdf):
    key = pdf[0].get_text()
    group = last = None
    items = {}
    refs = []
    for page in pdf:
        if not page.number:
            continue
        lines = "\n".join(page.get_text().splitlines()[6:])
        # Narrow carpentry columns wrap the last one or two digits.
        lines = re.sub(r"(?m)^(CPC[A-Z]+\d{2,3})\n(\d{1,2}\*?) *$", r"\1\2", lines)
        lines = re.sub(r"(?m)^(FWPTMM421|MSFFDM40[01])\n([0-9]) *$", r"\1\2", lines)
        lines = lines.replace("CHCCOM00\n5\n", "CHCCOM005\n").replace("BSBWHS332\nX\n", "BSBWHS332X\n")
        for raw in lines.splitlines():
            line = raw.strip()
            if line.lower() == "core units":
                group = "core"
                continue
            if not group:
                continue
            if line == "Specialisations" or re.match(r"^(?:pre-?requisite (?:requirements|unit)|qualification mapping)", line, re.I):
                return items, refs
            if line.lower() in {"elective units", "general elective units", "general electives", "electives units", "electives"}:
                group = "general"
                continue
            m = re.match(r"Group ([A-Z])\b", line)
            if m:
                group = m[1]
                continue
            m = re.match(r"^([A-Z]{2,12}\d{2,6}[A-Z]?)(?:\*|\b)", line)
            if m:
                if m[1] == "CPCCWHS2001" and ("MSF30422" in key or "MSF30822" in key) and "Apply WHS" in line:
                    continue
                last = m[1]
                u = items.setdefault(last, {"points": 1, "groups": {}, "star": False})
                if group in u["groups"] and "ICT40120" in key and group == "H":
                    continue
                assert group not in u["groups"], (last, group)
                u["groups"][group] = page.number + 1
                refs.append(last)
            if last and (line.endswith("*") or m and line[len(last):].lstrip().startswith("*")):
                items[last]["star"] = True
    raise ValueError("Missing qualification mapping")


def local_prereqs(pdf, items, *, strict=True):
    active = False
    current = None
    for page in pdf:
        if not active:
            headings = [line for line in page.get_text().splitlines()
                        if re.fullmatch(r"Pre-?requisite (?:requirements|unit|unit requirements in this qualification)", line.strip(), re.I)]
            if not headings:
                continue
            floor = page.search_for(headings[-1].strip())[-1].y1
            active = True
        else:
            floor = 58
        stop = sorted((hit for title in ("Qualification Mapping Information", "Specialisations", "Mandatory Workplace Requirements")
                       for hit in page.search_for(title) if hit.y0 >= floor), key=lambda hit: hit.y0)
        for x, y, _, _, word, *_ in page.get_text("words"):
            if y < floor or stop and y >= stop[0].y0 or not CODE.fullmatch(word):
                continue
            if x < 155:
                assert word in items and "requires" not in items[word], (word, page.number)
                current = word
                items[word]["requires"] = []
            else:
                assert current and current != word, (word, page.number)
                items[current]["requires"].append(word)
        if stop:
            break
    for k, u in items.items():
        if strict and u["star"] != bool(u.get("requires")):
            raise ValueError((k, u))

CPC_RELEASES = {
    "CPCPFS3042": 2, "CPCPFS3043": 2,
    "CPCPDR3021": 3,
    "CPCCBC4003": 4,
    "CPCCBL2001": 2,
    "CPCCBL2002": 2,
    "CPCCBL3001": 2,
    "CPCCBL3002": 2,
    "CPCCBL3003": 2,
    "CPCCBL3004": 2,
    "CPCCBL3005": 2,
    "CPCCBL3006": 2,
    "CPCCBL3007": 2,
    "CPCCBL3009": 3,
    "CPCCBL3010": 4,
    "CPCCBL3011": 4,
    "CPCCBL3012": 2,
    "CPCCBL3013": 3,
    "CPCCBL3014": 2,
    "CPCCBL3015": 3,
    "CPCCBL3016": 3,
    "CPCCBL3017": 2,
    "CPCCBL3018": 3,
    "CPCCCA2002": 3,
    "CPCCCA2011": 2,
    "CPCCCA3002": 2,
    "CPCCCA3003": 2,
    "CPCCCA3004": 2,
    "CPCCCA3006": 3,
    "CPCCCA3010": 2,
    "CPCCCA3011": 3,
    "CPCCCA3012": 2,
    "CPCCCA3014": 2,
    "CPCCCA3016": 2,
    "CPCCCA3024": 2,
    "CPCCCA3026": 2,
    "CPCCCM2007": 2,
    "CPCCCM2009": 2,
    "CPCCCM2012": 2,
    "CPCCCM3001": 2,
    "CPCCCO2013": 3,
    "CPCCJN2001": 2,
    "CPCCJN2003": 2,
    "CPCCJN3002": 3,
    "CPCCJN3003": 3,
    "CPCCJN3004": 3,
    "CPCCJN3005": 2,
    "CPCCJN3100": 2,
    "CPCCJS3002": 2,
    "CPCCJS3003": 2,
    "CPCCJS3004": 2,
    "CPCCJS3005": 2,
    "CPCCJS3006": 2,
    "CPCCJS3011": 2,
    "CPCCLSF2001": 3,
    "CPCCOM1012": 3,
    "CPCCOM1013": 3,
    "CPCCOM1014": 4,
    "CPCCOM1015": 3,
    "CPCCOM2001": 3,
    "CPCCOM3001": 3,
    "CPCCPA3001": 2,
    "CPCCPA3002": 2,
    "CPCCPA3003": 2,
    "CPCCPA3004": 2,
    "CPCCPA3005": 2,
    "CPCCPB3001": 2,
    "CPCCPB3002": 2,
    "CPCCPB3003": 2,
    "CPCCPB3004": 2,
    "CPCCPB3005": 2,
    "CPCCPB3006": 2,
    "CPCCPB3007": 2,
    "CPCCPB3008": 2,
    "CPCCPB3009": 2,
    "CPCCPB3010": 2,
    "CPCCPB3012": 3,
    "CPCCPB3015": 2,
    "CPCCPB3016": 4,
    "CPCCPB3017": 2,
    "CPCCPB3018": 2,
    "CPCCPB3019": 3,
    "CPCCPB3020": 2,
    "CPCCPB3021": 2,
    "CPCCPB3022": 2,
    "CPCCPB3026": 3,
    "CPCCPD2011": 3,
    "CPCCPD2012": 3,
    "CPCCPD2013": 4,
    "CPCCPD3021": 5,
    "CPCCPD3022": 3,
    "CPCCPD3023": 3,
    "CPCCPD3024": 3,
    "CPCCPD3025": 4,
    "CPCCPD3026": 3,
    "CPCCPD3027": 4,
    "CPCCPD3028": 3,
    "CPCCPD3029": 3,
    "CPCCPD3030": 4,
    "CPCCPD3031": 2,
    "CPCCPD3032": 3,
    "CPCCPD3033": 3,
    "CPCCPD3034": 3,
    "CPCCPD3035": 3,
    "CPCCPD3036": 3,
    "CPCCRI3001": 2,
    "CPCCRT2001": 3,
    "CPCCRT2002": 2,
    "CPCCRT3001": 2,
    "CPCCRT3002": 2,
    "CPCCRT3003": 2,
    "CPCCRT3004": 2,
    "CPCCRT3005": 3,
    "CPCCRT3006": 3,
    "CPCCSC2002": 3,
    "CPCCSG3006": 2,
    "CPCCSH2003": 2,
    "CPCCSP2001": 2,
    "CPCCSP2002": 2,
    "CPCCSP2003": 2,
    "CPCCSP3001": 3,
    "CPCCSP3002": 2,
    "CPCCSP3003": 3,
    "CPCCSP3004": 3,
    "CPCCSP3005": 2,
    "CPCCSP3006": 2,
    "CPCCSP3007": 3,
    "CPCCSP3008": 2,
    "CPCCST2005": 3,
    "CPCCST4001": 2,
    "CPCCST4002": 2,
    "CPCCST4003": 2,
    "CPCCST4007": 2,
    "CPCCWC2001": 2,
    "CPCCWC3001": 3,
    "CPCCWC3002": 4,
    "CPCCWC3003": 3,
    "CPCCWC3004": 5,
    "CPCCWF2001": 2,
    "CPCCWF2002": 2,
    "CPCCWF3001": 2,
    "CPCCWF3002": 2,
    "CPCCWF3003": 2,
    "CPCCWF3004": 2,
    "CPCCWF3005": 3,
    "CPCCWF3006": 3,
    "CPCCWF3007": 2,
    "CPCCWF3008": 3,
    "CPCCWF3009": 2,
    "CPCCWHS2001": 2,
    "CPCPCM2043": 2,
    "CPCPCM2049": 2,
    "CPCPCM2055": 3,
    "CPCPCM3022": 2,
    "CPCPCM3024": 2,
    "CPCPCM3025": 2,
    "CPCPCM4013": 2,
    "CPCPDR2021": 2,
    "CPCPDR2025": 2,
    "CPCPDR2026": 2,
    "CPCPDR3023": 2,
    "CPCPRF2022": 3,
    "CPCPRF2023": 2,
    "CPCPRF2024": 2,
    "CPCPRF3024": 3,
    "CPCPRF3025": 2,
    "CPCPRF3026": 2,
    "CPCPRF3027": 2,
    "CPCPSN3025": 3,
    "CPCPSN3026": 2,
    "CPCSHP3001": 2,
    "CPCSHP3005": 2,
    "CPCSHP3006": 2,
    "CPCSHP3007": 2,
    "CPCWHS3001": 3
}


def cpc_prereqs(folder, items, table):
    for code, value in items.items():
        if table:
            if value["star"] == bool(value.get("requires")):
                continue
            value["disputed"] = True
            if value.get("requires"):
                continue
        if not value["star"] and not code.startswith("CPC"):
            continue
        release = CPC_RELEASES.get(code, 1)
        path = folder / f"TRA-{code}_R{release}.pdf"
        with pymupdf.open(path) as pdf:
            assert code in pdf[0].get_text(), code
            text = "\n".join("\n".join(p.get_text().splitlines()[6:]) for p in list(pdf)[1:3])
            section = re.search(r"(?m)^pre-?requisite units? *\n([\s\S]*?)(?:unit sector|competency field|elements and performance)", text, re.I)
            assert section, code
            raw = re.sub(r"(CPCCWHS200)\s+1\b", r"\g<1>1", section[1])
            # CPCCPD3021 R5 splits the WHS code across pp. 2-3, with its title in between.
            if code == "CPCCPD3021":
                assert "CPCCWHS200 Apply WHS" in raw and re.search(r"\n1 *\nindustry", raw)
                raw = raw.replace("CPCCWHS200 Apply", "CPCCWHS2001 Apply")
            units = re.findall(r"\b[A-Z]{2,}\d{2,}[A-Z]?\b", raw)
            assert all(not k.startswith("CPC") or re.fullmatch(r"CPC[A-Z]+\d{4}", k) for k in units), raw
            assert code not in units and (units or raw.replace("BuildSkills Australia", "").strip().lower() in {"nil.", "nil"}), (code, raw)
            if bool(units) != value["star"]:
                value["disputed"] = True
            if units or value["star"]:
                value["requires"] = units
            value["source"] = hashlib.sha256(path.read_bytes()).hexdigest()
            value["sourceRelease"] = release


def victoria(pdf):
    # One publication covers both Certificate III and IV.
    items = {}
    group = None
    for i in range(27, 31):
        part = pdf[i].get_text().split("Total nominal hours")[0]
        for line in part.splitlines():
            line = line.strip()
            if line == "Core units":
                group = "core"
            if line.startswith("Group ") and "elective units" in line:
                group = line[6]
            if group and CODE.fullmatch(line):
                assert line not in items
                items[line] = {"points": 1, "groups": {group: i+1}, "star": False}
    assert sum(pdf[i].get_text().split("Total nominal hours")[0].count("Nil") for i in range(27,31)) == len(items)
    return items, list(items)


def furniture(pdf, key, items):
    required = {"MSF30322": ["CPCCCA3014", "CPCCPB3004", "CPCCWC3004"],
                "MSF30422": ["CPCCCM2012"],
                "MSF30822": ["CPCCON3046", "CPCCON3047", "CPCCWP3002"]}[key]
    text = "\n".join(p.get_text() for p in pdf)
    text = text.replace("CPCCWC300\n4", "CPCCWC3004")
    for code in required:
        assert re.search(code + r".{0,120}?CPCCWHS2001 Apply WHS", text, re.S), code
        items[code].update(star=True, requires=["CPCCWHS2001"])


def weighted_units(pdf):
    # The last words of a title (and its star) may continue on the next page.
    body = "\n".join("\n".join(p.get_text().splitlines()[6:]) for p in list(pdf)[1:])
    body = re.split(r"(?im)^core units *$", body)[1].split("Qualification Mapping")[0].split("Pre-requisite Requirements")[0]
    body = re.sub(r"(?m)^([A-Z]{3,}\d{1,3}) *\n(\d{1,3}[A-Z]?) *$", r"\1\2", body)
    starred = set()
    for line in body.splitlines():
        m = re.match(r"^([A-Z]{3,}\d{2,5}[A-Z]?)\b", line)
        if m:
            current = m[1]
        if '*' in line:
            starred.add(current)
    group = None
    items = {}
    refs = []
    for p in list(pdf)[1:]:
        lines = [s.strip() for s in p.get_text().splitlines()[6:]]
        if not group and 'core units' not in [s.lower() for s in lines]:
            continue
        marks=[]
        for s in lines:
            m=re.match(r'Group ([A-E])\b',s)
            if s.lower()=='core units' or m or s in ('Pre-requisite Requirements','Qualification Mapping Information'):
                y=p.search_for(s)[-1].y0
                marks.append((y,m[1] if m else 'core' if s.lower()=='core units' else 'end'))
        words=[(x,y,w) for x,y,_,_,w,*_ in p.get_text("words") if 59<y<779]
        rows=[(y,w) for x,y,w in words if x<105 and re.match(r'^[A-Z]{2,}\d',w)]
        for y,kind in sorted(marks+rows):
            if kind=='end':
                assert starred.issubset(items), starred - items.keys()
                return items,refs
            if kind=='core' or len(kind)==1:
                group=kind
                continue
            if not group:
                continue
            end=min([yy for yy,_ in marks+rows if yy>y+3]+[780])
            block=[(x,w) for x,yy,w in words if y-3<=yy<end-3]
            code=kind+''.join(w for x,w in block if x<105 and w!=kind)
            pts=[int(w) for x,w in block if x>428 and w.isdigit()]
            star=code in starred
            assert CODE.fullmatch(code) and len(pts)==1,(p.number+1,code,pts,block[:4],block[-3:])
            entry = items.setdefault(code,{'groups':{},'points':pts[0],'star':star})
            assert group not in entry['groups'] and entry['points']==pts[0] and entry['star']==star, (code,entry,pts,group)
            entry['groups'][group] = p.number+1
            refs.append(code)
    raise ValueError('Missing mapping')

UEE_V2 = set("""UETDREL003 UETDREL004 UETDREL005 UEEAS0007 UEEAS0009 UEECD0016 UEECD0050 UEEDV0004 UEEDV0005
UEEEL0003 UEEEL0005 UEEEL0008 UEEEL0009 UEEEL0010 UEEEL0012 UEEEL0014 UEEEL0018
UEEEL0019 UEEEL0020 UEEEL0021 UEEEL0023 UEEEL0024 UEEEL0025 UEEEL0026 UEEEL0027
UEEEL0029 UEEEL0030 UEEEL0031 UEEEL0032 UEEEL0033 UEEEL0034 UEEEL0037 UEEEL0038
UEEEL0044 UEEEL0045 UEEEL0046 UEEEL0047 UEEEL0049 UEEEL0050 UEEEL0051 UEEEL0052
UEEEL0053 UEEEL0054 UEEEL0057 UEEEL0059 UEEEL0067 UEEEL0068 UEEEL0069 UEEEL0071
UEEEL0072 UEEEL0073 UEEEL0078 UEERA0059""".split())


def electrical_rules(code, text):
    if text == 'Not applicable':
        assert code == 'UEERE0066'
        return {'requires': [], 'disputed': True}
    if text == 'Refer to Application.':
        assert code in ('UETDRIS031','UETDRSB010')
        return {'requires': [], 'application': True}

    def tokens(part):
        return [a or b.lower() for a,b in re.findall(r'(?im)^[ \t]*(?:([A-Z]{2,}\d{2,}[A-Z]?)\b|(or|and) *$)',part)]
    parts = re.split(r'(?im)^.*Pathway Group *$', text)
    all_of, choices = [], []
    for clause in ' '.join(tokens(parts[0])).split(' and '):
        options = [o.split() for o in clause.split(' or ')]
        if len(options) == 1:
            all_of.extend(options[0])
        else:
            choices.append(options)
    if len(parts)>1:
        assert 'Common Unit Group' in text and len(parts) in (3,5)
        choices.append([tokens(part) for part in parts[1:]])
    found = set(all_of)
    for options in choices:
        for option in options:
            assert option
            found.update(option)
    assert found and code not in found and all(CODE.fullmatch(k) for k in found), (code,found)
    assert found == set(re.findall(r'\b[A-Z]{2,}\d{2,}[A-Z]?\b',text)), code
    return {'requires': all_of, **({'alternatives': choices} if choices else {})}


@lru_cache(None)
def electrical_unit(folder, code):
    release = 3 if code in ('UEEEL0039','UETDRIS017') else 2 if code in UEE_V2 else 1
    suffix = '_Complete' if code == 'UETDRDU023' else ''
    path = folder / f'TRA-{code}{suffix}_R{release}.pdf'
    with pymupdf.open(path) as pdf:
        cover = pdf[0].get_text()
        if code == 'UEERA0099':
            cover += pdf[1].get_text().split("Modification History")[1].split("Application")[0]
        assert code in cover and re.search(r'Release:?\s*'+str(release)+r'\b',cover),code
        text = '\n'.join(p.get_text().split('Powering Skills Organisation')[-1].split('Australian Industry Standards')[-1] for p in list(pdf)[1:6])
        m = re.search(r'(?im)^pre-?requisite units?(?:\(s\))? *\n([\s\S]*?)(?:competency field|unit sector|elements and performance)',text)
        assert m,code
        rule = electrical_rules(code,m[1].strip())
        if rule.get('application'):
            assert 'UETDREL005' in text and 'Electrician licence' in text and 'Electrician qualification' in text
        return dict(rule,sourceRelease=release,source=hashlib.sha256(path.read_bytes()).hexdigest())


def engineering(pdf,key):
    group=None
    items={}
    refs=[]
    current=None
    for page in list(pdf)[1:]:
        text="\n".join(page.get_text().splitlines()[6:])
        text=re.sub(r"(?m)^([A-Z]{3,}\d{1,4}) *\n(\d{1,2}[A-Z]?) *$",r"\1\2",text)
        for raw in text.splitlines():
            line=raw.strip()
            if line.lower() in ("core units of competency","core units"):
                group="core"
                continue
            if not group:continue
            if line in ("Pre-requisite Requirements","Qualification Mapping Information"):
                assert all(v["points"] is not None for v in items.values())
                return items,refs
            m=re.match(r"^Group ([ABC])\b",line)
            if m:
                group=m[1]
                continue
            m=re.match(r'^([A-Z]{2,}\d{2,6}[A-Z]?)\b',line)
            if m:
                current=m[1]
                value=items.setdefault(current,{"points":1 if key=="MEM30919" else None,"star":False,"groups":{}})
                assert group not in value["groups"],(current,group)
                value["groups"][group]=page.number+1
                refs.append(current)
            if line.endswith("diagnostic equipment 2") and current == "MEM20019":
                line="2"
            if line.isdigit():
                assert value["points"] in (None,int(line)),(current,line,value)
                value["points"]=int(line)
            if line=="*":value["star"]=True
    raise ValueError("no end")

MEM_RELEASE2 = set("""MEM04024 MEM04025 MEM05052 MEM07002 MEM07005 MEM07006 MEM07007
MEM07008 MEM07009 MEM07010 MEM07011 MEM07012 MEM07013 MEM07014 MEM07015 MEM07016
MEM07018 MEM07021 MEM07022 MEM10006 MEM12006 MEM12007 MEM18006 MEM18009 MEM18014
MEM18015 MEM18097 MEM25003 MEM25005 MEM25008 MEM25009 MEM25010 MEM25013""".split())


@lru_cache(None)
def engineering_unit(folder,code):
    release = 2 if code in MEM_RELEASE2 else 1
    path = folder / f"TRA-{code}_R{release}.pdf"
    with pymupdf.open(path) as pdf:
        cover = pdf[0].get_text()
        assert code in cover and re.search(r'Release:?\s*'+str(release)+r'\b',cover),code
        text = '\n'.join('\n'.join(line for line in p.get_text().splitlines() if not line.startswith(code)) for p in list(pdf)[1:5])
        section = re.search(r'(?im)^Pre-?requisite Units? *\n([\s\S]*?)(?:Competency Field|Unit Sector|Elements and Performance)',text)
        assert section and not re.search(r'(?im)^or *$',section[1]),code
        codes = re.findall(r'\b[A-Z]{3,}\d{2,6}[A-Z]?\b',section[1])
        assert codes and len(set(codes)) == len(codes) and code not in codes,code
        weight = re.search(r'(?i)Unit Weight:?\s*(\d+)',text)
        return (int(weight[1]) if weight else None, dict(requires=codes,sourceRelease=release,source=hashlib.sha256(path.read_bytes()).hexdigest()))


def aviation_rows(pdf):
    for p in list(pdf)[2:]:
        words=p.get_text('words')
        grid={}
        for d in p.get_drawings():
            r=d['rect']
            if r.width<1.5 and r.height>6 and 112<r.x0<520:
                grid.setdefault((round(r.y0),round(r.y1)),set()).add(round(r.x0))
        for (top,bottom),xs in sorted(grid.items()):
            if len(xs)<2:continue
            cols=['']*(len(xs)+1)
            for x,y,x1,y1,w,*_ in words:
                if top<=(y+y1)/2<bottom:
                    col=sum(x>cut for cut in xs)
                    cols[col]+=' '+w
            cells=[s.strip() for s in cols]
            if cells[0].lower() not in ['unit code','unit code.']:
                yield [p.number+1,*cells]

def aviation(pdf,key):
    rows=[]
    for r in aviation_rows(pdf):
        if key=="MEA40718" and r[0]==23:continue
        if not r[1]:
            assert len(r)==len(rows[-1])
            for j in range(2,len(r)):rows[-1][j]+=' '+r[j]
        else:rows.append(r)
    bounds={"MEA40618":[12,54,55,66],"MEA40718":[8,40,57,66],"MEA41322":[14,27]}[key]
    assert len(rows)==bounds[-1]
    items,refs={},[]
    for i,(page,c,title,needs,*guide) in enumerate(rows):
        code=c.replace(' ','')
        assert CODE.fullmatch(code),code
        group=['core','A','B','C'][sum(i>=b for b in bounds)]
        req=re.findall('[A-Z]{2,}[0-9]{2,}',needs)
        guidance=guide[0].strip() if guide else ''
        excludes=re.findall('[A-Z]{2,}[0-9]{2,}',guidance) if guidance and not guidance.startswith("Should") else []
        rule={'requires':req} if req else {}
        if ' or ' in needs:
            assert code=='MEA339'
            rule={'requires':[],'oneOf':req}
        if excludes:rule['excludes']=excludes
        u=items.setdefault(code,dict(points=1,star=bool(req),groups={},**rule))
        assert all(u.get(k)==v for k,v in rule.items()),code
        assert group not in u['groups']
        u['groups'][group]=page
        refs.append(code)
    if key=="MEA40718":
        appendix={k:{} for k in items}
        local_prereqs(pdf,appendix,strict=False)
        diffs={c for c,u in items.items() if set(u.get('requires',[])+u.get('oneOf',[]))!=set(appendix[c].get("requires",[]))}
        assert diffs=={"MEA306","MEA317"},diffs
    return items,refs

AIR_V2=set("""MEA107 MEA118 MEA201 MEA206 MEA209 MEA219 MEA223 MEA224 MEA225 MEA226 MEA227 MEA228 MEA229 MEA230 MEA231 MEA232 MEA246 MEA301 MEA303 MEA304 MEA305 MEA306 MEA307 MEA308 MEA309 MEA310 MEA318 MEA320 MEA328 MSMENV272""".split())

def airverify(folder,items):
    for code,u in items.items():
        suffix='_Complete' if code in ('MEAMEC0077','MEM24040','MEM24041') else ''
        release=3 if code=='MEA317' else 2 if code in AIR_V2 else 1
        f=folder/f'TRA-{code}{suffix}_R{release}.pdf'
        with pymupdf.open(f) as pdf:
            cover=pdf[0].get_text()
            assert code in cover and re.search(r'Release:?\s*'+str(release)+r'\b',cover),code
            t='\n'.join('\n'.join(p.get_text().splitlines()[6:]) for p in list(pdf)[1:5])
            m=re.search(r'(?im)^pre-?requisite units?(?:\(s\))? *\n([\s\S]*?)(?:competency field|unit sector|elements and performance)',t)
            assert m or code=='MEAAVI0043',code
            raw=m[1].strip().replace('MEA3\n98','MEA398') if m else ''
            got=re.findall(r'\b[A-Z]{2,}\d{2,}[A-Z]?\b',raw)
            source=set(got)
            stated=set(u.get('requires',[])+u.get('oneOf',[]))
            if source!=stated:
                assert code in ('MEA306','MEA317','MEAAVI0053'),(code,source,stated)
                u.update(disputed=True,unitPrereqs=got)
            if code=='MEA317':assert got==['MEA369','MEA398','MEA303'] and 'OR' in raw and 'AND' in raw
            if code=='MEA339':assert 'OR' in raw
            u.update(sourceRelease=release,source=hashlib.sha256(f.read_bytes()).hexdigest())


def plants(pdf,key):
    items,refs={},[]
    group=last=None
    for p in list(pdf)[1:]:
        for x,y,_,_,word,*_ in sorted(p.get_text("words"),key=lambda w:(round(w[1]),w[0])):
            if not 85<y<785:continue
            if x<90 and word.lower()=='core':group='core';continue
            if not group:continue
            if x<100 and word=='Qualification':break
            if x<100 and word in ('Group','Other'):
                title=p.get_textbox(pymupdf.Rect(x-1,y-1,x+105,y+18))
                m=re.match('Group ([A-J])',title)
                if m:group=m[1]
                elif title.lower().startswith('other elective'):group='general'
            code=word.rstrip(',')
            if not CODE.fullmatch(code):continue
            if x<100:
                last=code
                item=items.setdefault(last,{'points':1,'star':False,'groups':{}})
                assert group not in item['groups'],(last,group)
                item['groups'][group]=p.number+1
                refs.append(last)
        else:continue
        break
    # Unit codes may be vertically centred against multi-line prerequisites.
    # Use the cell borders, not the nearest baseline.
    parsed=[]
    for page,code,_,prereqs,*guidance in aviation_rows(pdf):
        if not code:
            assert not prereqs
            continue
        parsed.append(code)
        req=re.findall(r'[A-Z]{2,}[0-9]{2,}[A-Z]?',prereqs)
        item=items[code]
        if req:
            assert code not in req and item.get('requires',req)==req
            item.update(star=True,requires=req)
    assert parsed==refs[(1 if key=="PMB40121" else 0):]
    return items,refs


def power(pdf,key):
    items,refs={},[]
    group=last=None
    raw={}
    for p in list(pdf)[1:]:
        for line in p.get_text().splitlines()[6:]:
            s=line.strip()
            if s=='Core units':group='core';continue
            if not group:continue
            if s in ('Pre-requisite Requirements','Qualification Mapping Information'):break
            if s=='Elective Group':group='general';continue
            m=re.match(r'Group ([ABC])\b',s)
            if m:group=m[1];continue
            if s.startswith('∟') or s in ('and','or'):
                raw.setdefault(last,[]).append(s.replace('∟','').strip())
                continue
            m=re.match(r'^([A-Z]{2,}\d{2,}[A-Z]?)\b',s)
            if m:
                last=m[1]
                item=items.setdefault(last,{'points':1,'groups':{},'star':False})
                assert group not in item['groups'],(last,group)
                item['groups'][group]=p.number+1
                refs.append(last)
            if last and s.endswith('*'):items[last]['star']=True
        else:continue
        break
    for code,values in raw.items():
        items[code].update(star=True,**electrical_rules(code,'\n'.join(values)))
    return items,refs


def textiles(pdf,key):
    items,refs={},[]
    group=last=None
    for page in list(pdf)[1:]:
        for x,y,_,_,word,*_ in sorted(page.get_text('words'),key=lambda w:(round(w[1]),w[0])):
            if word==key or not 85<y<785:continue
            if x<100 and word.lower()=='core':group='core'
            if not group:continue
            if x<100 and word=='Qualification':return items,refs
            if x<100 and word=='Group':
                line=page.get_textbox(pymupdf.Rect(x-1,y-1,x+80,y+18))
                m=re.match('Group ([A-D])',line)
                if m:group=m[1]
            if not re.fullmatch('[A-Z]{2,12}[0-9]{2,6}[A-Z]?',word):continue
            if x<100:
                last=word
                item=items.setdefault(last,{'points':1,'star':False,'groups':{}})
                if group in item['groups']:
                    assert (key,word,group)==('MST30416','MSTGN2022','B')
                    continue
                item['groups'][group]=page.number+1
                refs.append(last)
            elif x>=315 and last:
                items[last]['star']=True
                items[last].setdefault('requires',[]).append(word)
    return items,refs


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("dir", type=Path)
    parser.add_argument("--record", action="store_true")
    args = parser.parse_args()
    out = {}
    for edition, count in (EDITIONS | EXTRA | ENGINEERING | ELECTRICAL | AIRCRAFT | PLANTS | POWER | TEXTILES).items():
        key, release = edition.split("_")
        path = args.dir / ("TRA-" + edition + ".pdf")
        with pymupdf.open(path) as pdf:
            first = pdf[0].get_text()
            vic = key == "22704VIC"
            if vic:
                first = first.replace("Version 1 - 3 October 2025", "Release: 1")
            assert key in first and re.search(r"Release:?\s*" + release[1:] + r"\b", first), edition
            if edition in AIRCRAFT:
                items, refs = aviation(pdf,key)
            elif edition in PLANTS:
                items, refs = plants(pdf,key)
                if key == "PMA30120":
                    pump = items["PMAOPS222"]
                    assert pump["requires"] == ["PMAOPS221","PMAOPS324"]
                    pump.update(oneOf=pump["requires"],requires=[])
            elif edition in POWER:
                items, refs = power(pdf,key)
            elif edition in TEXTILES:
                items, refs = textiles(pdf,key)
            elif edition in ENGINEERING:
                items, refs = engineering(pdf,key)
            elif edition in ELECTRICAL:
                items, refs = weighted_units(pdf)
            else:
                items, refs = victoria(pdf) if vic else count_units(pdf) if edition in EXTRA else collect(pdf, key.startswith("MEM"))
            print(key, len(items), len(refs))
            assert len(refs) == count
            if edition in ELECTRICAL or key=="UET30821":
                for code, item in items.items():
                    if item["star"]:
                        item.update(electrical_unit(args.dir,code))
                if any("Pre-requisite Requirements" in p.get_text() for p in pdf):
                    local = {k: {"star": v["star"]} for k, v in items.items()}
                    local_prereqs(pdf, local)
                    for code, row in items.items():
                        expected = set(row.get("requires", []))
                        for group in row.get("alternatives", []):
                            for option in group:
                                expected.update(option)
                        assert expected == set(local[code].get("requires", [])), code
            elif edition in ENGINEERING and key not in ("MEM31822","MEM40119"):
                for code,item in items.items():
                    if item["star"]:
                        pts, rule = engineering_unit(args.dir,code)
                        if key != "MEM30919" and pts is not None:
                            assert pts == item["points"], (key,code)
                        item.update(rule)
            elif edition in AIRCRAFT:
                airverify(args.dir,items)
            elif edition in PLANTS:
                assert all(v["star"] == bool(v.get("requires") or v.get("oneOf")) for v in items.values())
            elif edition in TEXTILES or edition in POWER:
                assert all(v["star"] == bool(v.get("requires")) for v in items.values())
            elif key.startswith("MEM"):
                prerequisites(pdf, items)
            elif key.startswith("SIT"):
                sit_prereqs(args.dir, items)
                if key == "SIT31121":
                    local = {k: {"star": v["star"]} for k, v in items.items()}
                    local_prereqs(pdf, local)
                    for code, row in local.items():
                        assert sorted(row.get("requires", [])) == sorted(items[code].get("requires", [])), code
            elif key == "AHC30824":
                # Group G is available only as a prerequisite, see pp. 5-6.
                items["AHCARB318"]["requires"] = ["HLTAID011", "AHCARB319"]
                items["CPCCDO3011"]["requires"] = ["CPCCWHS2001"]
                items["UETDRMP005"].update(requires=["HLTAID009"], oneOf=["UEECD0007", "TLILIC0005", "UETDREL006"])
                items["UETDRMP004"].update(requires=[], oneOf=["UEECD0007", "TLILIC0005"])
                assert all(u["star"] == ("requires" in u) for u in items.values())
            elif key == "CPP30821":
                cpc_prereqs(args.dir, items, False)
            elif key == "CUA40425":
                local_prereqs(pdf, items, strict=False)
                diffs = {k for k, u in items.items() if u["star"] != bool(u.get("requires"))}
                assert diffs == {"CUASTA412", "CPCCOM2001", "CPCCVE1011"}
                for code in diffs:
                    items[code]["disputed"] = True
            elif key in {"MSF30322", "MSF30422", "MSF30822"}:
                furniture(pdf, key, items)
            elif key.startswith("CPC"):
                table = any("Pre-requisite Requirements" in page.get_text() for page in pdf)
                if table:
                    local_prereqs(pdf, items, strict=False)
                cpc_prereqs(args.dir, items, table)
            else:
                local_prereqs(pdf, items)
            out[key] = {"url": "https://www.vic.gov.au/sites/default/files/2025-10/22704VIC-Certificate-III-in-Musical-Instrument-Making-and-Maintenance-22703VIC-Certificate-IV-in-Musical-Instrument-Making-and-Repair.pdf" if vic else f"https://training.gov.au/assets/{key[:3]}/{edition}.pdf",
                        "release": release, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                        "units": items}
    target = Path(__file__).resolve().parents[1] / "pr" / "tra-units.js"
    content = "// Generated by scripts/tra-units.py\nexport const packages=" + json.dumps(out, separators=(",", ":")) + "\n"
    if args.record:
        target.write_text(content, encoding="utf8")
    if target.read_text(encoding="utf8") != content:
        raise ValueError("TRA unit index mismatch")


if __name__ == "__main__":
    main()
