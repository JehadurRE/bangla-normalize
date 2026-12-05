// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

/** Bengali block constants and classifiers. Names follow the Unicode character names. */

export const VIRAMA = 0x09cd;
export const NUKTA = 0x09bc;
export const ZWJ = 0x200d;
export const ZWNJ = 0x200c;
export const KHANDATA = 0x09ce;
export const TA = 0x09a4;
export const RA = 0x09b0;
export const YA = 0x09af;
export const DDA = 0x09a1;
export const DDHA = 0x09a2;
export const RRA = 0x09dc;
export const RHA = 0x09dd;
export const YYA = 0x09df;

export const SIGN_AA = 0x09be;
export const SIGN_I = 0x09bf;
export const SIGN_II = 0x09c0;
export const SIGN_U = 0x09c1;
export const SIGN_UU = 0x09c2;
export const SIGN_VOCALIC_R = 0x09c3;
export const SIGN_E = 0x09c7;
export const SIGN_AI = 0x09c8;
export const SIGN_O = 0x09cb;
export const SIGN_AU = 0x09cc;
export const AU_LENGTH = 0x09d7;

export const CANDRABINDU = 0x0981;
export const ANUSVARA = 0x0982;
export const VISARGA = 0x0983;

export const LETTER_A = 0x0985;
export const LETTER_AA = 0x0986;
export const LETTER_I = 0x0987;
export const LETTER_II = 0x0988;
export const LETTER_U = 0x0989;
export const LETTER_UU = 0x098a;
export const LETTER_VOCALIC_R = 0x098b;
export const LETTER_VOCALIC_L = 0x098c;
export const LETTER_VOCALIC_RR = 0x09e0;
export const LETTER_VOCALIC_LL = 0x09e1;
export const LETTER_E = 0x098f;
export const LETTER_AI = 0x0990;
export const LETTER_O = 0x0993;
export const LETTER_AU = 0x0994;

/** Dead ta stays a conjunct only before these consonants (Unicode §12.2). */
export const TA_CONJUNCT = new Set<number>([
  0x09a4, // ta
  0x09a5, // tha
  0x09a8, // na
  0x09ac, // ba
  0x09ae, // ma
  0x09af, // ya
  0x09b0, // ra
]);

const INDEPENDENT = new Set<number>([
  LETTER_A,
  LETTER_AA,
  LETTER_I,
  LETTER_II,
  LETTER_U,
  LETTER_UU,
  LETTER_VOCALIC_R,
  LETTER_VOCALIC_L,
  LETTER_E,
  LETTER_AI,
  LETTER_O,
  LETTER_AU,
  LETTER_VOCALIC_RR,
  LETTER_VOCALIC_LL,
]);

/** অ + matra, after two-part signs have been composed. Unicode Table 12-11 and the same pattern for the other অ + matra pairs. */
export const A_PLUS: ReadonlyMap<number, number> = new Map([
  [SIGN_AA, LETTER_AA],
  [SIGN_I, LETTER_I],
  [SIGN_II, LETTER_II],
  [SIGN_U, LETTER_U],
  [SIGN_UU, LETTER_UU],
  [SIGN_VOCALIC_R, LETTER_VOCALIC_R],
  [0x09c4, LETTER_VOCALIC_RR],
  [SIGN_E, LETTER_E],
  [SIGN_AI, LETTER_AI],
  [SIGN_O, LETTER_O],
  [SIGN_AU, LETTER_AU],
]);

const NUKTA_COMPOSE: ReadonlyMap<number, number> = new Map([
  [DDA, RRA],
  [DDHA, RHA],
  [YA, YYA],
]);

export function composeNukta(cp: number): number | undefined {
  return NUKTA_COMPOSE.get(cp);
}

export function isConsonant(cp: number): boolean {
  return (
    (cp >= 0x0995 && cp <= 0x09a8) ||
    (cp >= 0x09aa && cp <= 0x09b0) ||
    cp === 0x09b2 ||
    (cp >= 0x09b6 && cp <= 0x09b9) ||
    cp === RRA ||
    cp === RHA ||
    cp === YYA ||
    cp === 0x09f0 ||
    cp === 0x09f1
  );
}

export function isIndependentVowel(cp: number): boolean {
  return INDEPENDENT.has(cp);
}

export function isBanglaLetter(cp: number): boolean {
  return isConsonant(cp) || isIndependentVowel(cp) || cp === KHANDATA;
}

export function isVowelSign(cp: number): boolean {
  return (
    cp === SIGN_AA ||
    cp === SIGN_I ||
    (cp >= 0x09c0 && cp <= 0x09c4) ||
    cp === SIGN_E ||
    cp === SIGN_AI ||
    cp === SIGN_O ||
    cp === SIGN_AU ||
    cp === AU_LENGTH ||
    cp === 0x09e2 ||
    cp === 0x09e3
  );
}

export function isBindu(cp: number): boolean {
  return cp === CANDRABINDU || cp === ANUSVARA || cp === VISARGA;
}

export function isJoiner(cp: number): boolean {
  return cp === ZWJ || cp === ZWNJ;
}

export function isBengaliBlock(cp: number): boolean {
  return cp >= 0x0980 && cp <= 0x09ff;
}

export function isNuktaBase(cp: number): boolean {
  return cp === DDA || cp === DDHA || cp === YA || cp === RRA || cp === RHA || cp === YYA;
}

/** Stable mark order: pre-base, below, post-base, then candrabindu, anusvara, visarga. */
export function markRank(cp: number): number {
  switch (cp) {
    case SIGN_I:
      return 1;
    case SIGN_E:
      return 2;
    case SIGN_AI:
      return 3;
    case SIGN_U:
      return 10;
    case SIGN_UU:
      return 11;
    case SIGN_VOCALIC_R:
      return 12;
    case 0x09c4:
      return 13;
    case 0x09e2:
      return 14;
    case 0x09e3:
      return 15;
    case SIGN_AA:
      return 20;
    case SIGN_II:
      return 21;
    case AU_LENGTH:
      return 22;
    case SIGN_O:
      return 23;
    case SIGN_AU:
      return 24;
    case CANDRABINDU:
      return 30;
    case ANUSVARA:
      return 31;
    case VISARGA:
      return 32;
    default:
      return 50;
  }
}

export function toCodePoints(input: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < input.length; ) {
    const cp = input.codePointAt(i);
    if (cp === undefined) break;
    out.push(cp);
    i += cp > 0xffff ? 2 : 1;
  }
  return out;
}

export function fromCodePoints(cps: readonly number[]): string {
  let out = "";
  const chunk = 0x8000;
  for (let i = 0; i < cps.length; i += chunk) {
    out += String.fromCodePoint(...cps.slice(i, i + chunk));
  }
  return out;
}

export function assertString(value: unknown, name: string): asserts value is string {
  if (typeof value !== "string") {
    throw new TypeError(`${name} expects a string`);
  }
}
