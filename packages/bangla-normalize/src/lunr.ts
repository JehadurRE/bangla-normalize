// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import { tokenSpans, tokenize, type TokenizeOptions } from "./tokenize.js";

/**
 * The bits of Lunr 2.3 this adapter touches. Lunr is an optional peer:
 * pass the module you imported into {@link banglaLunr}.
 */
export type LunrToken = {
  toString(): string;
  update(fn: (str: string) => string): LunrToken;
};

export type LunrModule = {
  tokenizer: (obj: unknown, metadata?: Record<string, unknown>) => LunrToken[];
  Token: new (str: string, metadata?: Record<string, unknown>) => LunrToken;
  Pipeline: {
    registerFunction: (fn: LunrPipelineFunction, name: string) => void;
  };
};

export type LunrPipelineFunction = (
  token: LunrToken,
  index: number,
  tokens: LunrToken[],
) => LunrToken | LunrToken[] | string | null | undefined;

export type LunrBuilder = {
  tokenizer: LunrModule["tokenizer"];
  pipeline: { reset(): void; add(...fns: LunrPipelineFunction[]): void };
  searchPipeline: { reset(): void; add(...fns: LunrPipelineFunction[]): void };
};

/**
 * Pipeline function: one token in, one folded token out.
 * An empty string drops the token, which is how Lunr removes stop words.
 * English stemming is intentionally not applied. The Porter stemmer is what
 * deletes a Bangla token after the trimmer has already eaten it.
 */
export function banglaFold(token: LunrToken): LunrToken | string {
  return foldWith(token, { fold: true });
}

/**
 * Lunr tokenizer. Returns `lunr.Token` values so the pipeline can run.
 * Splits on dari and other punctuation, which Lunr's own separator
 * (`/[\s\-]+/`) does not.
 */
export function createBanglaTokenizer(lunr: LunrModule, options?: TokenizeOptions) {
  const fold: TokenizeOptions = { fold: true, ...options };
  return function banglaTokenizer(obj: unknown, metadata?: Record<string, unknown>): LunrToken[] {
    if (obj == null) return [];
    if (Array.isArray(obj)) {
      return obj.flatMap((item) => banglaTokenizer(item, metadata));
    }
    const str = typeof obj === "string" ? obj : String(obj);
    const tokens: LunrToken[] = [];
    for (const span of tokenSpans(str, fold)) {
      tokens.push(
        new lunr.Token(span.text, {
          ...(metadata ?? {}),
          position: [span.start, span.end - span.start],
          index: tokens.length,
        }),
      );
    }
    return tokens;
  };
}

/**
 * Plugin for `this.use(...)`.
 *
 * Lunr 2.3 indexes with `builder.tokenizer` but parses queries with the
 * module-level `lunr.tokenizer`. Both are replaced. The index pipeline and
 * the search pipeline are reset to {@link banglaFold}, so the trimmer,
 * English stop-word list, and Porter stemmer never see a Bangla word.
 */
export function banglaLunr(lunr: LunrModule, options?: TokenizeOptions) {
  const fold: TokenizeOptions = { fold: true, ...options };
  const tokenizer = createBanglaTokenizer(lunr, fold);
  const pipelineFn: LunrPipelineFunction = (token) => foldWith(token, fold);
  register(lunr, pipelineFn, "banglaFold");
  lunr.tokenizer = tokenizer;

  return function banglaPlugin(builder: LunrBuilder): void {
    builder.tokenizer = tokenizer;
    builder.pipeline.reset();
    builder.pipeline.add(pipelineFn);
    builder.searchPipeline.reset();
    builder.searchPipeline.add(pipelineFn);
  };
}

function foldWith(token: LunrToken, options: TokenizeOptions): LunrToken | string {
  const parts = tokenize(token.toString(), options);
  // The tokenizer has already split on punctuation. One Lunr token is one word.
  if (parts.length === 0) return "";
  const word = parts[0];
  return token.update(() => word);
}

function register(lunr: LunrModule, fn: LunrPipelineFunction, name: string): void {
  try {
    lunr.Pipeline.registerFunction(fn, name);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (!message.includes("already")) throw err;
  }
}
