#!/usr/bin/env python3
"""Regenerate grapheme and punctuation tables from a local Unicode Character Database.

Expects these files under the directory given as argv[1] (the UCD root):

  auxiliary/GraphemeBreakProperty.txt
  DerivedCoreProperties.txt
  emoji/emoji-data.txt
  UnicodeData.txt

Unicode 18.0.0 was used to produce the tables checked into the packages.
The data is covered by the Unicode Terms of Use:
https://www.unicode.org/terms_of_use.html
"""

from __future__ import annotations

import sys
from pathlib import Path


def parse_simple(path: Path, mode: str) -> list[tuple[int, int, str]]:
    ranges: list[tuple[int, int, str]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        raw = line.split("#", 1)[0].strip()
        if not raw or ";" not in raw:
            continue
        left, right = raw.split(";", 1)
        parts = [part.strip() for part in right.split(";")]
        if mode == "gcb":
            value = parts[0]
        elif mode == "incb":
            if parts[0] != "InCB":
                continue
            value = parts[1]
        elif mode == "ext":
            if parts[0] != "Extended_Pictographic":
                continue
            value = "Y"
        else:
            raise SystemExit(mode)
        token = left.strip()
        if ".." in token:
            start_s, end_s = token.split("..")
            start, end = int(start_s, 16), int(end_s, 16)
        else:
            start = end = int(token, 16)
        ranges.append((start, end, value))
    ranges.sort()
    return ranges


def punctuation(path: Path) -> list[tuple[int, int, str]]:
    ranges: list[tuple[int, int, str]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        parts = line.split(";")
        if len(parts) < 3 or not parts[2].startswith("P"):
            continue
        cp = int(parts[0], 16)
        ranges.append((cp, cp, "P"))
    return ranges


def merge(ranges: list[tuple[int, int, str]]) -> list[tuple[int, int, str]]:
    if not ranges:
        return []
    merged: list[list[object]] = [list(ranges[0])]
    for start, end, value in ranges[1:]:
        if start <= int(merged[-1][1]) + 1 and value == merged[-1][2]:
            merged[-1][1] = max(int(merged[-1][1]), end)
        else:
            merged.append([start, end, value])
    return [(int(a), int(b), str(v)) for a, b, v in merged]


GCB_ID = {
    "CR": 1,
    "LF": 2,
    "Control": 3,
    "Extend": 4,
    "ZWJ": 5,
    "Regional_Indicator": 6,
    "Prepend": 7,
    "SpacingMark": 8,
    "L": 9,
    "V": 10,
    "T": 11,
    "LV": 12,
    "LVT": 13,
}
INCB_ID = {"Linker": 1, "Consonant": 2, "Extend": 3}


def triples(ranges: list[tuple[int, int, str]], mapping: dict[str, int]) -> list[int]:
    out: list[int] = []
    for start, end, value in ranges:
        out.extend((start, end, mapping[value]))
    return out


def pairs(ranges: list[tuple[int, int, str]]) -> list[int]:
    out: list[int] = []
    for start, end, _value in ranges:
        out.extend((start, end))
    return out


def emit(root: Path, ucd: Path) -> None:
    gcb = merge(parse_simple(ucd / "auxiliary" / "GraphemeBreakProperty.txt", "gcb"))
    incb = merge(parse_simple(ucd / "DerivedCoreProperties.txt", "incb"))
    ext = merge(parse_simple(ucd / "emoji" / "emoji-data.txt", "ext"))
    punct = merge(punctuation(ucd / "UnicodeData.txt"))
    gcb_f, incb_f, ext_f, punct_f = triples(gcb, GCB_ID), triples(incb, INCB_ID), pairs(ext), pairs(punct)

    ts_path = root / "packages" / "bangla-normalize" / "src" / "props.ts"
    dart_path = root / "packages" / "bangla_normalize" / "lib" / "src" / "props.dart"
    ts_path.write_text(render_ts(gcb_f, incb_f, ext_f, punct_f), encoding="utf-8")
    dart_path.write_text(render_dart(gcb_f, incb_f, ext_f, punct_f), encoding="utf-8")
    print(f"wrote {ts_path} ({ts_path.stat().st_size} bytes)")
    print(f"wrote {dart_path} ({dart_path.stat().st_size} bytes)")


def render_ts(gcb: list[int], incb: list[int], ext: list[int], punct: list[int]) -> str:
    def arr(name: str, nums: list[int], doc: str) -> str:
        body = ",".join(str(n) for n in nums)
        return f"/** {doc} */\nexport const {name}: readonly number[] = [{body}];\n"

    return f"""/**
 * Unicode character properties used by grapheme breaking and search-key
 * punctuation stripping. Generated from the Unicode Character Database 18.0.0.
 * Do not edit by hand. Regenerate with `python3 tool/gen_unicode_props.py`.
 *
 * Unicode Terms of Use: https://www.unicode.org/terms_of_use.html
 */

export const GCB_OTHER = 0;
export const GCB_CR = 1;
export const GCB_LF = 2;
export const GCB_CONTROL = 3;
export const GCB_EXTEND = 4;
export const GCB_ZWJ = 5;
export const GCB_REGIONAL = 6;
export const GCB_PREPEND = 7;
export const GCB_SPACING = 8;
export const GCB_L = 9;
export const GCB_V = 10;
export const GCB_T = 11;
export const GCB_LV = 12;
export const GCB_LVT = 13;

export const INCB_NONE = 0;
export const INCB_LINKER = 1;
export const INCB_CONSONANT = 2;
export const INCB_EXTEND = 3;

{arr("GCB_RANGES", gcb, "Inclusive [start, end, gcb] triples. Missing code points are Other.")}
{arr("INCB_RANGES", incb, "Inclusive [start, end, incb] triples. Missing code points are None.")}
{arr("EXTPICT_RANGES", ext, "Inclusive [start, end] pairs for Extended_Pictographic.")}
{arr("PUNCT_RANGES", punct, "Inclusive [start, end] pairs whose General Category is P*.")}
function lookup3(table: readonly number[], cp: number): number {{
  let lo = 0;
  let hi = (table.length / 3) | 0;
  while (lo < hi) {{
    const mid = (lo + hi) >> 1;
    const start = table[mid * 3];
    const end = table[mid * 3 + 1];
    if (cp < start) hi = mid;
    else if (cp > end) lo = mid + 1;
    else return table[mid * 3 + 2];
  }}
  return 0;
}}

function lookup2(table: readonly number[], cp: number): boolean {{
  let lo = 0;
  let hi = (table.length / 2) | 0;
  while (lo < hi) {{
    const mid = (lo + hi) >> 1;
    const start = table[mid * 2];
    const end = table[mid * 2 + 1];
    if (cp < start) hi = mid;
    else if (cp > end) lo = mid + 1;
    else return true;
  }}
  return false;
}}

export function gcb(cp: number): number {{
  return lookup3(GCB_RANGES, cp);
}}

export function incb(cp: number): number {{
  return lookup3(INCB_RANGES, cp);
}}

export function isExtendedPictographic(cp: number): boolean {{
  return lookup2(EXTPICT_RANGES, cp);
}}

export function isPunctuation(cp: number): boolean {{
  return lookup2(PUNCT_RANGES, cp);
}}
"""


def render_dart(gcb: list[int], incb: list[int], ext: list[int], punct: list[int]) -> str:
    def arr(name: str, nums: list[int], doc: str) -> str:
        body = ",".join(str(n) for n in nums)
        return f"/// {doc}\nconst List<int> {name} = <int>[{body}];\n"

    return f"""/// Unicode character properties used by grapheme breaking and search-key
/// punctuation stripping. Generated from the Unicode Character Database 18.0.0.
/// Do not edit by hand. Regenerate with `python3 tool/gen_unicode_props.py`.
///
/// Unicode Terms of Use: https://www.unicode.org/terms_of_use.html
library;

const int gcbOther = 0;
const int gcbCr = 1;
const int gcbLf = 2;
const int gcbControl = 3;
const int gcbExtend = 4;
const int gcbZwj = 5;
const int gcbRegional = 6;
const int gcbPrepend = 7;
const int gcbSpacing = 8;
const int gcbL = 9;
const int gcbV = 10;
const int gcbT = 11;
const int gcbLv = 12;
const int gcbLvt = 13;

const int incbNone = 0;
const int incbLinker = 1;
const int incbConsonant = 2;
const int incbExtend = 3;

{arr("gcbRanges", gcb, "Inclusive [start, end, gcb] triples. Missing code points are Other.")}
{arr("incbRanges", incb, "Inclusive [start, end, incb] triples. Missing code points are None.")}
{arr("extpictRanges", ext, "Inclusive [start, end] pairs for Extended_Pictographic.")}
{arr("punctRanges", punct, "Inclusive [start, end] pairs whose General Category is P*.")}
int _lookup3(List<int> table, int cp) {{
  var lo = 0;
  var hi = table.length ~/ 3;
  while (lo < hi) {{
    final mid = (lo + hi) >> 1;
    final start = table[mid * 3];
    final end = table[mid * 3 + 1];
    if (cp < start) {{
      hi = mid;
    }} else if (cp > end) {{
      lo = mid + 1;
    }} else {{
      return table[mid * 3 + 2];
    }}
  }}
  return 0;
}}

bool _lookup2(List<int> table, int cp) {{
  var lo = 0;
  var hi = table.length ~/ 2;
  while (lo < hi) {{
    final mid = (lo + hi) >> 1;
    final start = table[mid * 2];
    final end = table[mid * 2 + 1];
    if (cp < start) {{
      hi = mid;
    }} else if (cp > end) {{
      lo = mid + 1;
    }} else {{
      return true;
    }}
  }}
  return false;
}}

int gcb(int cp) => _lookup3(gcbRanges, cp);

int incb(int cp) => _lookup3(incbRanges, cp);

bool isExtendedPictographic(int cp) => _lookup2(extpictRanges, cp);

bool isPunctuation(int cp) => _lookup2(punctRanges, cp);
"""


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: gen_unicode_props.py UCD_DIR")
    repo = Path(__file__).resolve().parents[1]
    emit(repo, Path(sys.argv[1]))
