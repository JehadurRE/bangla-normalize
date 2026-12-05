// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import {
  ZWJ,
  ZWNJ,
  assertString,
  fromCodePoints,
  toCodePoints,
} from "./codes.js";
import { normalize } from "./normalize.js";
import { isPunctuation } from "./props.js";

/**
 * Options for {@link searchKey}.
 *
 * Defaults build an orthographic key: the same spelling after `normalize`,
 * with digits, Latin case, joiners, and punctuation folded away.
 * Letter folds that change which Bangla letter is written (শ/ষ/স, ণ/ন,
 * ী/ি, ৎ/ত) are off unless requested. Those are spelling variants, not
 * Unicode variants.
 */
export type SearchKeyOptions = {
  sibilants?: boolean;
  nasals?: boolean;
  vowelLength?: boolean;
  khandaTa?: boolean;
  digits?: boolean;
  punctuation?: boolean;
  stripJoiners?: boolean;
};

const DEFAULTS: Required<SearchKeyOptions> = {
  sibilants: false,
  nasals: false,
  vowelLength: false,
  khandaTa: false,
  digits: true,
  punctuation: true,
  stripJoiners: true,
};

/**
 * Key for comparison and indexing. Not for display.
 * `searchKey(a) === searchKey(b)` means the orthography matches under the
 * selected folds.
 */
export function searchKey(input: string, options?: SearchKeyOptions): string {
  assertString(input, "searchKey");
  const fold = { ...DEFAULTS, ...options };
  const cps = toCodePoints(normalize(input));
  const out: number[] = [];
  let pendingSpace = false;

  for (const raw of cps) {
    if (isSpace(raw)) {
      pendingSpace = true;
      continue;
    }
    let cp = raw;
    if (fold.stripJoiners && (cp === ZWJ || cp === ZWNJ)) continue;
    if (isDroppedFormat(cp)) continue;
    if (fold.digits) cp = foldDigit(cp);
    if (fold.vowelLength) cp = foldVowelLength(cp);
    if (fold.sibilants) cp = foldSibilant(cp);
    if (fold.nasals && cp === 0x09a3) cp = 0x09a8;
    if (fold.khandaTa && cp === 0x09ce) cp = 0x09a4;
    cp = foldAsciiCase(cp);
    if (fold.punctuation && isPunctuation(cp)) continue;
    if (pendingSpace && out.length > 0) out.push(0x20);
    pendingSpace = false;
    out.push(cp);
  }
  return fromCodePoints(out);
}

function foldDigit(cp: number): number {
  if (cp >= 0x09e6 && cp <= 0x09ef) return 0x30 + (cp - 0x09e6);
  if (cp >= 0x0966 && cp <= 0x096f) return 0x30 + (cp - 0x0966);
  if (cp >= 0x0660 && cp <= 0x0669) return 0x30 + (cp - 0x0660);
  if (cp >= 0x06f0 && cp <= 0x06f9) return 0x30 + (cp - 0x06f0);
  if (cp >= 0xff10 && cp <= 0xff19) return 0x30 + (cp - 0xff10);
  return cp;
}

function foldVowelLength(cp: number): number {
  switch (cp) {
    case 0x09c0:
      return 0x09bf; // ী → ি
    case 0x09c2:
      return 0x09c1; // ূ → ু
    case 0x0988:
      return 0x0987; // ঈ → ই
    case 0x098a:
      return 0x0989; // ঊ → উ
    default:
      return cp;
  }
}

function foldSibilant(cp: number): number {
  if (cp === 0x09b6 || cp === 0x09b7) return 0x09b8;
  return cp;
}

function foldAsciiCase(cp: number): number {
  if (cp >= 0x41 && cp <= 0x5a) return cp + 0x20;
  if (cp >= 0xff21 && cp <= 0xff3a) return 0x61 + (cp - 0xff21);
  if (cp >= 0xff41 && cp <= 0xff5a) return 0x61 + (cp - 0xff41);
  return cp;
}

function isDroppedFormat(cp: number): boolean {
  return (
    cp === 0x00ad ||
    cp === 0x200b ||
    cp === 0x200e ||
    cp === 0x200f ||
    cp === 0x2060 ||
    cp === 0xfeff ||
    (cp >= 0x200e && cp <= 0x200f) ||
    (cp >= 0x202a && cp <= 0x202e) ||
    (cp >= 0x2066 && cp <= 0x2069)
  );
}

function isSpace(cp: number): boolean {
  return (
    cp === 0x09 ||
    cp === 0x0a ||
    cp === 0x0b ||
    cp === 0x0c ||
    cp === 0x0d ||
    cp === 0x20 ||
    cp === 0x85 ||
    cp === 0xa0 ||
    (cp >= 0x2000 && cp <= 0x200a) ||
    cp === 0x2028 ||
    cp === 0x2029 ||
    cp === 0x202f ||
    cp === 0x205f ||
    cp === 0x3000
  );
}
