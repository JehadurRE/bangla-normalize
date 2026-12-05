// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import { assertString, fromCodePoints, toCodePoints } from "./codes.js";
import {
  GCB_CONTROL,
  GCB_CR,
  GCB_EXTEND,
  GCB_L,
  GCB_LF,
  GCB_LV,
  GCB_LVT,
  GCB_PREPEND,
  GCB_REGIONAL,
  GCB_SPACING,
  GCB_T,
  GCB_V,
  GCB_ZWJ,
  INCB_CONSONANT,
  INCB_EXTEND,
  INCB_LINKER,
  gcb,
  incb,
  isExtendedPictographic,
} from "./props.js";

/**
 * Extended grapheme clusters, including UAX #29 GB9c so a Bangla conjunct
 * stays one cluster. ZWNJ is not Indic_Conjunct_Break=Extend, so ক্‌ষ is
 * two clusters: the hasanta stays visible and the following consonant is
 * its own letter.
 *
 * The segmenter does not normalize. Call `graphemes(normalize(text))` when
 * the clusters should follow the orthographic form.
 */
export function graphemes(input: string): string[] {
  assertString(input, "graphemes");
  const cps = toCodePoints(input);
  if (cps.length === 0) return [];
  const parts: string[] = [];
  let start = 0;
  for (let i = 0; i < cps.length - 1; i++) {
    if (breaksBetween(cps, i)) {
      parts.push(fromCodePoints(cps.slice(start, i + 1)));
      start = i + 1;
    }
  }
  parts.push(fromCodePoints(cps.slice(start)));
  return parts;
}

function breaksBetween(cps: readonly number[], index: number): boolean {
  const left = gcb(cps[index]);
  const right = gcb(cps[index + 1]);

  // GB3
  if (left === GCB_CR && right === GCB_LF) return false;
  // GB4, GB5
  if (left === GCB_CONTROL || left === GCB_CR || left === GCB_LF) return true;
  if (right === GCB_CONTROL || right === GCB_CR || right === GCB_LF) return true;
  // GB6, GB7, GB8
  if (
    left === GCB_L &&
    (right === GCB_L || right === GCB_V || right === GCB_LV || right === GCB_LVT)
  ) {
    return false;
  }
  if ((left === GCB_LV || left === GCB_V) && (right === GCB_V || right === GCB_T)) return false;
  if ((left === GCB_LVT || left === GCB_T) && right === GCB_T) return false;
  // GB9, GB9a, GB9b
  if (right === GCB_EXTEND || right === GCB_ZWJ) return false;
  if (right === GCB_SPACING) return false;
  if (left === GCB_PREPEND) return false;
  // GB9c: Linker Extend* × Consonant
  if (incb(cps[index + 1]) === INCB_CONSONANT && linkerBefore(cps, index)) return false;
  // GB11: Extended_Pictographic Extend* ZWJ × Extended_Pictographic
  if (isExtendedPictographic(cps[index + 1]) && emojiZwjBefore(cps, index)) return false;
  // GB12, GB13: pair regional indicators
  if (left === GCB_REGIONAL && right === GCB_REGIONAL && regionalRun(cps, index) % 2 === 1) {
    return false;
  }
  return true;
}

function linkerBefore(cps: readonly number[], index: number): boolean {
  let cursor = index;
  while (cursor >= 0 && incb(cps[cursor]) === INCB_EXTEND) cursor--;
  return cursor >= 0 && incb(cps[cursor]) === INCB_LINKER;
}

function emojiZwjBefore(cps: readonly number[], index: number): boolean {
  if (gcb(cps[index]) !== GCB_ZWJ) return false;
  let cursor = index - 1;
  while (cursor >= 0 && gcb(cps[cursor]) === GCB_EXTEND) cursor--;
  return cursor >= 0 && isExtendedPictographic(cps[cursor]);
}

function regionalRun(cps: readonly number[], index: number): number {
  let count = 0;
  for (let cursor = index; cursor >= 0 && gcb(cps[cursor]) === GCB_REGIONAL; cursor--) {
    count++;
  }
  return count;
}
