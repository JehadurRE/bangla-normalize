import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { evaluate, loadCorpus } from "../bench/run.mjs";
import { fts5CreateTable, fts5Index, fts5Query, FTS5_TOKENIZE } from "../dist/esm/sqlite.js";
import { tokenize } from "../dist/esm/index.js";

const require = createRequire(import.meta.url);

function same(actual: string[] | undefined, expected: string[]): boolean {
  const got = [...new Set(actual ?? [])].sort();
  const want = [...expected].sort();
  return got.length === want.length && got.every((id, index) => id === want[index]);
}

describe("search adapters", () => {
  const corpus = loadCorpus();

  it("ships a corpus of product names, people, and sentences", () => {
    expect(corpus.docs.length).toBeGreaterThanOrEqual(40);
    expect(corpus.queries.length).toBeGreaterThanOrEqual(20);
  });

  it("folds variants and keeps কাটা, কোটা, and কাঁটা apart", () => {
    expect(tokenize("কাটা কোটা কাঁটা", { fold: true })).toEqual(["কাটা", "কোটা", "কাঁটা"]);
    const again = tokenize(tokenize("রযে\u09bcছে হঠাত\u09cd\u200d", { fold: true }).join(" "), {
      fold: true,
    });
    expect(again).toEqual(tokenize("রযে\u09bcছে হঠাত\u09cd\u200d", { fold: true }));
    expect(fts5Index("কাঁটা")).toBe("কাঁটা");
    expect(fts5Index("কাঁটা", { foldChandrabindu: true })).toBe("কাটা");
    expect(fts5Query('কাটা "চাল"')).toBe('"কাটা" "চাল"');
    expect(fts5CreateTable()).toContain(FTS5_TOKENIZE);
    expect(fts5CreateTable()).toContain("doc_id UNINDEXED");
    expect(() => fts5CreateTable("docs; drop")).toThrow(Error);
  });

  it("loads the CommonJS adapter builds", () => {
    expect(typeof require("../dist/cjs/orama.js").oramaTokenizer).toBe("function");
    expect(typeof require("../dist/cjs/lunr.js").banglaLunr).toBe("function");
    expect(typeof require("../dist/cjs/minisearch.js").miniSearchOptions).toBe("function");
    expect(typeof require("../dist/cjs/flexsearch.js").flexsearchEncode).toBe("function");
    expect(typeof require("../dist/cjs/sqlite.js").fts5Index).toBe("function");
  });

  it("default engines miss or collide, and the adapters return the labeled docs", async () => {
    const report = await evaluate(corpus);
    const byId = Object.fromEntries(corpus.queries.map((query: { id: string }) => [query.id, query]));

    for (const engine of Object.values(report.engines) as Array<{
      label: string;
      adapter: Record<string, string[]>;
      default: Record<string, string[]>;
    }>) {
      for (const query of corpus.queries) {
        expect(same(engine.adapter[query.id], query.relevant), `${engine.label} ${query.id}`).toBe(
          true,
        );
      }
    }

    expect(report.engines.orama.default.kata).toEqual([]);
    expect(report.engines.lunr.default.kata).toEqual([]);
    expect(report.engines.orama.default.delivery).toContain("mixed-kata");
    expect(report.engines.lunr.default.delivery).toContain("mixed-kata");

    const sqliteKata = report.engines.sqlite.default.kata as string[];
    expect(sqliteKata).toContain("kota-dress");
    expect(sqliteKata).toContain("kanta-wire");
    expect(sqliteKata).toContain("kata-fish");
    expect(report.engines.sqlite.default.khanda).not.toContain("khanda-legacy");
    expect(report.engines.sqlite.default.ache).toContain("acho");
    expect(report.engines.sqlite.adapter.ache).not.toContain("acho");

    expect(same(report.engines.minisearch.default.khanda, byId.khanda.relevant)).toBe(false);
    expect(same(report.engines.minisearch.default.ache, byId.ache.relevant)).toBe(false);
    expect(same(report.engines.flexsearch.default.khanda, byId.khanda.relevant)).toBe(false);
    expect(same(report.engines.flexsearch.default.ache, byId.ache.relevant)).toBe(false);
    expect(report.engines.sqlite.default.ache).not.toContain("ache-parts");
    expect(report.engines.sqlite.default.chandrabindu).toContain("chad");

    for (const extra of report.engines.sqlite.extra ?? []) {
      expect(same(extra.adapter.kata, byId.kata.relevant)).toBe(true);
      expect(extra.default.kata).toContain("kota-dress");
    }
  });
});
