# /// script
# dependencies = ["pymupdf==2.2"]
# ///
"""Verify TRA source PDFs and recreate the dated Attachment 1 program index."""
import argparse
import hashlib
import json
import re
from pathlib import Path

import pymupdf


def extract(folder):
    for name, digest in [
        ("tra-812.pdf", "e71905aef8d06580ba6cf74c6f14780f4722000515384b50468d5ec7d040280d"),
        ("psa-629.pdf", "0ac04293020ffd26479579ae5dce2828267a29f2721217ed0006ef27367557d0"),
    ]:
        if hashlib.sha256((folder / name).read_bytes()).hexdigest() != digest:
            raise ValueError("Review updated TRA document " + name)
    rows = {}
    with pymupdf.open(folder / "tra-812.pdf") as pdf:
        for page in list(pdf)[20:27]:
            text = " ".join(page.get_text().split()).split("MSA MPA ", 1)[1].split("Attachment 2")[0]
            matches = re.finditer(r"\b(\d{1,3}) (.+?) (\d{6}) ((?:(?:TSS|OSAP|PSA|JRP|MSA|MPA)\b *)+)", text)
            for m in matches:
                number, title, code, programs = m.groups()
                if int(number) != len(rows)+1 or code in rows:
                    raise ValueError(m.group())
                rows[code] = dict(row=int(number), page=page.number+1, title=title, programs=programs.split())
    if len(rows) != 133:
        raise ValueError("Unresolved policy rows")
    return rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--record", action="store_true")
    args = parser.parse_args()
    rows = extract(args.folder)
    path = Path(__file__).resolve().parents[1] / "pr" / "tra-programs.js"
    output = "// TRA Assessment Standards Policy v4.0 July 2025, Attachment 1. Program-specific guidance must also be checked.\nexport const programs={\n"
    output += ",\n".join(f' "{code}":'+json.dumps(v, separators=(",", ":")) for code, v in rows.items())+"\n}\n"
    if args.record:
        path.write_text(output, encoding="utf-8")
    if path.read_text(encoding="utf-8") != output:
        raise ValueError("TRA program source mismatch")
    print("TRA program index verified", len(rows))


if __name__ == "__main__":
    main()
