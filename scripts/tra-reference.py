"""Validate the public TRA guide before updating local qualification references."""
import sys, hashlib, json, re
from pathlib import Path
import pymupdf

src = Path(sys.argv[1])
digest = hashlib.sha256(src.read_bytes()).hexdigest()
assert digest == "c43b91a43fd2e0c304f29369a1874497322419d786a0da9ca1e2be7034e24e45", "Review updated TRA guide before import"
doc = pymupdf.open(src)
assert "Current from 4 November 2026" in doc[0].get_text()
data = {}
current = None
for i, page in enumerate(doc, 1):
    tables = page.find_tables().tables
    assert len(tables) == 1 and tables[0].col_count == 4
    for code, name, title, ref in tables[0].extract()[3 if i == 1 else 0:]:
        if code:
            assert re.fullmatch(r"\d{6}", code) and code not in data
            current = code
            data[current] = []
        if not ref:
            assert current in {"334112", "399999"} and title.startswith("No current qualification")
            continue
        assert ref=="22704VIC" or re.fullmatch(r"[A-Z]{3}\d{5}", ref)
        data[current].append([ref, title.replace("toi n", "tion"), i])
assert len(data) == 132 and sum(map(len, data.values())) == 141
assert data["351411"][-1] == ["SIT40521", "Certificate IV in Kitchen Management", 3]
target = Path(__file__).resolve().parent.parent / "pr" / "tra-reference.js"
content = "// TRA guide · 4 November 2026 · " + digest + "\nexport const qualifications=" + json.dumps(data, sort_keys=True, indent=1) + "\n"
if "--record" in sys.argv:
    target.write_text(content, encoding="utf8")
assert target.read_text(encoding="utf8") == content
print("Verified", len(data), "TRA codes")
