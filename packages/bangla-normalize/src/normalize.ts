// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import {
  A_PLUS,
  AU_LENGTH,
  KHANDATA,
  LETTER_A,
  LETTER_VOCALIC_L,
  LETTER_VOCALIC_LL,
  LETTER_VOCALIC_R,
  LETTER_VOCALIC_RR,
  NUKTA,
  RA,
  RHA,
  RRA,
  SIGN_AA,
  SIGN_AU,
  SIGN_E,
  SIGN_O,
  SIGN_VOCALIC_R,
  TA,
  TA_CONJUNCT,
  VIRAMA,
  VISARGA,
  YYA,
  ZWJ,
  ZWNJ,
  assertString,
  composeNukta,
  fromCodePoints,
  isBanglaLetter,
  isBengaliBlock,
  isBindu,
  isConsonant,
  isIndependentVowel,
  isJoiner,
  isNuktaBase,
  isVowelSign,
  markRank,
  toCodePoints,
} from "./codes.js";

/**
 * `composed` stores য় ড় ঢ় as U+09DF U+09DC U+09DD.
 * `decomposed` stores base + nukta, which is what NFC produces for these three.
 * The nukta is still moved onto its consonant. NFC does not do that when a
 * vowel sign sits between them.
 */
export type NuktaForm = "composed" | "decomposed";

export type NormalizeOptions = {
  nukta?: NuktaForm;
};

type Link = {
  cp: number;
  nukta: boolean;
  preJoiner: number;
  virama: boolean;
  postJoiner: number;
};

/**
 * Orthographic normalizer for Bangla text.
 *
 * The result is stable for storage and display. It is intentionally not NFC:
 * NFC decomposes য় ড় ঢ়, and it will not reorder two vowel signs that both
 * have combining class 0.
 */
export function normalize(input: string, options?: NormalizeOptions): string {
  assertString(input, "normalize");
  const nukta = options?.nukta ?? "composed";
  if (nukta !== "composed" && nukta !== "decomposed") {
    throw new TypeError('nukta must be "composed" or "decomposed"');
  }
  const compose = nukta === "composed";
  let cps = toCodePoints(input);
  cps = stripInvisibles(cps);
  cps = decomposeBangla(cps);
  cps = attachNuktas(cps, compose);
  cps = colonToVisarga(cps);
  return fromCodePoints(rewriteSyllables(cps, compose));
}

function stripInvisibles(cps: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i];
    // BOM, zero-width space, word joiner. None of these carry Bangla shaping.
    if (cp === 0xfeff || cp === 0x200b || cp === 0x2060) continue;
    if (cp === 0x200e || cp === 0x200f) {
      const prev = out.length > 0 ? out[out.length - 1] : 0;
      const next = i + 1 < cps.length ? cps[i + 1] : 0;
      if (isBengaliBlock(prev) || isBengaliBlock(next)) continue;
    }
    out.push(cp);
  }
  return out;
}

/** Only the five Bengali canonical decompositions. The rest of the string is left intact. */
function decomposeBangla(cps: readonly number[]): number[] {
  const out: number[] = [];
  for (const cp of cps) {
    switch (cp) {
      case SIGN_O:
        out.push(SIGN_E, SIGN_AA);
        break;
      case SIGN_AU:
        out.push(SIGN_E, AU_LENGTH);
        break;
      case 0x09dc:
        out.push(0x09a1, NUKTA);
        break;
      case 0x09dd:
        out.push(0x09a2, NUKTA);
        break;
      case 0x09df:
        out.push(0x09af, NUKTA);
        break;
      default:
        out.push(cp);
    }
  }
  return out;
}

function placeNukta(out: number[], index: number, compose: boolean): void {
  const cp = out[index];
  if (cp === 0x09dc || cp === 0x09dd || cp === 0x09df) {
    if (out[index + 1] === NUKTA) out.splice(index + 1, 1);
    return;
  }
  const mapped = compose ? composeNukta(cp) : undefined;
  if (mapped !== undefined) {
    out[index] = mapped;
    if (out[index + 1] === NUKTA) out.splice(index + 1, 1);
    return;
  }
  if (isConsonant(cp) && out[index + 1] !== NUKTA) {
    out.splice(index + 1, 0, NUKTA);
  }
}

/**
 * Put a nukta on the consonant it modifies.
 * Vowel signs have combining class 0, so NFC will not move ় back across ে/া/ী.
 */
function attachNuktas(cps: readonly number[], compose: boolean): number[] {
  const out: number[] = [];
  for (const cp of cps) {
    if (cp !== NUKTA) {
      out.push(cp);
      continue;
    }
    if (
      out.length >= 2 &&
      out[out.length - 1] === VIRAMA &&
      isConsonant(out[out.length - 2])
    ) {
      out.pop();
      placeNukta(out, out.length - 1, compose);
      out.push(VIRAMA);
      continue;
    }
    let j = out.length - 1;
    while (j >= 0 && (isVowelSign(out[j]) || isBindu(out[j]))) j--;
    if (j >= 0 && isNuktaBase(out[j])) {
      placeNukta(out, j, compose);
      continue;
    }
    if (out.length > 0 && isConsonant(out[out.length - 1])) {
      placeNukta(out, out.length - 1, compose);
      continue;
    }
    out.push(NUKTA);
  }
  return out;
}

function colonToVisarga(cps: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i];
    if ((cp === 0x3a || cp === 0xff1a) && out.length > 0 && i + 1 < cps.length) {
      const prev = out[out.length - 1];
      const next = cps[i + 1];
      // "দু:খ" is a visarga. "নাম: করিম" and "১২:৩০" are not.
      if (isVisargaHost(prev) && isBanglaLetter(next)) {
        out.push(VISARGA);
        continue;
      }
    }
    out.push(cp);
  }
  return out;
}

function isVisargaHost(cp: number): boolean {
  return isBanglaLetter(cp) || isVowelSign(cp) || isBindu(cp) || cp === NUKTA;
}

function rewriteSyllables(cps: readonly number[], compose: boolean): number[] {
  const out: number[] = [];
  let i = 0;
  while (i < cps.length) {
    if (isVowelSign(cps[i]) || isBindu(cps[i])) {
      const leading: number[] = [];
      while (i < cps.length && (isVowelSign(cps[i]) || isBindu(cps[i]))) {
        leading.push(cps[i]);
        i++;
      }
      if (i < cps.length && (isConsonant(cps[i]) || isIndependentVowel(cps[i]))) {
        const parsed = parseCluster(cps, i, leading, compose);
        out.push(...parsed.out);
        i = parsed.end;
        continue;
      }
      out.push(...normalizeMarks(leading));
      continue;
    }
    if (isConsonant(cps[i]) || isIndependentVowel(cps[i])) {
      const parsed = parseCluster(cps, i, [], compose);
      out.push(...parsed.out);
      i = parsed.end;
      continue;
    }
    if (isJoiner(cps[i])) {
      let end = i;
      let sawZwj = false;
      let sawZwnj = false;
      while (end < cps.length && isJoiner(cps[end])) {
        if (cps[end] === ZWJ) sawZwj = true;
        else sawZwnj = true;
        end++;
      }
      const prev = i > 0 ? cps[i - 1] : 0;
      const next = end < cps.length ? cps[end] : 0;
      const besideVirama = prev === VIRAMA || next === VIRAMA;
      const besideBangla = isBengaliBlock(prev) || isBengaliBlock(next);
      if (besideVirama) {
        out.push(sawZwnj ? ZWNJ : ZWJ);
      } else if (!besideBangla && (sawZwj || sawZwnj)) {
        // Emoji and other non-Bangla joiner sequences stay intact.
        out.push(...cps.slice(i, end));
      }
      i = end;
      continue;
    }
    // A hasanta with no consonant in front of it does not shape.
    if (cps[i] === VIRAMA) {
      i++;
      continue;
    }
    out.push(cps[i]);
    i++;
  }
  return out;
}

function hasViramaAfterMarks(cps: readonly number[], index: number): boolean {
  let k = index;
  while (
    k < cps.length &&
    (isVowelSign(cps[k]) || isBindu(cps[k]) || isJoiner(cps[k]))
  ) {
    k++;
  }
  return k < cps.length && cps[k] === VIRAMA;
}

function readJoiners(
  cps: readonly number[],
  index: number,
): { index: number; zwj: boolean; zwnj: boolean } {
  let zwj = false;
  let zwnj = false;
  while (index < cps.length && isJoiner(cps[index])) {
    if (cps[index] === ZWJ) zwj = true;
    else zwnj = true;
    index++;
  }
  return { index, zwj, zwnj };
}

function fresh(cp: number, nukta = false): Link {
  return { cp, nukta, preJoiner: 0, virama: false, postJoiner: 0 };
}

function canConjunct(cp: number, next: number): boolean {
  if (!isConsonant(next)) return false;
  if (isIndependentVowel(cp)) return true;
  if (!isConsonant(cp)) return false;
  if (cp === TA && !TA_CONJUNCT.has(next)) return false;
  return true;
}

function parseCluster(
  cps: readonly number[],
  start: number,
  leading: readonly number[],
  compose: boolean,
): { end: number; out: number[] } {
  const links: Link[] = [];
  const deferred: number[] = [];
  let idx = start;

  while (idx < cps.length) {
    const cp0 = cps[idx];
    const canTake =
      links.length === 0
        ? isConsonant(cp0) || isIndependentVowel(cp0)
        : isConsonant(cp0);
    if (!canTake) break;
    idx++;

    let cp = cp0;
    let nukta = false;
    if (idx < cps.length && cps[idx] === NUKTA && isConsonant(cp)) {
      const mapped = compose ? composeNukta(cp) : undefined;
      if (mapped !== undefined) cp = mapped;
      else if (cp !== RRA && cp !== RHA && cp !== YYA) nukta = true;
      idx++;
      while (idx < cps.length && cps[idx] === NUKTA) idx++;
    }

    const held: number[] = [];
    while (
      idx < cps.length &&
      (isVowelSign(cps[idx]) || isBindu(cps[idx])) &&
      hasViramaAfterMarks(cps, idx)
    ) {
      held.push(cps[idx]);
      idx++;
    }

    let preZwj = false;
    if (
      idx < cps.length &&
      isJoiner(cps[idx]) &&
      hasViramaAfterMarks(cps, idx)
    ) {
      const joiners = readJoiners(cps, idx);
      preZwj = joiners.zwj;
      idx = joiners.index;
    }

    if (idx >= cps.length || cps[idx] !== VIRAMA) {
      links.push(fresh(cp, nukta));
      deferred.push(...held);
      break;
    }

    idx++;
    while (idx < cps.length && cps[idx] === VIRAMA) idx++;
    const post = readJoiners(cps, idx);
    idx = post.index;
    const postJoiner = post.zwnj ? ZWNJ : post.zwj ? ZWJ : 0;
    const following: number[] = [];
    while (idx < cps.length && (isVowelSign(cps[idx]) || isBindu(cps[idx]))) {
      // Peek only. Marks are committed once the link decision is made.
      following.push(cps[idx]);
      idx++;
    }
    const after = idx < cps.length ? cps[idx] : 0;
    const vowelTouched = held.some(isVowelSign) || following.some(isVowelSign);
    const preJoiner = cp === RA && preZwj ? ZWJ : 0;

    if (postJoiner === ZWNJ) {
      links.push({ cp, nukta, preJoiner: 0, virama: true, postJoiner: ZWNJ });
      deferred.push(...held, ...following);
      break;
    }

    // Unicode 4.0 encoded khanda ta as ta + hasanta + ZWJ, in either joiner order.
    if (cp === TA && !vowelTouched && (postJoiner === ZWJ || preZwj)) {
      links.push(fresh(KHANDATA));
      idx -= following.length;
      break;
    }

    if (canConjunct(cp, after) && isConsonant(after)) {
      links.push({
        cp,
        nukta,
        preJoiner,
        virama: true,
        postJoiner: postJoiner === ZWJ ? ZWJ : 0,
      });
      deferred.push(...held, ...following);
      continue;
    }

    if (vowelTouched || isIndependentVowel(cp)) {
      links.push(fresh(cp, nukta && isConsonant(cp)));
      deferred.push(...held, ...following);
      break;
    }

    if (cp === TA) {
      links.push(fresh(KHANDATA));
      idx -= following.length;
      break;
    }

    links.push({
      cp,
      nukta,
      preJoiner,
      virama: true,
      postJoiner: postJoiner === ZWJ ? ZWJ : 0,
    });
    idx -= following.length;
    break;
  }

  const trailing: number[] = [];
  while (idx < cps.length && (isVowelSign(cps[idx]) || isBindu(cps[idx]))) {
    trailing.push(cps[idx]);
    idx++;
  }

  let marks = normalizeMarks([...leading, ...deferred, ...trailing]);
  const folded = foldAtomicVowel(links, marks);
  marks = folded.marks;
  const emitted = emitLinks(folded.links);
  emitted.push(...marks);
  return { end: idx, out: emitted };
}

function emitLinks(links: readonly Link[]): number[] {
  const out: number[] = [];
  for (const link of links) {
    out.push(link.cp);
    if (link.nukta) out.push(NUKTA);
    if (link.preJoiner) out.push(link.preJoiner);
    if (link.virama) out.push(VIRAMA);
    if (link.postJoiner) out.push(link.postJoiner);
  }
  return out;
}

function normalizeMarks(marks: readonly number[]): number[] {
  if (marks.length === 0) return [];
  const sorted = marks.slice().sort((a, b) => markRank(a) - markRank(b) || a - b);
  const deduped: number[] = [];
  for (const mark of sorted) {
    if (deduped.length > 0 && deduped[deduped.length - 1] === mark) continue;
    deduped.push(mark);
  }
  const has = (cp: number) => deduped.includes(cp);
  if (has(SIGN_E) && has(SIGN_AA) && !has(AU_LENGTH)) {
    return normalizeMarks(replacePair(deduped, SIGN_E, SIGN_AA, SIGN_O));
  }
  if (has(SIGN_E) && has(AU_LENGTH) && !has(SIGN_AA)) {
    return normalizeMarks(replacePair(deduped, SIGN_E, AU_LENGTH, SIGN_AU));
  }
  return deduped;
}

function replacePair(marks: readonly number[], a: number, b: number, composed: number): number[] {
  const out: number[] = [];
  let placed = false;
  for (const mark of marks) {
    if (mark === a || mark === b) {
      if (!placed) {
        out.push(composed);
        placed = true;
      }
      continue;
    }
    out.push(mark);
  }
  return out;
}

function foldAtomicVowel(
  links: readonly Link[],
  marks: readonly number[],
): { links: Link[]; marks: number[] } {
  if (links.length !== 1) return { links: links.slice(), marks: marks.slice() };
  const base = links[0];
  if (base.virama || base.nukta || base.preJoiner || base.postJoiner) {
    return { links: links.slice(), marks: marks.slice() };
  }
  const vowels = marks.filter(isVowelSign);
  const bindus = marks.filter(isBindu);
  if (vowels.length !== 1) return { links: links.slice(), marks: marks.slice() };
  const vowel = vowels[0];
  let mapped: number | undefined;
  if (base.cp === LETTER_A) mapped = A_PLUS.get(vowel);
  else if (base.cp === LETTER_VOCALIC_R && vowel === SIGN_VOCALIC_R) mapped = LETTER_VOCALIC_RR;
  else if (base.cp === LETTER_VOCALIC_L && vowel === 0x09e2) mapped = LETTER_VOCALIC_LL;
  if (mapped === undefined) return { links: links.slice(), marks: marks.slice() };
  return { links: [fresh(mapped)], marks: bindus };
}
