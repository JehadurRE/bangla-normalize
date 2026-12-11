// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import { tokenize, type TokenizeOptions } from "./tokenize.js";

/**
 * `tokenize` / `processTerm` pair for MiniSearch.
 *
 * Pass the return value into the MiniSearch constructor. The same functions
 * run at index time and at query time, which is what makes য় and য+় meet.
 * `processTerm` returns `false` for a mark that is not a word, so MiniSearch
 * drops it.
 */
export function miniSearchOptions(options?: TokenizeOptions) {
  const fold: TokenizeOptions = { fold: true, ...options };
  return {
    tokenize(text: string): string[] {
      if (typeof text !== "string") return [];
      return tokenize(text, fold);
    },
    processTerm(term: string): string | false {
      if (typeof term !== "string") return false;
      const next = tokenize(term, fold);
      if (next.length === 0) return false;
      return next[0];
    },
  };
}
