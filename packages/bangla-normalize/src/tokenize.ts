// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import {
  NUKTA,
  VIRAMA,
  ZWJ,
  ZWNJ,
  assertString,
  isBanglaLetter,
  isBindu,
  isVowelSign,
} from "./codes.js";
import { normalize } from "./normalize.js";
import { searchKey, type SearchKeyOptions } from "./search_key.js";

/**
 * Options for {@link tokenize}.
 *
 * `fold: false` (the default) returns orthographic words from `normalize`.
 * `fold: true` runs each word through `searchKey`, so য় and য+়, legacy
 * khanda ta, ASCII case, Bangla digits, and ZWJ/ZWNJ share a key.
 * Candrabindu is kept unless `foldChandrabindu` is set, so কাঁটা and কাটা
 * stay distinct. Spelling folds (ণ/ন, শ/ষ/স, vowel length, ৎ→ত) stay off
 * unless `search` asks for them.
 */
export type TokenizeOptions = {
  fold?: boolean;
  foldChandrabindu?: boolean;
  search?: SearchKeyOptions;
};

export type TokenSpan = {
  /** Folded or normalized token. */
  text: string;
  /** UTF-16 start in the normalized string, not the raw input. */
  start: number;
  /** UTF-16 end in the normalized string. */
  end: number;
};

type Resolved = {
  fold: boolean;
  foldChandrabindu: boolean;
  search?: SearchKeyOptions;
};

const CANDRABINDU = "\u0981";

/**
 * Split Bangla text into words.
 *
 * Vowel signs, hasanta, nukta, and joiners stay inside the word, so a
 * conjunct is not cut apart and কাটা, কোটা, and কাঁটা stay three words.
 * Whitespace and punctuation are boundaries, including dari (U+0964) and
 * double dari (U+0965). Bangla digits stay with a number. Latin letters
 * stay with an English word, so mixed text still yields both.
 *
 * The whole string is normalized before the split. That is what keeps
 * `দু:খ` one word: the colon becomes visarga only when `normalize` sees
 * both letters. Folding each piece afterwards is `searchKey`, which drops
 * a joiner only after khanda ta has been recognized.
 */
export function tokenize(input: string, options?: TokenizeOptions): string[] {
  return tokenSpans(input, options).map((span) => span.text);
}

/** {@link tokenize} with offsets into the normalized string. */
export function tokenSpans(input: string, options?: TokenizeOptions): TokenSpan[] {
  assertString(input, "tokenize");
  const resolved = resolveOptions(options);
  const source = normalize(input);
  const spans: TokenSpan[] = [];
  let buf = "";
  let bufStart = -1;

  const flush = (end: number) => {
    if (bufStart < 0) return;
    const raw = buf;
    const start = bufStart;
    buf = "";
    bufStart = -1;
    const text = finishToken(raw, resolved);
    if (text !== null) spans.push({ text, start, end });
  };

  for (let i = 0; i < source.length; ) {
    const cp = source.codePointAt(i);
    if (cp === undefined) break;
    const width = cp > 0xffff ? 2 : 1;
    if (isWordChar(cp)) {
      if (bufStart < 0) bufStart = i;
      buf += String.fromCodePoint(cp);
    } else {
      flush(i);
    }
    i += width;
  }
  flush(source.length);
  return spans;
}

function resolveOptions(options: TokenizeOptions | undefined): Resolved {
  return {
    fold: options?.fold ?? false,
    foldChandrabindu: options?.foldChandrabindu ?? false,
    search: options?.search,
  };
}

function finishToken(raw: string, options: Resolved): string | null {
  if (!hasCarrier(raw)) return null;
  let text = options.fold ? searchKey(raw, options.search) : raw;
  if (options.foldChandrabindu) text = text.replaceAll(CANDRABINDU, "");
  if (!hasCarrier(text)) return null;
  return text;
}

/**
 * Letters, digits, and the Bangla marks that are part of a word.
 * Punctuation, dari, and whitespace are not.
 */
function isWordChar(cp: number): boolean {
  if (isVowelSign(cp) || cp === VIRAMA || cp === NUKTA || isBindu(cp)) return true;
  if (cp === ZWJ || cp === ZWNJ) return true;
  // Latin combining marks stay on the letter (café as e + acute).
  if (cp >= 0x0300 && cp <= 0x036f) return true;
  return isCarrier(cp);
}

/** A letter or digit. Marks and joiners alone are not a word. */
function isCarrier(cp: number): boolean {
  if (isBanglaLetter(cp)) return true;
  if (cp >= 0x09e6 && cp <= 0x09ef) return true;
  if (cp >= 0x30 && cp <= 0x39) return true;
  if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) return true;
  if (cp >= 0x00c0 && cp <= 0x024f && cp !== 0x00d7 && cp !== 0x00f7) return true;
  if (cp >= 0xff10 && cp <= 0xff19) return true;
  if (cp >= 0xff21 && cp <= 0xff3a) return true;
  if (cp >= 0xff41 && cp <= 0xff5a) return true;
  if (cp >= 0x0660 && cp <= 0x0669) return true;
  if (cp >= 0x06f0 && cp <= 0x06f9) return true;
  if (cp >= 0x0966 && cp <= 0x096f) return true;
  return false;
}

function hasCarrier(text: string): boolean {
  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i);
    if (cp === undefined) break;
    if (isCarrier(cp)) return true;
    i += cp > 0xffff ? 2 : 1;
  }
  return false;
}
