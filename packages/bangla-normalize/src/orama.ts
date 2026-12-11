// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import { tokenize, type TokenizeOptions } from "./tokenize.js";

/**
 * Tokenizer for `create({ components: { tokenizer } })` in Orama 3.1.
 *
 * Orama's default English splitter keeps a short Latin set and drops every
 * Bangla letter, so a Bengali query matches nothing. This tokenizer keeps
 * vowel signs and conjuncts, and folds with `searchKey` so Unicode variants
 * share a token. Do not also pass `language` to `create`: Orama rejects a
 * custom tokenizer combined with a language name.
 *
 * Duplicate tokens are removed, matching Orama's default tokenizer.
 */
export function oramaTokenizer(options?: TokenizeOptions) {
  const fold: TokenizeOptions = { fold: true, ...options };
  return {
    language: "bengali",
    normalizationCache: new Map<string, string>(),
    tokenize(raw: string): string[] {
      if (typeof raw !== "string") return [];
      return [...new Set(tokenize(raw, fold))];
    },
  };
}
